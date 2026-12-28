"""Requests and allergies in the free text of the diet form."""

from __future__ import annotations

import random

import pytest

from app.data.food_db import FOOD_DB
from app.schemas.nutrition import NutritionAnalyzeRequest
from app.services.diet_generator import NoFoodLeftError, generate_diet_plan
from app.services.food_preferences import parse_food_preferences
from app.services.nutrition_calculator import calculate_macro_targets

NUTS = {"Çiğ Badem", "Ceviz", "Fıstık Ezmesi"}
RICE = {"Basmati Pirinç", "Baldo Pirinç", "Yasemin Pirinç"}
DAIRY = {"Lor Peyniri", "Whey Protein"}


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("Kuruyemiş alerjim var", NUTS),
        ("KURUYEMİŞ ALERJİM VAR", NUTS),
        ("kuruyemiş yemem", NUTS),
        ("kuru yemiş yemiyorum", NUTS),
        ("Fıstık alerjim var", NUTS),
        ("fıstığa alerjim var", NUTS),
        ("Fındık alerjim var", NUTS),
        ("Alerjim var: fıstık, yumurta", NUTS | {"Yumurta"}),
        ("Alerjilerim:\n- süt\n- yumurta", DAIRY | {"Yumurta"}),
        ("ceviz sevmiyorum", {"Ceviz"}),
        ("fistik alerjim var", NUTS),
        ("kuruyemişten nefret ederim", NUTS),
        ("hindistan cevizi yemem", set()),
        ("yerfıstığına alerjim var", NUTS),
        ("kuruyemis yemiyorum, sut icmem", NUTS | DAIRY),
        ("Yulaf ve tavuk yemem alternatif öner.", {"Yulaf", "Tavuk Göğsü"}),
        ("tavuk, yumurta ve balık yemem", {"Tavuk Göğsü", "Yumurta", "Somon"}),
        ("Tavuk eti yemiyorum", {"Tavuk Göğsü"}),
        ("kırmızı et yemem", {"Dana Eti", "Yağsız Kıyma"}),
        ("et yemem", {"Dana Eti", "Yağsız Kıyma", "Tavuk Göğsü", "Hindi Göğsü"}),
        ("vejetaryenim", {"Dana Eti", "Yağsız Kıyma", "Tavuk Göğsü", "Hindi Göğsü", "Somon"}),
        ("laktoz intoleransım var", DAIRY),
        ("glutensiz olsun", {"Kepekli Makarna", "Yulaf"}),
        ("çölyak hastasıyım", {"Kepekli Makarna", "Yulaf"}),
        ("buğday yemem", {"Kepekli Makarna"}),
        ("kara buğday yemem", {"Karabuğday"}),
        ("basmati pirinç yemem", {"Basmati Pirinç"}),
        ("pirinç yok", RICE),
        ("zeytinyağı kullanma", {"Zeytinyağı"}),
        ("yulaf yerine pirinç olsun", {"Yulaf"}),
        ("tavuk severim, yumurta yemem", {"Yumurta"}),
        ("yumurta yemem ama tavuk olsun", {"Yumurta"}),
        ("yemediğim besinler: somon, kinoa", {"Somon", "Kinoa"}),
        # These name a food and exclude nothing.
        ("tavuk yemem lazım", set()),
        ("fıstık alerjim yok", set()),
        ("tavuk yemeyi seviyorum", set()),
        ("kuruyemiş ağırlıklı yağ istiyorum", set()),
        ("", set()),
    ],
)
def test_excluded_foods(text: str, expected: set[str]) -> None:
    assert set(parse_food_preferences(text).excluded) == expected


def test_nuts_are_not_preferred_when_the_sentence_is_unclear() -> None:
    prefs = parse_food_preferences("kuruyemiş beni şişiriyor")
    assert len(prefs.fats) == len(FOOD_DB["fats"])
    assert len(prefs.not_applied) == 1


def test_example_of_the_form_is_applied_completely() -> None:
    prefs = parse_food_preferences("Yulaf ve tavuk yemem alternatif öner. Yağı zeytinyağı + kuruyemiş olarak ayarla...")
    assert set(prefs.excluded) == {"Yulaf", "Tavuk Göğsü"}
    assert set(prefs.fats) == NUTS | {"Zeytinyağı"}
    assert prefs.not_applied == []


@pytest.mark.parametrize(
    "text",
    [
        "kivi yemem",
        "kivi ve tavuk yemem",
        "Alerjim var: kivi",
        "çilek alerjim var",
        "daha az tuzlu yaz",
        "alerjim var",
        "fıstık yemiyrum",
        "Alerjilerim:\n- süt\n- kivi",
    ],
)
def test_request_that_cannot_be_applied_is_reported(text: str) -> None:
    assert len(parse_food_preferences(text).not_applied) == 1


@pytest.mark.parametrize(
    "text",
    ["", "   ", "tavuk yemem", "tavuk yemem istemiyorum", "Fıstık alerjim var", "tek çeşit protein istiyorum",
     "sadece zeytinyağı kullanmak istiyorum", "Alerjilerim:\n- süt\n- yumurta"],
)  # fmt: skip
def test_applied_request_is_not_reported(text: str) -> None:
    assert parse_food_preferences(text).not_applied == []


@pytest.mark.parametrize("food", [name for group in FOOD_DB.values() for name in group])
@pytest.mark.parametrize("phrase", ["{} yemem", "{} alerjim var", "{} YOK"])
def test_every_food_can_be_excluded_and_stays_out_of_the_plan(food: str, phrase: str) -> None:
    text = phrase.format(food)
    assert food in parse_food_preferences(text).excluded
    # High calories: this is where missing fat is filled up with olive oil.
    for calories in (1500, 4500):
        req = NutritionAnalyzeRequest(
            age=30, height_cm=180, weight_kg=80, gender="male", steps=8000, goal="maintain", user_prompt=text
        )
        plan, _ = generate_diet_plan(
            req, calculate_macro_targets(weight_kg=80, target_calories=calories), rng=random.Random(7)
        )
        assert all(f"{food}:" not in day for day in plan.values())


def test_plan_is_refused_when_no_food_is_left() -> None:
    req = NutritionAnalyzeRequest(
        age=30, height_cm=180, weight_kg=80, gender="male", steps=8000, goal="maintain", user_prompt="veganım"
    )
    with pytest.raises(NoFoodLeftError):
        generate_diet_plan(req, calculate_macro_targets(weight_kg=80, target_calories=2500))
