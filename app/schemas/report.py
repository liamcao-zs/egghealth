from __future__ import annotations

from datetime import date
from typing import Literal

from pydantic import Field, field_validator

from app.schemas.common import CamelModel


class MetricInput(CamelModel):
    indicator_code: str = Field(min_length=1, max_length=64)
    value: float | None = None
    value_text: str | None = Field(default=None, max_length=80)
    unit: str | None = Field(default=None, max_length=40)
    ref_lower: float | None = None
    ref_upper: float | None = None
    ref_text: str | None = Field(default=None, max_length=80)
    raw_name: str | None = Field(default=None, max_length=200)
    flag: Literal["H", "L", "N"] | None = None
    source_page: int | None = Field(default=None, ge=1, le=100)
    bbox: list[int] | None = None
    evidence: str | None = Field(default=None, max_length=2000)
    ocr_confidence: float | None = Field(default=None, ge=0, le=1)
    corrected: bool = False

    @field_validator("bbox")
    @classmethod
    def _bbox_length(cls, value: list[int] | None) -> list[int] | None:
        if value is not None and len(value) != 4:
            raise ValueError("bbox 需要 4 个坐标")
        return value


class ReportCreate(CamelModel):
    exam_date: date
    institution: str | None = Field(default=None, max_length=120)
    report_type: str | None = Field(default=None, max_length=20)
    note: str | None = Field(default=None, max_length=1000)
    metrics: list[MetricInput] = Field(min_length=1, max_length=200)

    @field_validator("exam_date")
    @classmethod
    def _not_future(cls, value: date) -> date:
        if value > date.today():
            raise ValueError("体检日期不能晚于今天")
        return value


class ReportUpdate(CamelModel):
    exam_date: date | None = None
    institution: str | None = Field(default=None, max_length=120)
    report_type: str | None = Field(default=None, max_length=20)
    note: str | None = Field(default=None, max_length=1000)

    @field_validator("exam_date")
    @classmethod
    def _not_future(cls, value: date | None) -> date | None:
        if value is not None and value > date.today():
            raise ValueError("体检日期不能晚于今天")
        return value


class MetricReplace(CamelModel):
    metrics: list[MetricInput] = Field(min_length=1, max_length=200)


class ReportMetricDTO(CamelModel):
    id: str
    indicator_id: str
    indicator_code: str
    indicator_name: str
    category: str
    value: float | None
    value_text: str | None
    display_value: str
    unit: str
    ref_lower: float | None
    ref_upper: float | None
    ref_text: str | None
    flag: str
    flag_overridden: bool
    source_page: int | None
    bbox: list[int] | None
    evidence: str | None
    ocr_confidence: float | None
    corrected: bool


class ReportSummary(CamelModel):
    id: str
    member_id: str
    exam_date: str
    institution: str | None
    source: str
    status: str
    metric_count: int
    abnormal_count: int
    overall_level: str | None
    created_at: str


class ReportDetail(ReportSummary):
    report_type: str | None
    note: str | None
    file_mime: str | None
    confirmed_at: str | None
    metrics: list[ReportMetricDTO]
    assessment_id: str | None
    needs_review: bool = False


class ReportConfirmResult(CamelModel):
    report_id: str
    status: str
    assessment_id: str | None
    overall_level: str | None
    critical: bool
    needs_review: bool
