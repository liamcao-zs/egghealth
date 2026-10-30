from __future__ import annotations

from pydantic import Field

from app.schemas.common import CamelModel


class AdminIndicatorCreate(CamelModel):
    code: str = Field(min_length=2, max_length=64)
    name: str = Field(min_length=1, max_length=120)
    aliases: list[str] = Field(default_factory=list, max_length=30)
    category: str
    default_unit: str | None = Field(default=None, max_length=40)
    value_type: str = "NUMERIC"
    precision: int = Field(default=2, ge=0, le=4)
    description: str | None = Field(default=None, max_length=500)
    sort_order: int = 0
    enabled: bool = True


class AdminIndicatorUpdate(CamelModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    aliases: list[str] | None = Field(default=None, max_length=30)
    category: str | None = None
    default_unit: str | None = Field(default=None, max_length=40)
    value_type: str | None = None
    precision: int | None = Field(default=None, ge=0, le=4)
    description: str | None = Field(default=None, max_length=500)
    sort_order: int | None = None
    enabled: bool | None = None


class AdminRangeCreate(CamelModel):
    sex: str = "ANY"
    age_min: int = Field(default=0, ge=0, le=120)
    age_max: int = Field(default=120, ge=0, le=120)
    pregnancy: str = "ANY"
    lower: float | None = None
    upper: float | None = None
    lower_inclusive: bool = True
    upper_inclusive: bool = True
    unit: str = ""
    source: str | None = Field(default=None, max_length=500)
    effective_from: str = "2000-01-01"
    effective_to: str | None = None


class AdminRangeUpdate(CamelModel):
    sex: str | None = None
    age_min: int | None = Field(default=None, ge=0, le=120)
    age_max: int | None = Field(default=None, ge=0, le=120)
    pregnancy: str | None = None
    lower: float | None = None
    upper: float | None = None
    lower_inclusive: bool | None = None
    upper_inclusive: bool | None = None
    unit: str | None = None
    source: str | None = Field(default=None, max_length=500)
    effective_from: str | None = None
    effective_to: str | None = None


class AdminRangeDTO(CamelModel):
    id: str
    indicator_id: str
    sex: str
    age_min: int
    age_max: int
    pregnancy: str
    lower: float | None
    upper: float | None
    lower_inclusive: bool
    upper_inclusive: bool
    unit: str
    source: str | None
    effective_from: str
    effective_to: str | None


class AdminAdviceCreate(CamelModel):
    indicator_id: str | None = None
    level: str | None = None
    title: str = Field(min_length=1, max_length=200)
    body_md: str = Field(min_length=1, max_length=5000)
    source_ref: str | None = Field(default=None, max_length=500)
    enabled: bool = True


class AdminAdviceUpdate(CamelModel):
    indicator_id: str | None = None
    level: str | None = None
    title: str | None = Field(default=None, min_length=1, max_length=200)
    body_md: str | None = Field(default=None, min_length=1, max_length=5000)
    source_ref: str | None = Field(default=None, max_length=500)
    enabled: bool | None = None


class AdminAdviceDTO(CamelModel):
    id: str
    indicator_id: str | None
    level: str | None
    title: str
    body_md: str
    source_ref: str | None
    enabled: bool


class AdminRuleDTO(CamelModel):
    id: str
    version: str
    code: str
    name: str
    priority: int
    severity: str
    critical: bool
    scope: str
    condition: dict
    explain_template: str
    action_template: str
    source_ref: str | None
    enabled: bool
    hit_count: int = 0


class AdminRuleStatsDTO(CamelModel):
    code: str
    hit_count: int
    last_hit: str | None
    low_confidence_hits: int


class AuditDTO(CamelModel):
    id: str
    actor_id: str | None
    action: str
    resource_type: str
    resource_id: str | None
    member_id: str | None
    ip: str | None
    result: str
    created_at: str


class AdminStatsDTO(CamelModel):
    members: int
    reports: int
    assessments: int
    ocr_success_rate: float
    needs_review: int
    top_rules: list[dict]
