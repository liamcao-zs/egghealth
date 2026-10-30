from __future__ import annotations

from datetime import date
from typing import Literal

from pydantic import Field, field_validator

from app.schemas.common import CamelModel


class OcrJobDTO(CamelModel):
    id: str
    status: str
    layout_type: str | None = None
    progress: float = 0
    error_code: str | None = None
    error_message: str | None = None
    created_at: str
    started_at: str | None = None
    finished_at: str | None = None


class OcrRowDTO(CamelModel):
    row_id: str
    line_no: int
    raw_name: str
    indicator_code: str | None
    indicator_name: str | None
    value: float | None
    value_text: str | None
    unit: str
    ref_lower: float | None
    ref_upper: float | None
    ref_text: str
    flag: str
    page: int
    bbox: list[float] | None
    evidence: str
    confidence: float
    needs_review: bool
    corrected: bool = False
    match_score: float = 0
    match_candidates: list[dict] = Field(default_factory=list)


class OcrSummaryDTO(CamelModel):
    total: int
    needs_review: int
    unmatched: int


class OcrResultDTO(CamelModel):
    job_id: str
    layout_type: str
    layout_confidence: float
    engine_version: str
    page_count: int
    rows: list[OcrRowDTO]
    summary: OcrSummaryDTO
    warnings: list[str] = Field(default_factory=list)


class OcrApplyRow(CamelModel):
    row_id: str
    indicator_code: str
    value: float | None = None
    value_text: str | None = None
    unit: str | None = None
    ref_lower: float | None = None
    ref_upper: float | None = None
    ref_text: str | None = None
    corrected: bool = False


class OcrApplyRequest(CamelModel):
    exam_date: date
    institution: str | None = Field(default=None, max_length=120)
    report_type: str | None = Field(default=None, max_length=20)
    rows: list[OcrApplyRow] = Field(min_length=1, max_length=200)

    @field_validator("exam_date")
    @classmethod
    def _not_future(cls, value: date) -> date:
        if value > date.today():
            raise ValueError("体检日期不能晚于今天")
        return value


class OcrRetryRequest(CamelModel):
    layout_hint: Literal["auto", "A", "B", "C"] = "auto"
