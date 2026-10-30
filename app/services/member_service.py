from __future__ import annotations

from datetime import date, timedelta
from pathlib import Path

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.core.audit import audit
from app.core.config import get_settings
from app.core.errors import DomainError
from app.core.files import delete_encrypted
from app.core.time import age_from_birth_year, utc_now_iso
from app.domain.models import (
    FamilyMember,
    HealthPlan,
    HealthPlanItem,
    OcrJob,
    Report,
    ReportMetric,
    RiskAssessment,
)
from app.domain.values import flag_for
from app.repositories.member_repo import MemberRepository
from app.schemas.common import Page
from app.schemas.member import (
    LatestAssessmentDTO,
    LatestReportDTO,
    MemberCreate,
    MemberDTO,
    MemberSummaryDTO,
    MemberUpdate,
    PlanTodayDTO,
)


def _to_float(value: str | None) -> float | None:
    if value is None or value == "":
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _bmi(height_cm: float | None, weight_kg: float | None) -> float | None:
    if not height_cm or not weight_kg or height_cm <= 0:
        return None
    return round(weight_kg / ((height_cm / 100) ** 2), 1)


class MemberService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = MemberRepository(db)

    def _dto(self, member: FamilyMember) -> MemberDTO:
        height = _to_float(member.height_cm_enc)
        weight = _to_float(member.weight_kg_enc)
        return MemberDTO(
            id=member.id,
            name=member.name_enc,
            relation=member.relation,
            sex=member.sex,
            age=age_from_birth_year(member.birth_year),
            birth_year=member.birth_year,
            height_cm=height,
            weight_kg=weight,
            bmi=_bmi(height, weight),
            pregnancy_status=member.pregnancy_status,
            phone=member.phone_enc,
            notes=member.notes_enc,
            report_count=self.repo.report_count(member.id),
            last_exam_date=self.repo.last_exam_date(member.id),
            latest_level=self.repo.latest_level(member.id),
        )

    def list(self, owner_id: str, page: int, size: int) -> Page[MemberDTO]:
        page = max(0, page)
        size = min(max(size, 1), 100)
        members = self.repo.list_owned(owner_id, page, size)
        total = self.repo.count_owned(owner_id)
        return Page[MemberDTO](
            items=[self._dto(member) for member in members],
            page=page,
            size=size,
            total=total,
            total_pages=(total + size - 1) // size,
        )

    def get_owned(self, member_id: str, owner_id: str) -> FamilyMember:
        member = self.repo.get_owned(member_id, owner_id)
        if member is None:
            raise DomainError("MEMBER_NOT_FOUND", "成员不存在或无权访问。", 404)
        return member

    def get(self, member_id: str, owner_id: str) -> MemberDTO:
        return self._dto(self.get_owned(member_id, owner_id))

    def summary(self, member_id: str, owner_id: str) -> MemberSummaryDTO:
        member = self.get_owned(member_id, owner_id)
        latest_report = self.db.scalar(
            select(Report)
            .where(Report.member_id == member.id, Report.status == "CONFIRMED")
            .order_by(Report.exam_date.desc(), Report.created_at.desc())
            .limit(1)
            .options(selectinload(Report.metrics).selectinload(ReportMetric.indicator))
        )
        report_dto = None
        if latest_report is not None:
            abnormal = 0
            for metric in latest_report.metrics:
                try:
                    number = float(metric.value_enc)
                    text = None
                except (TypeError, ValueError):
                    number = None
                    text = metric.value_enc
                flag = metric.flag_override or flag_for(
                    number, text, metric.ref_lower, metric.ref_upper
                )
                if flag in {"H", "L"}:
                    abnormal += 1
            report_dto = LatestReportDTO(
                id=latest_report.id,
                exam_date=latest_report.exam_date,
                metric_count=len(latest_report.metrics),
                abnormal_count=abnormal,
            )
        latest_assessment = self.db.scalar(
            select(RiskAssessment)
            .where(RiskAssessment.member_id == member.id)
            .order_by(RiskAssessment.created_at.desc())
            .limit(1)
        )
        assessment_dto = (
            LatestAssessmentDTO(
                id=latest_assessment.id,
                overall_level=latest_assessment.overall_level,
                critical=bool(latest_assessment.critical),
                needs_review=bool(latest_assessment.needs_review),
                confidence=latest_assessment.confidence,
                created_at=latest_assessment.created_at,
            )
            if latest_assessment
            else None
        )
        assessment_count = int(
            self.db.scalar(
                select(func.count(RiskAssessment.id)).where(
                    RiskAssessment.member_id == member.id
                )
            )
            or 0
        )
        plan_count = int(
            self.db.scalar(
                select(func.count(HealthPlan.id)).where(
                    HealthPlan.member_id == member.id,
                    HealthPlan.status != "ARCHIVED",
                )
            )
            or 0
        )
        today = date.today()
        week_start = (today - timedelta(days=today.weekday())).isoformat()
        plan = self.db.scalar(
            select(HealthPlan)
            .where(
                HealthPlan.member_id == member.id,
                HealthPlan.week_start == week_start,
                HealthPlan.status != "ARCHIVED",
            )
            .order_by(HealthPlan.created_at.desc())
            .limit(1)
            .options(selectinload(HealthPlan.items))
        )
        plan_today = None
        if plan is not None:
            day_items = [item for item in plan.items if item.day_of_week == today.isoweekday()]
            plan_today = PlanTodayDTO(
                plan_id=plan.id,
                done=sum(1 for item in day_items if item.done),
                total=len(day_items),
            )
        return MemberSummaryDTO(
            member={"id": member.id, "name": member.name_enc},
            latest_report=report_dto,
            latest_assessment=assessment_dto,
            counts={
                "reports": self.repo.report_count(member.id),
                "assessments": assessment_count,
                "plans": plan_count,
            },
            plan_today=plan_today,
        )

    def _validate_pregnancy(self, sex: str, pregnancy: str | None) -> None:
        if pregnancy and sex != "FEMALE":
            raise DomainError(
                "VALIDATION_ERROR",
                "妊娠状态仅女性成员可设置。",
                400,
                [{"field": "pregnancyStatus", "message": "仅女性成员可设置"}],
            )

    def create(self, owner_id: str, payload: MemberCreate, ip: str = "unknown") -> MemberDTO:
        self._validate_pregnancy(payload.sex, payload.pregnancy_status)
        member = FamilyMember(
            owner_id=owner_id,
            name_enc=payload.name.strip(),
            relation=payload.relation,
            sex=payload.sex,
            birth_year=payload.birth_year,
            height_cm_enc=str(payload.height_cm) if payload.height_cm is not None else None,
            weight_kg_enc=str(payload.weight_kg) if payload.weight_kg is not None else None,
            pregnancy_status=payload.pregnancy_status if payload.sex == "FEMALE" else None,
            phone_enc=payload.phone or None,
            notes_enc=payload.notes or None,
            status="ACTIVE",
            created_at=utc_now_iso(),
            updated_at=utc_now_iso(),
        )
        self.db.add(member)
        self.db.flush()
        audit(
            self.db,
            action="MEMBER_CREATE",
            resource_type="MEMBER",
            actor_id=owner_id,
            resource_id=member.id,
            member_id=member.id,
            ip=ip,
        )
        self.db.commit()
        return self._dto(member)

    def update(
        self, member_id: str, owner_id: str, payload: MemberUpdate, ip: str = "unknown"
    ) -> MemberDTO:
        member = self.get_owned(member_id, owner_id)
        values = payload.model_dump(exclude_unset=True)
        next_sex = values.get("sex", member.sex)
        next_pregnancy = values.get("pregnancy_status", member.pregnancy_status)
        if next_sex != "FEMALE":
            if "pregnancy_status" in values and values["pregnancy_status"]:
                self._validate_pregnancy(next_sex, values["pregnancy_status"])
            next_pregnancy = None
        elif "pregnancy_status" in values:
            next_pregnancy = values["pregnancy_status"]

        if "name" in values:
            member.name_enc = values["name"].strip()
        if "relation" in values:
            member.relation = values["relation"]
        if "sex" in values:
            member.sex = values["sex"]
        if "birth_year" in values:
            member.birth_year = values["birth_year"]
        if "height_cm" in values:
            member.height_cm_enc = (
                str(values["height_cm"]) if values["height_cm"] is not None else None
            )
        if "weight_kg" in values:
            member.weight_kg_enc = (
                str(values["weight_kg"]) if values["weight_kg"] is not None else None
            )
        member.pregnancy_status = next_pregnancy
        if "phone" in values:
            member.phone_enc = values["phone"] or None
        if "notes" in values:
            member.notes_enc = values["notes"] or None
        member.updated_at = utc_now_iso()
        audit(
            self.db,
            action="MEMBER_UPDATE",
            resource_type="MEMBER",
            actor_id=owner_id,
            resource_id=member.id,
            member_id=member.id,
            ip=ip,
        )
        self.db.commit()
        return self._dto(member)

    def delete(self, member_id: str, owner_id: str, ip: str = "unknown") -> None:
        member = self.get_owned(member_id, owner_id)
        settings = get_settings()
        data_root = Path(settings.database_path).parent.resolve()
        upload_root = Path(settings.upload_dir).resolve()

        for report in self.db.scalars(select(Report).where(Report.member_id == member.id)):
            if report.file_path:
                file_path = (data_root / report.file_path).resolve()
                try:
                    file_path.relative_to(upload_root)
                    file_path.unlink(missing_ok=True)
                except ValueError:
                    pass
            report.status = "VOID"
        for job in self.db.scalars(select(OcrJob).where(OcrJob.member_id == member.id)):
            delete_encrypted(job.file_path)
        for plan in self.db.scalars(select(HealthPlan).where(HealthPlan.member_id == member.id)):
            plan.status = "ARCHIVED"

        member.status = "DELETED"
        member.deleted_at = utc_now_iso()
        member.updated_at = utc_now_iso()
        audit(
            self.db,
            action="MEMBER_DELETE",
            resource_type="MEMBER",
            actor_id=owner_id,
            resource_id=member.id,
            member_id=member.id,
            ip=ip,
        )
        self.db.commit()
