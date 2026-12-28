"""Checks the API key and the body size before the body is parsed.

FastAPI reads and parses the body before it runs the dependencies of a route. With the key only
in ``api_key_guard``, a caller without a key could make the service read a body of any size. The
guard on the routers stays as a second line.
"""

from __future__ import annotations

from typing import TYPE_CHECKING

import structlog
from fastapi import status
from fastapi.responses import JSONResponse
from limits import parse
from limits.storage import MemoryStorage
from limits.strategies import FixedWindowRateLimiter
from slowapi.util import get_remote_address
from starlette.requests import Request

from app.core.config import get_settings
from app.core.security import api_key_matches

if TYPE_CHECKING:
    from starlette.types import ASGIApp, Message, Receive, Scope, Send

logger = structlog.get_logger("app")

#: The same limit as the web proxy (``MAX_BODY_BYTES`` in ``apps/web/src/lib/api/proxy.ts``).
MAX_BODY_BYTES = 64 * 1024

#: Rejected keys per address. A request with the right key is never counted or blocked: all web
#: traffic comes from one address, and a stranger must not be able to lock it out.
_REJECTED_KEY_LIMIT = parse("20/minute")


class ApiGateMiddleware:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app
        self._rejected = FixedWindowRateLimiter(MemoryStorage())

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or scope["method"] != "POST":
            await self.app(scope, receive, send)
            return

        request = Request(scope)
        api_key = get_settings().api_key
        if api_key is not None and not api_key_matches(request.headers.get("X-API-Key"), api_key):
            if self._rejected.hit(_REJECTED_KEY_LIMIT, get_remote_address(request)):
                response = _error(
                    request, status.HTTP_401_UNAUTHORIZED, "unauthorized", "Geçersiz veya eksik API anahtarı."
                )
            else:
                response = _error(
                    request,
                    status.HTTP_429_TOO_MANY_REQUESTS,
                    "rate_limit_exceeded",
                    "İstek sınırı aşıldı. Lütfen daha sonra tekrar deneyin.",
                )
            await response(scope, receive, send)
            return

        body = await _read_limited(request, receive)
        if body is None:
            response = _error(
                request, status.HTTP_413_CONTENT_TOO_LARGE, "payload_too_large", "İstek gövdesi çok büyük."
            )
            await response(scope, receive, send)
            return

        delivered = False

        async def replay() -> Message:
            nonlocal delivered
            if delivered:
                return await receive()
            delivered = True
            return {"type": "http.request", "body": body, "more_body": False}

        await self.app(scope, replay, send)


async def _read_limited(request: Request, receive: Receive) -> bytes | None:
    """The whole body, or ``None`` as soon as it is larger than the limit."""
    declared = request.headers.get("content-length", "")
    if declared.isdecimal() and int(declared) > MAX_BODY_BYTES:
        return None

    body = bytearray()
    while True:
        message = await receive()
        if message["type"] != "http.request":
            return bytes(body)
        body += message.get("body", b"")
        if len(body) > MAX_BODY_BYTES:
            return None
        if not message.get("more_body", False):
            return bytes(body)


def _error(request: Request, status_code: int, code: str, message: str) -> JSONResponse:
    logger.warning("request_rejected", code=code, status_code=status_code)
    request_id = getattr(request.state, "request_id", None)
    return JSONResponse(
        status_code=status_code,
        content={"error": {"code": code, "message": message, "request_id": request_id, "details": None}},
    )
