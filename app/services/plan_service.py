from __future__ import annotations

import json
from datetime import date, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.audit import audit
from app.core.errors import DomainError
from app.core.time import utc_now_iso
from app.domain.models import (
    FamilyMember,
    HealthPlan,
    HealthPlanItem,
    Report,
    RiskAssessment,
)
from app.domain.plan import PlanProfile, build_plan_items, build_precautions
from app.domain.values import age_at
from app.repositories.member_repo import MemberRepository
from app.repositories.risk_repo import RiskRepository
from app.schemas.plan import PlanDayDTO, PlanDTO

DISCLAIMER = "本计划用于健康信息整理与生活方式提示，不构成诊断或治疗建议；不含药物和剂量。"


class PlanService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.members = MemberRepository(db)
        self.risk = RiskRepository(db)

    def _profile(self, member: FamilyMember, assessment: RiskAssessment) -> PlanProfile:
        codes = set()
        for finding in assessment.findings:
            codes.add(finding.rule_code)
            try:
                evidence = json.loads(finding.evidence_enc or "{}")
            except ValueError:
                evidence = {}
            if evidence.get("indicatorCode"):
                codes.add(evidence["indicatorCode"])
        return PlanProfile(
            has_hypertension=any(
                code.startswith("BP_") or code == "METABOLIC_CLUSTER" or code in {"SBP", "DBP"}
                for code in codes
            ),
            has_glucose=any(
                code.startswith("GLU_") or code in {"GLU_FASTING", "HBA1C"} for code in codes
            ),
            has_lipid=any(
                code.startswith("TG_")
                or code.startswith("LDL_")
                or code in {"TG", "LDL_C", "TC", "HDL_C"}
                for code in codes
            ),
            has_uric=any(code.startswith("UA_") or code == "UA" for code in codes),
            has_liver=any(
                code.startswith("ALT_") or code in {"ALT", "AST", "GGT"} for code in codes
            ),
            pregnancy=member.pregnancy_status == "PREGNANT",
            older_adult=age_at(member.birth_year, date.today()) >= 65,
        )

    def generate(
        self,
        member_id: str,
        owner_id: str,
        assessment_id: str,
        week_start: date,
        force: bool = False,
        ip: str = "unknown",
    ) -> tuple[PlanDTO, bool]:
        member = self.members.get_owned(member_id, owner_id)
        if member is None:
            raise DomainError("MEMBER_NOT_FOUND", "成员不存在或无权访问。", 404)
        assessment = self.risk.get_owned(assessment_id, owner_id)
        if assessment is None or assessment.member_id != member.id:
            raise DomainError("ASSESSMENT_NOT_FOUND", "评估不存在或无权访问。", 404)
        if week_start.weekday() != 0:
            raise DomainError("VALIDATION_ERROR", "weekStart 必须是周一。", 400)
        week_key = week_start.isoformat()
        existing = self.db.scalar(
            select(HealthPlan)
            .where(
                HealthPlan.member_id == member.id,
                HealthPlan.week_start == week_key,
                HealthPlan.status != "ARCHIVED",
            )
            .order_by(HealthPlan.created_at.desc())
            .options(selectinload(HealthPlan.items))
        )
        if existing is not None and not force:
            return self._dto(existing, member, assessment), False
        if existing is not None:
            existing.status = "ARCHIVED"

        report = self.db.get(Report, assessment.report_id)
        month = report.exam_date[:7] if report else assessment.created_at[:7]
        profile = self._profile(member, assessment)
        plan = HealthPlan(
            member_id=member.id,
            assessment_id=assessment.id,
            week_start=week_key,
            status="ACTIVE",
            source_note_enc=f"依据 {month} 体检结果生成",
            created_at=utc_now_iso(),
        )
        self.db.add(plan)
        self.db.flush()
        for item in build_plan_items(profile):
            self.db.add(
                HealthPlanItem(
                    plan_id=plan.id,
                    day_of_week=item["day_of_week"],
                    category=item["category"],
                    content_enc=item["content"],
                    done=False,
                    sort_order=item["sort_order"],
                )
            )
        audit(
            self.db,
            action="PLAN_GENERATE",
            resource_type="HEALTH_PLAN",
            actor_id=owner_id,
            resource_id=plan.id,
            member_id=member.id,
            ip=ip,
            detail={"assessmentId": assessment.id, "weekStart": week_key},
        )
        self.db.commit()
        plan = self.db.scalar(
            select(HealthPlan)
            .where(HealthPlan.id == plan.id)
            .options(selectinload(HealthPlan.items))
        )
        if plan is None:
            raise DomainError("PLAN_NOT_READY", "计划生成失败。", 500)
        return self._dto(plan, member, assessment), True

    def get(
        self, member_id: str, owner_id: str, week_start: str | None = None
    ) -> PlanDTO:
        member = self.members.get_owned(member_id, owner_id)
        if member is None:
            raise DomainError("MEMBER_NOT_FOUND", "成员不存在或无权访问。", 404)
        conditions = [HealthPlan.member_id == member.id, HealthPlan.status != "ARCHIVED"]
        if week_start:
            conditions.append(HealthPlan.week_start == week_start)
        plan = self.db.scalar(
            select(HealthPlan)
            .where(*conditions)
            .order_by(HealthPlan.week_start.desc(), HealthPlan.created_at.desc())
            .options(selectinload(HealthPlan.items))
        )
        if plan is None:
            raise DomainError("PLAN_NOT_FOUND", "还没有健康计划。", 404)
        assessment = self.db.get(RiskAssessment, plan.assessment_id)
        if assessment is None:
            raise DomainError("PLAN_NOT_READY", "计划关联的评估不存在。", 409)
        return self._dto(plan, member, assessment)

    def update_item(
        self, item_id: str, owner_id: str, done: bool, ip: str = "unknown"
    ) -> PlanDayDTO:
        item = self.db.scalar(
            select(HealthPlanItem)
            .join(HealthPlan, HealthPlan.id == HealthPlanItem.plan_id)
            .join(FamilyMember, FamilyMember.id == HealthPlan.member_id)
            .where(
                HealthPlanItem.id == item_id,
                FamilyMember.owner_id == owner_id,
                FamilyMember.status == "ACTIVE",
                FamilyMember.deleted_at.is_(None),
            )
        )
        if item is None:
            raise DomainError("PLAN_ITEM_NOT_FOUND", "计划条目不存在或无权访问。", 404)
        item.done = done
        item.done_at = utc_now_iso() if done else None
        audit(
            self.db,
            action="PLAN_ITEM_UPDATE",
            resource_type="HEALTH_PLAN_ITEM",
            actor_id=owner_id,
            resource_id=item.id,
            member_id=item.plan.member_id,
            ip=ip,
            detail={"done": done},
        )
        self.db.commit()
        plan = item.plan
        member = plan.member
        assessment = self.db.get(RiskAssessment, plan.assessment_id)
        if assessment is None:
            raise DomainError("PLAN_NOT_READY", "计划关联的评估不存在。", 409)
        days = self._days(plan, member, assessment)
        target = next((day for day in days if day.day_of_week == item.day_of_week), None)
        if target is None:
            raise DomainError("PLAN_ITEM_NOT_FOUND", "计划条目不存在。", 404)
        return target

    def _days(
        self, plan: HealthPlan, member: FamilyMember, assessment: RiskAssessment
    ) -> list[PlanDayDTO]:
        profile = self._profile(member, assessment)
        precautions = build_precautions(profile)
        start = date.fromisoformat(plan.week_start)
        days: list[PlanDayDTO] = []
        for day_number in range(1, 8):
            diet = next(
                (
                    item
                    for item in plan.items
                    if item.day_of_week == day_number and item.category == "DIET"
                ),
                None,
            )
            exercise = next(
                (
                    item
                    for item in plan.items
                    if item.day_of_week == day_number and item.category == "EXERCISE"
                ),
                None,
            )
            days.append(
                PlanDayDTO(
                    day_of_week=day_number,
                    date=(start + timedelta(days=day_number - 1)).isoformat(),
                    diet=diet.content_enc if diet else "",
                    exercise=exercise.content_enc if exercise else "",
                    done_diet=bool(diet.done) if diet else False,
                    done_exercise=bool(exercise.done) if exercise else False,
                    diet_item_id=diet.id if diet else None,
                    exercise_item_id=exercise.id if exercise else None,
                )
            )
        return days

    def _dto(
        self, plan: HealthPlan, member: FamilyMember, assessment: RiskAssessment
    ) -> PlanDTO:
        profile = self._profile(member, assessment)
        return PlanDTO(
            id=plan.id,
            member_id=plan.member_id,
            assessment_id=plan.assessment_id,
            week_start=plan.week_start,
            status=plan.status,
            source_note=plan.source_note_enc or "",
            days=self._days(plan, member, assessment),
            precautions=build_precautions(profile),
            disclaimer=DISCLAIMER,
        )
