from __future__ import annotations

from pydantic import Field

from app.schemas.common import CamelModel


class FindingDTO(CamelModel):
    id: str
    indicator_code: str | None
    indicator_name: str | None
    value: float | None
    unit: str | None
    level: str
    critical: bool
    rule_code: str
    explanation: str
    action: str
    source: str | None
    reported_at: str


class AssessmentSummaryDTO(CamelModel):
    total_findings: int
    see_doctor: int
    revisit: int
    attention: int
    unknown: int


class AssessmentDTO(CamelModel):
    id: str
    member_id: str
    report_id: str
    rule_set_version: str
    overall_level: str
    critical: bool
    needs_review: bool
    confidence: float
    data_completeness: float
    summary: AssessmentSummaryDTO
    findings: list[FindingDTO]
    disclaimer: str
    created_at: str


class TraceDTO(CamelModel):
    assessment_id: str
    rule_set_version: str
    engine_version: str
    input_hash: str
    latency_ms: int
    confidence_components: dict[str, float] = Field(default_factory=dict)
    matched: list[dict] = Field(default_factory=list)
    not_matched_top: list[dict] = Field(default_factory=list)
    conflict_resolution: str = ""
    data_quality: dict = Field(default_factory=dict)
    data_quality_findings: list[dict] = Field(default_factory=list)
    evaluated_rules: int = 0
