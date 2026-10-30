from __future__ import annotations

import uuid

from sqlalchemy import Boolean, Float, ForeignKey, Index, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.crypto import EncryptedText
from app.core.db import Base
from app.core.time import utc_now_iso


def new_id() -> str:
    return str(uuid.uuid4())


class AppUser(Base):
    __tablename__ = "app_user"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    username: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(16), nullable=False, default="USER")
    display_name_enc: Mapped[str | None] = mapped_column(EncryptedText, nullable=True)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="ACTIVE")
    failed_attempts: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    locked_until: Mapped[str | None] = mapped_column(String(40), nullable=True)
    created_at: Mapped[str] = mapped_column(String(40), nullable=False, default=utc_now_iso)

    members: Mapped[list[FamilyMember]] = relationship(back_populates="owner")


class FamilyMember(Base):
    __tablename__ = "family_member"
    __table_args__ = (Index("ix_member_owner_deleted", "owner_id", "deleted_at"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    owner_id: Mapped[str] = mapped_column(
        ForeignKey("app_user.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name_enc: Mapped[str] = mapped_column(EncryptedText, nullable=False)
    relation: Mapped[str] = mapped_column(String(16), nullable=False, default="OTHER")
    sex: Mapped[str] = mapped_column(String(8), nullable=False)
    birth_year: Mapped[int] = mapped_column(Integer, nullable=False)
    height_cm_enc: Mapped[str | None] = mapped_column(EncryptedText, nullable=True)
    weight_kg_enc: Mapped[str | None] = mapped_column(EncryptedText, nullable=True)
    pregnancy_status: Mapped[str | None] = mapped_column(String(20), nullable=True)
    phone_enc: Mapped[str | None] = mapped_column(EncryptedText, nullable=True)
    notes_enc: Mapped[str | None] = mapped_column(EncryptedText, nullable=True)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="ACTIVE")
    deleted_at: Mapped[str | None] = mapped_column(String(40), nullable=True)
    created_at: Mapped[str] = mapped_column(String(40), nullable=False, default=utc_now_iso)
    updated_at: Mapped[str] = mapped_column(String(40), nullable=False, default=utc_now_iso)

    owner: Mapped[AppUser] = relationship(back_populates="members")
    reports: Mapped[list[Report]] = relationship(back_populates="member")
    assessments: Mapped[list[RiskAssessment]] = relationship(back_populates="member")
    plans: Mapped[list[HealthPlan]] = relationship(back_populates="member")


class Indicator(Base):
    __tablename__ = "indicator"
    __table_args__ = (Index("ix_indicator_category_enabled", "category", "enabled"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    code: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    aliases_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    category: Mapped[str] = mapped_column(String(24), nullable=False)
    default_unit: Mapped[str | None] = mapped_column(String(40), nullable=True)
    value_type: Mapped[str] = mapped_column(String(16), nullable=False, default="NUMERIC")
    precision: Mapped[int] = mapped_column(Integer, nullable=False, default=2)
    enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)


class ReferenceRange(Base):
    __tablename__ = "reference_range"
    __table_args__ = (Index("ix_range_lookup", "indicator_id", "sex", "pregnancy", "age_min"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    indicator_id: Mapped[str] = mapped_column(
        ForeignKey("indicator.id", ondelete="CASCADE"), nullable=False, index=True
    )
    sex: Mapped[str] = mapped_column(String(8), nullable=False, default="ANY")
    age_min: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    age_max: Mapped[int] = mapped_column(Integer, nullable=False, default=120)
    pregnancy: Mapped[str] = mapped_column(String(8), nullable=False, default="ANY")
    lower_value: Mapped[float | None] = mapped_column(Float, nullable=True)
    upper_value: Mapped[float | None] = mapped_column(Float, nullable=True)
    lower_inclusive: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    upper_inclusive: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    unit: Mapped[str] = mapped_column(String(40), nullable=False, default="")
    source: Mapped[str | None] = mapped_column(Text, nullable=True)
    effective_from: Mapped[str] = mapped_column(String(10), nullable=False, default="2000-01-01")
    effective_to: Mapped[str | None] = mapped_column(String(10), nullable=True)


class Report(Base):
    __tablename__ = "report"
    __table_args__ = (
        Index("ix_report_member_date", "member_id", "exam_date"),
        Index("ix_report_member_status", "member_id", "status"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    member_id: Mapped[str] = mapped_column(
        ForeignKey("family_member.id", ondelete="CASCADE"), nullable=False, index=True
    )
    exam_date: Mapped[str] = mapped_column(String(10), nullable=False)
    institution_enc: Mapped[str | None] = mapped_column(EncryptedText, nullable=True)
    report_type: Mapped[str | None] = mapped_column(String(16), nullable=True)
    source: Mapped[str] = mapped_column(String(12), nullable=False, default="MANUAL")
    status: Mapped[str] = mapped_column(String(12), nullable=False, default="DRAFT")
    note_enc: Mapped[str | None] = mapped_column(EncryptedText, nullable=True)
    file_path: Mapped[str | None] = mapped_column(String(255), nullable=True)
    file_mime: Mapped[str | None] = mapped_column(String(80), nullable=True)
    file_size: Mapped[int | None] = mapped_column(Integer, nullable=True)
    ocr_job_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    supersedes_report_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    confirmed_at: Mapped[str | None] = mapped_column(String(40), nullable=True)
    created_at: Mapped[str] = mapped_column(String(40), nullable=False, default=utc_now_iso)
    updated_at: Mapped[str] = mapped_column(String(40), nullable=False, default=utc_now_iso)

    member: Mapped[FamilyMember] = relationship(back_populates="reports")
    metrics: Mapped[list[ReportMetric]] = relationship(
        back_populates="report", cascade="all, delete-orphan", order_by="ReportMetric.line_no"
    )
    assessments: Mapped[list[RiskAssessment]] = relationship(
        back_populates="report", cascade="all, delete-orphan"
    )


class ReportMetric(Base):
    __tablename__ = "report_metric"
    __table_args__ = (
        UniqueConstraint("report_id", "line_no", name="uq_report_metric_line"),
        Index("ix_metric_indicator_report", "indicator_id", "report_id"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    report_id: Mapped[str] = mapped_column(
        ForeignKey("report.id", ondelete="CASCADE"), nullable=False, index=True
    )
    indicator_id: Mapped[str] = mapped_column(
        ForeignKey("indicator.id"), nullable=False, index=True
    )
    line_no: Mapped[int] = mapped_column(Integer, nullable=False)
    raw_name_enc: Mapped[str | None] = mapped_column(EncryptedText, nullable=True)
    value_enc: Mapped[str] = mapped_column(EncryptedText, nullable=False)
    unit: Mapped[str | None] = mapped_column(String(40), nullable=True)
    ref_lower: Mapped[float | None] = mapped_column(Float, nullable=True)
    ref_upper: Mapped[float | None] = mapped_column(Float, nullable=True)
    ref_text: Mapped[str | None] = mapped_column(String(80), nullable=True)
    flag_override: Mapped[str | None] = mapped_column(String(4), nullable=True)
    source_page: Mapped[int | None] = mapped_column(Integer, nullable=True)
    bbox_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    evidence_enc: Mapped[str | None] = mapped_column(EncryptedText, nullable=True)
    ocr_confidence: Mapped[float | None] = mapped_column(Float, nullable=True)
    corrected: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[str] = mapped_column(String(40), nullable=False, default=utc_now_iso)

    report: Mapped[Report] = relationship(back_populates="metrics")
    indicator: Mapped[Indicator] = relationship()


class OcrJob(Base):
    __tablename__ = "ocr_job"
    __table_args__ = (
        Index("ix_ocr_member_created", "member_id", "created_at"),
        Index("ix_ocr_status", "status"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    member_id: Mapped[str] = mapped_column(
        ForeignKey("family_member.id", ondelete="CASCADE"), nullable=False, index=True
    )
    report_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="PENDING")
    layout_type: Mapped[str | None] = mapped_column(String(12), nullable=True)
    file_path: Mapped[str] = mapped_column(String(255), nullable=False)
    original_name_enc: Mapped[str | None] = mapped_column(EncryptedText, nullable=True)
    sha256: Mapped[str | None] = mapped_column(String(64), nullable=True)
    raw_result_enc: Mapped[str | None] = mapped_column(EncryptedText, nullable=True)
    confidence_avg: Mapped[float | None] = mapped_column(Float, nullable=True)
    error_code: Mapped[str | None] = mapped_column(String(40), nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[str] = mapped_column(String(40), nullable=False, default=utc_now_iso)
    started_at: Mapped[str | None] = mapped_column(String(40), nullable=True)
    finished_at: Mapped[str | None] = mapped_column(String(40), nullable=True)


class RiskRule(Base):
    __tablename__ = "risk_rule"
    __table_args__ = (UniqueConstraint("version", "code", name="uq_rule_version_code"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    version: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    code: Mapped[str] = mapped_column(String(64), nullable=False)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    priority: Mapped[int] = mapped_column(Integer, nullable=False, default=100)
    severity: Mapped[str] = mapped_column(String(20), nullable=False)
    critical: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    scope: Mapped[str] = mapped_column(String(12), nullable=False, default="METRIC")
    condition_json: Mapped[str] = mapped_column(Text, nullable=False)
    explain_template: Mapped[str] = mapped_column(Text, nullable=False)
    action_template: Mapped[str] = mapped_column(Text, nullable=False)
    source_ref: Mapped[str | None] = mapped_column(Text, nullable=True)
    enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class RiskAssessment(Base):
    __tablename__ = "risk_assessment"
    __table_args__ = (
        Index("ix_assessment_member_created", "member_id", "created_at"),
        Index("ix_assessment_report_created", "report_id", "created_at"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    member_id: Mapped[str] = mapped_column(
        ForeignKey("family_member.id", ondelete="CASCADE"), nullable=False, index=True
    )
    report_id: Mapped[str] = mapped_column(
        ForeignKey("report.id", ondelete="CASCADE"), nullable=False, index=True
    )
    rule_version: Mapped[str] = mapped_column(String(40), nullable=False)
    overall_level: Mapped[str] = mapped_column(String(20), nullable=False)
    critical: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    needs_review: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    confidence: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    data_completeness: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    latency_ms: Mapped[int | None] = mapped_column(Integer, nullable=True)
    input_hash: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    trace_enc: Mapped[str | None] = mapped_column(EncryptedText, nullable=True)
    created_at: Mapped[str] = mapped_column(String(40), nullable=False, default=utc_now_iso)

    member: Mapped[FamilyMember] = relationship(back_populates="assessments")
    report: Mapped[Report] = relationship(back_populates="assessments")
    findings: Mapped[list[RiskFinding]] = relationship(
        back_populates="assessment", cascade="all, delete-orphan"
    )


class RiskFinding(Base):
    __tablename__ = "risk_finding"
    __table_args__ = (
        Index("ix_finding_assessment_level", "assessment_id", "level"),
        Index("ix_finding_rule", "rule_code"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    assessment_id: Mapped[str] = mapped_column(
        ForeignKey("risk_assessment.id", ondelete="CASCADE"), nullable=False, index=True
    )
    indicator_id: Mapped[str | None] = mapped_column(
        ForeignKey("indicator.id"), nullable=True
    )
    metric_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    level: Mapped[str] = mapped_column(String(20), nullable=False)
    rule_code: Mapped[str] = mapped_column(String(64), nullable=False)
    critical: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    deviation_enc: Mapped[str | None] = mapped_column(EncryptedText, nullable=True)
    explanation_enc: Mapped[str] = mapped_column(EncryptedText, nullable=False)
    action_enc: Mapped[str] = mapped_column(EncryptedText, nullable=False)
    evidence_enc: Mapped[str | None] = mapped_column(EncryptedText, nullable=True)
    created_at: Mapped[str] = mapped_column(String(40), nullable=False, default=utc_now_iso)

    assessment: Mapped[RiskAssessment] = relationship(back_populates="findings")


class HealthPlan(Base):
    __tablename__ = "health_plan"
    __table_args__ = (Index("ix_plan_member_week", "member_id", "week_start"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    member_id: Mapped[str] = mapped_column(
        ForeignKey("family_member.id", ondelete="CASCADE"), nullable=False, index=True
    )
    assessment_id: Mapped[str] = mapped_column(
        ForeignKey("risk_assessment.id", ondelete="CASCADE"), nullable=False
    )
    week_start: Mapped[str] = mapped_column(String(10), nullable=False)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="GENERATED")
    source_note_enc: Mapped[str | None] = mapped_column(EncryptedText, nullable=True)
    created_at: Mapped[str] = mapped_column(String(40), nullable=False, default=utc_now_iso)

    member: Mapped[FamilyMember] = relationship(back_populates="plans")
    items: Mapped[list[HealthPlanItem]] = relationship(
        back_populates="plan", cascade="all, delete-orphan", order_by="HealthPlanItem.day_of_week"
    )


class HealthPlanItem(Base):
    __tablename__ = "health_plan_item"
    __table_args__ = (Index("ix_plan_item_lookup", "plan_id", "day_of_week", "category"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    plan_id: Mapped[str] = mapped_column(
        ForeignKey("health_plan.id", ondelete="CASCADE"), nullable=False, index=True
    )
    day_of_week: Mapped[int] = mapped_column(Integer, nullable=False)
    category: Mapped[str] = mapped_column(String(12), nullable=False)
    content_enc: Mapped[str] = mapped_column(EncryptedText, nullable=False)
    done: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    done_at: Mapped[str | None] = mapped_column(String(40), nullable=True)
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    plan: Mapped[HealthPlan] = relationship(back_populates="items")


class Article(Base):
    __tablename__ = "article"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    slug: Mapped[str] = mapped_column(String(120), unique=True, nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    content_md: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[str] = mapped_column(String(16), nullable=False)
    tags_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="PUBLISHED")
    published_at: Mapped[str | None] = mapped_column(String(40), nullable=True)
    created_at: Mapped[str] = mapped_column(String(40), nullable=False, default=utc_now_iso)
    updated_at: Mapped[str] = mapped_column(String(40), nullable=False, default=utc_now_iso)


class AdviceTemplate(Base):
    __tablename__ = "advice_template"
    __table_args__ = (Index("ix_advice_lookup", "indicator_id", "level", "enabled"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    indicator_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    level: Mapped[str | None] = mapped_column(String(20), nullable=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    body_md: Mapped[str] = mapped_column(Text, nullable=False)
    source_ref: Mapped[str | None] = mapped_column(Text, nullable=True)
    enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[str] = mapped_column(String(40), nullable=False, default=utc_now_iso)
    updated_at: Mapped[str] = mapped_column(String(40), nullable=False, default=utc_now_iso)


class AuditLog(Base):
    __tablename__ = "audit_log"
    __table_args__ = (Index("ix_audit_created", "created_at"), Index("ix_audit_actor_created", "actor_id", "created_at"))

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    actor_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    action: Mapped[str] = mapped_column(String(40), nullable=False)
    resource_type: Mapped[str] = mapped_column(String(30), nullable=False)
    resource_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    member_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    ip: Mapped[str | None] = mapped_column(String(64), nullable=True)
    result: Mapped[str] = mapped_column(String(16), nullable=False, default="SUCCESS")
    detail_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[str] = mapped_column(String(40), nullable=False, default=utc_now_iso)
