"""Öneri motoru (recommendations) endpoint'i için istek/yanıt şemaları."""

from __future__ import annotations

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.workout import Goal

#: The same limits as ``recommendationSchema`` in ``packages/types``. Without them the averages can
#: overflow to infinity.
Grams = Annotated[float, Field(ge=0, le=5000, allow_inf_nan=False)]
WeightKg = Annotated[float, Field(ge=0, le=1000, allow_inf_nan=False)]


class MacroSample(BaseModel):
    """Tek bir günün toplam makro alımı (gram cinsinden)."""

    model_config = ConfigDict(extra="forbid")

    protein: Grams = 0
    carb: Grams = 0
    fat: Grams = 0


class RecommendationRequest(BaseModel):
    """``POST /recommendations`` istek gövdesi."""

    model_config = ConfigDict(extra="forbid")

    client_id: str | None = None
    goal: Goal
    recent_weights: list[WeightKg] = Field(default_factory=list, max_length=365)
    recent_macros: list[MacroSample] = Field(default_factory=list, max_length=365)
    adherence_days: int = Field(0, ge=0, le=365)


class Recommendation(BaseModel):
    """Tek bir öneri kartı."""

    model_config = ConfigDict(extra="forbid")

    category: Literal["nutrition", "workout", "recovery", "adherence"]
    priority: Literal["low", "medium", "high"]
    title: str
    detail: str


class RecommendationResponse(BaseModel):
    """``POST /recommendations`` yanıt gövdesi."""

    model_config = ConfigDict(extra="forbid")

    status: Literal["success"]
    summary: str
    recommendations: list[Recommendation]
