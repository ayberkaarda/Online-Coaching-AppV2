"""API key doğrulama bağımlılığı (opsiyonel)."""

from __future__ import annotations

import secrets
from typing import Annotated

from fastapi import Depends, Header, status

from app.core.config import Settings, get_settings
from app.core.errors import AppError


def api_key_matches(provided: str | None, expected: str) -> bool:
    """Constant-time comparison. Works on bytes: with text, one non-ASCII character raises."""
    if provided is None:
        return False
    return secrets.compare_digest(provided.encode("utf-8"), expected.encode("utf-8"))


async def api_key_guard(
    settings: Annotated[Settings, Depends(get_settings)],
    x_api_key: Annotated[str | None, Header(alias="X-API-Key")] = None,
) -> None:
    """``settings.api_key`` ayarlanmışsa ``X-API-Key`` header'ını sabit-zamanlı karşılaştırır.

    ``settings.api_key`` ``None`` ise (ayarlanmamışsa) bu dependency no-op'tur. Bu yalnızca
    development/staging'de mümkündür: ``Settings._enforce_api_key_policy``
    (``app/core/config.py``) production'da ``API_KEY`` olmadan başlangıcı reddeder (A-04),
    dolayısıyla bu no-op dal production'da hiçbir zaman çalışma zamanına ulaşmaz.
    """
    if settings.api_key is None:
        return

    if not api_key_matches(x_api_key, settings.api_key):
        raise AppError(
            "Geçersiz veya eksik API anahtarı.",
            code="unauthorized",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )
