from __future__ import annotations

from pydantic import Field

from app.schemas.common import CamelModel


class TrendPointDTO(CamelModel):
    date: str
    value: float
    flag: str
    ref_lower: float | None
    ref_upper: float | None


class TrendSummaryDTO(CamelModel):
    latest: float | None
    latest_date: str | None
    delta: float | None
    delta_from: str | None
    consecutive_abnormal: int
    text: str


class TrendSeriesDTO(CamelModel):
    indicator_code: str
    indicator_name: str
    unit: str
    points: list[TrendPointDTO]
    summary: TrendSummaryDTO


class RangeSegmentDTO(CamelModel):
    indicator_code: str
    from_date: str = Field(alias="from")
    to_date: str | None = Field(default=None, alias="to")
    lower: float | None
    upper: float | None


class TrendResponseDTO(CamelModel):
    member_id: str
    series: list[TrendSeriesDTO]
    range_segments: list[RangeSegmentDTO]
