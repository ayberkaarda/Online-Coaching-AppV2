"""Calorie floor, age limit, input limits and the API gate."""

from __future__ import annotations

import json
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.core.api_gate import MAX_BODY_BYTES
from app.core.config import Settings, get_settings
from app.main import create_app
from app.services.nutrition_calculator import calculate_macro_targets

API_KEY = "test-only-key"
JSON_HEADERS = {"Content-Type": "application/json"}

BASE = {
    "age": 40,
    "height_cm": 155,
    "weight_kg": 45,
    "gender": "female",
    "steps": 3000,
    "goal": "cut",
    "user_prompt": "",
}


@pytest.fixture
def keyed_client(monkeypatch: pytest.MonkeyPatch) -> Iterator[TestClient]:
    monkeypatch.setenv("API_KEY", API_KEY)
    get_settings.cache_clear()
    try:
        yield TestClient(create_app(), raise_server_exceptions=False)
    finally:
        monkeypatch.undo()
        get_settings.cache_clear()


# --- calories and age ----------------------------------------------------------------------


@pytest.mark.parametrize(("gender", "floor"), [("female", 1200), ("male", 1500)])
def test_target_is_raised_to_the_floor_and_reported(client: TestClient, gender: str, floor: int) -> None:
    body = client.post("/analyze/nutrition", json={**BASE, "gender": gender}).json()
    assert body["target_calories"] == floor
    assert body["macro_targets"]["calories"] == floor
    assert len(body["notices"]) == 1
    assert str(floor) in body["notices"][0]


def test_target_above_the_floor_is_unchanged_and_silent(client: TestClient) -> None:
    body = client.post("/analyze/nutrition", json={**BASE, "weight_kg": 80, "steps": 9000}).json()
    assert body["target_calories"] == round((800 + 6.25 * 155 - 200 - 161) * 1.55 - 500)
    assert body["notices"] == []


@pytest.mark.parametrize("path", ["/analyze/nutrition", "/api/generate-ai-diet"])
def test_no_weight_loss_plan_for_minors(client: TestClient, path: str) -> None:
    refused = client.post(path, json={**BASE, "age": 17})
    assert refused.status_code == 422
    assert refused.json()["error"]["code"] == "minor_weight_loss"
    assert client.post(path, json={**BASE, "age": 18}).status_code == 200
    assert client.post(path, json={**BASE, "age": 17, "goal": "maintain"}).status_code == 200


@pytest.mark.parametrize("weight", [21, 45, 80, 200, 300, 399])
@pytest.mark.parametrize("calories", [1200, 1500, 2300, 4500])
def test_macros_are_never_negative_and_add_up(weight: float, calories: int) -> None:
    macros = calculate_macro_targets(weight_kg=weight, target_calories=calories)
    assert min(macros.protein_g, macros.carb_g, macros.fat_g) >= 0
    assert macros.protein_g * 4 + macros.carb_g * 4 + macros.fat_g * 9 == pytest.approx(calories)


# --- what the response says about the request ----------------------------------------------


def test_response_names_excluded_foods_and_missed_requests(client: TestClient) -> None:
    payload = {**BASE, "weight_kg": 80, "steps": 9000, "user_prompt": "Kuruyemiş alerjim var. Kivi yemem."}
    body = client.post("/analyze/nutrition", json=payload).json()
    assert body["excluded_foods"] == ["Çiğ Badem", "Ceviz", "Fıstık Ezmesi"]
    assert len(body["notices"]) == 1
    assert "kivi yemem" in body["notices"][0]


def test_no_food_left_is_a_clear_error(client: TestClient) -> None:
    response = client.post("/analyze/nutrition", json={**BASE, "user_prompt": "veganım"})
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "no_food_left"


# --- API key -------------------------------------------------------------------------------


@pytest.mark.parametrize("blank", ["", "   "])
def test_blank_api_key_counts_as_missing(monkeypatch: pytest.MonkeyPatch, blank: str) -> None:
    monkeypatch.setenv("API_KEY", blank)
    monkeypatch.setenv("ENVIRONMENT", "production")
    with pytest.raises(ValidationError):
        Settings()
    monkeypatch.setenv("ENVIRONMENT", "development")
    assert Settings().api_key is None


@pytest.mark.parametrize("key", [None, "", "wrong", "é"])
def test_wrong_key_is_401(keyed_client: TestClient, key: str | None) -> None:
    headers = {} if key is None else {"X-API-Key": key.encode("latin-1")}
    response = keyed_client.post("/recommendations", json={"goal": "cut"}, headers=headers)
    assert response.status_code == 401
    assert response.json()["error"]["request_id"]


def test_body_is_not_parsed_without_the_key(keyed_client: TestClient) -> None:
    assert keyed_client.post("/recommendations", content=b"{", headers=JSON_HEADERS).status_code == 401


def test_wrong_keys_are_limited_and_the_right_key_is_not(keyed_client: TestClient) -> None:
    codes = [
        keyed_client.post("/recommendations", json={"goal": "cut"}, headers={"X-API-Key": "wrong"}).status_code
        for _ in range(45)
    ]
    # A fixed window may turn over once while the test runs.
    assert 20 <= codes.count(401) <= 40
    assert 429 in codes
    right = keyed_client.post("/recommendations", json={"goal": "cut"}, headers={"X-API-Key": API_KEY})
    assert right.status_code == 200


# --- size and range ------------------------------------------------------------------------


@pytest.mark.parametrize("chunked", [False, True])
def test_large_body_is_413(keyed_client: TestClient, chunked: bool) -> None:
    data = b'{"goal":"' + b"a" * MAX_BODY_BYTES + b'"}'
    content = (data[i : i + 4096] for i in range(0, len(data), 4096)) if chunked else data
    response = keyed_client.post("/recommendations", content=content, headers={**JSON_HEADERS, "X-API-Key": API_KEY})
    assert response.status_code == 413


def test_chunked_body_within_the_limit_arrives_whole(keyed_client: TestClient) -> None:
    data = json.dumps({"goal": "cut", "recent_weights": [80.0] * 365}).encode()
    response = keyed_client.post(
        "/recommendations",
        content=(data[i : i + 100] for i in range(0, len(data), 100)),
        headers={**JSON_HEADERS, "X-API-Key": API_KEY},
    )
    assert response.status_code == 200


@pytest.mark.parametrize(
    "raw",
    [
        '{"goal":"cut","recent_weights":[1e308,-1e308]}',
        '{"goal":"cut","recent_weights":[NaN]}',
        '{"goal":"cut","recent_macros":[{"protein":1e308},{"protein":1e308}]}',
        '{"goal":"cut","recent_macros":[{"protein":Infinity}]}',
    ],
)
def test_impossible_numbers_are_422(client: TestClient, raw: str) -> None:
    assert client.post("/recommendations", content=raw, headers=JSON_HEADERS).status_code == 422
