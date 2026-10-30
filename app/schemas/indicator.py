from __future__ import annotations

from pydantic import Field

from app.schemas.common import CamelModel


class IndicatorDTO(CamelModel):
    id: str
    code: str
    name: str
    aliases: list[str] = Field(default_factory=list)
    category: str
    default_unit: str | None
    value_type: str
    precision: int
    enabled: bool
    sort_order: int = 0
    description: str | None = None


class ReferenceRangeDTO(CamelModel):
    indicator_id: str
    lower: float | None = None
    upper: float | None = None
    lower_inclusive: bool = True
    upper_inclusive: bool = True
    unit: str = ""
    source: str | None = None
    specificity: str = "ANY"
    present: bool = True
    message: str | None = None
