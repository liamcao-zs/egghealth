from __future__ import annotations

import json
import re
from datetime import date

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.audit import audit
from app.core.errors import DomainError
from app.core.time import utc_now_iso
from app.domain.models import (
    AdviceTemplate,
    AppUser,
    AuditLog,
    FamilyMember,
    Indicator,
    OcrJob,
    ReferenceRange,
    Report,
    RiskAssessment,
    RiskFinding,
    RiskRule,
)
from app.repositories.indicator_repo import IndicatorRepository
from app.schemas.admin import (
    AdminAdviceCreate,
    AdminAdviceDTO,
    AdminAdviceUpdate,
    AdminIndicatorCreate,
    AdminIndicatorUpdate,
    AdminRangeCreate,
    AdminRangeDTO,
    AdminRangeUpdate,
    AdminRuleDTO,
    AdminRuleStatsDTO,
    AdminStatsDTO,
    AuditDTO,
)
from app.schemas.common import Page
from app.schemas.indicator import IndicatorDTO
from app.services.article_service import sanitize_markdown
from app.services.indicator_service import indicator_dto

CATEGORIES = {"BLOOD", "LIVER", "RENAL", "LIPID", "GLUCOSE", "URINE", "VITAL", "OTHER"}
VALUE_TYPES = {"NUMERIC", "TEXT"}
SEX = {"ANY", "MALE", "FEMALE"}
PREGNANCY = {"ANY", "YES", "NO"}
LEVELS = {"ATTENTION", "REVISIT", "SEE_DOCTOR"}
CODE_RE = re.compile(r"^[A-Z0-9_]{2,64}$")


class AdminService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.indicators = IndicatorRepository(db)

    def _audit(self, admin: AppUser, action: str, resource_type: str, resource_id: str | None, **detail):
        audit(
            self.db,
            action=action,
            resource_type=resource_type,
            actor_id=admin.id,
            resource_id=resource_id,
            result="SUCCESS",
            detail=detail or None,
        )

    # indicators
    def list_indicators(
        self, q: str | None, category: str | None, enabled: bool | None
    ) -> list[IndicatorDTO]:
        return [
            indicator_dto(item)
            for item in self.indicators.list(category=category, q=q, enabled=enabled)
        ]

    def create_indicator(self, admin: AppUser, payload: AdminIndicatorCreate) -> IndicatorDTO:
        code = payload.code.strip().upper()
        if not CODE_RE.fullmatch(code):
            raise DomainError("VALIDATION_ERROR", "指标编码只能包含大写字母、数字和下划线。", 400)
        if self.indicators.get_by_code(code):
            raise DomainError("VALIDATION_ERROR", "指标编码已存在。", 400)
        if payload.category not in CATEGORIES:
            raise DomainError("VALIDATION_ERROR", "指标分类不合法。", 400)
        if payload.value_type not in VALUE_TYPES:
            raise DomainError("VALIDATION_ERROR", "值类型不合法。", 400)
        indicator = Indicator(
            code=code,
            name=payload.name.strip(),
            aliases_json=json.dumps(payload.aliases, ensure_ascii=False),
            category=payload.category,
            default_unit=payload.default_unit or "",
            value_type=payload.value_type,
            precision=payload.precision,
            enabled=payload.enabled,
            description=payload.description,
            sort_order=payload.sort_order,
        )
        self.db.add(indicator)
        self.db.flush()
        self._audit(admin, "ADMIN_UPDATE", "INDICATOR", indicator.id, code=code)
        self.db.commit()
        return indicator_dto(indicator)

    def update_indicator(
        self, admin: AppUser, indicator_id: str, payload: AdminIndicatorUpdate
    ) -> IndicatorDTO:
        indicator = self.indicators.get(indicator_id)
        if indicator is None:
            raise DomainError("INDICATOR_NOT_FOUND", "指标不存在。", 404)
        values = payload.model_dump(exclude_unset=True)
        if "category" in values and values["category"] not in CATEGORIES:
            raise DomainError("VALIDATION_ERROR", "指标分类不合法。", 400)
        if "value_type" in values and values["value_type"] not in VALUE_TYPES:
            raise DomainError("VALIDATION_ERROR", "值类型不合法。", 400)
        if "aliases" in values:
            indicator.aliases_json = json.dumps(values.pop("aliases"), ensure_ascii=False)
        for field, value in values.items():
            setattr(indicator, field, value)
        self._audit(admin, "ADMIN_UPDATE", "INDICATOR", indicator.id)
        self.db.commit()
        return indicator_dto(indicator)

    def disable_indicator(self, admin: AppUser, indicator_id: str) -> IndicatorDTO:
        indicator = self.indicators.get(indicator_id)
        if indicator is None:
            raise DomainError("INDICATOR_NOT_FOUND", "指标不存在。", 404)
        indicator.enabled = False
        self._audit(admin, "ADMIN_UPDATE", "INDICATOR", indicator.id, enabled=False)
        self.db.commit()
        return indicator_dto(indicator)

    # ranges
    @staticmethod
    def _range_dto(item: ReferenceRange) -> AdminRangeDTO:
        return AdminRangeDTO(
            id=item.id,
            indicator_id=item.indicator_id,
            sex=item.sex,
            age_min=item.age_min,
            age_max=item.age_max,
            pregnancy=item.pregnancy,
            lower=item.lower_value,
            upper=item.upper_value,
            lower_inclusive=bool(item.lower_inclusive),
            upper_inclusive=bool(item.upper_inclusive),
            unit=item.unit,
            source=item.source,
            effective_from=item.effective_from,
            effective_to=item.effective_to,
        )

    def list_ranges(self, indicator_id: str) -> list[AdminRangeDTO]:
        if self.indicators.get(indicator_id) is None:
            raise DomainError("INDICATOR_NOT_FOUND", "指标不存在。", 404)
        return [self._range_dto(item) for item in self.indicators.ranges(indicator_id)]

    @staticmethod
    def _check_range_values(
        sex: str,
        pregnancy: str,
        age_min: int,
        age_max: int,
        lower: float | None,
        upper: float | None,
        effective_from: str,
        effective_to: str | None,
    ) -> None:
        if sex not in SEX:
            raise DomainError("VALIDATION_ERROR", "性别维度不合法。", 400)
        if pregnancy not in PREGNANCY:
            raise DomainError("VALIDATION_ERROR", "妊娠维度不合法。", 400)
        if age_min > age_max:
            raise DomainError("VALIDATION_ERROR", "年龄下限不能大于上限。", 400)
        if lower is not None and upper is not None and lower > upper:
            raise DomainError("VALIDATION_ERROR", "参考下限不能大于上限。", 400)
        try:
            date.fromisoformat(effective_from)
            if effective_to:
                date.fromisoformat(effective_to)
                if effective_to < effective_from:
                    raise DomainError("VALIDATION_ERROR", "生效结束日期不能早于开始日期。", 400)
        except ValueError as exc:
            raise DomainError("VALIDATION_ERROR", "生效日期格式应为 YYYY-MM-DD。", 400) from exc

    def _check_overlap(
        self,
        indicator_id: str,
        *,
        sex: str,
        pregnancy: str,
        age_min: int,
        age_max: int,
        effective_from: str,
        effective_to: str | None,
        exclude_id: str | None = None,
    ) -> None:
        for item in self.indicators.ranges(indicator_id):
            if exclude_id and item.id == exclude_id:
                continue
            if item.sex != sex or item.pregnancy != pregnancy:
                continue
            if item.age_max < age_min or item.age_min > age_max:
                continue
            if effective_to and item.effective_from > effective_to:
                continue
            if item.effective_to and item.effective_to < effective_from:
                continue
            raise DomainError(
                "VALIDATION_ERROR", "同一维度存在重叠的参考区间。", 400
            )

    def create_range(
        self, admin: AppUser, indicator_id: str, payload: AdminRangeCreate
    ) -> AdminRangeDTO:
        indicator = self.indicators.get(indicator_id)
        if indicator is None:
            raise DomainError("INDICATOR_NOT_FOUND", "指标不存在。", 404)
        self._check_range_values(
            payload.sex,
            payload.pregnancy,
            payload.age_min,
            payload.age_max,
            payload.lower,
            payload.upper,
            payload.effective_from,
            payload.effective_to,
        )
        self._check_overlap(
            indicator.id,
            sex=payload.sex,
            pregnancy=payload.pregnancy,
            age_min=payload.age_min,
            age_max=payload.age_max,
            effective_from=payload.effective_from,
            effective_to=payload.effective_to,
        )
        item = ReferenceRange(
            indicator_id=indicator.id,
            sex=payload.sex,
            age_min=payload.age_min,
            age_max=payload.age_max,
            pregnancy=payload.pregnancy,
            lower_value=payload.lower,
            upper_value=payload.upper,
            lower_inclusive=payload.lower_inclusive,
            upper_inclusive=payload.upper_inclusive,
            unit=payload.unit or indicator.default_unit or "",
            source=payload.source,
            effective_from=payload.effective_from,
            effective_to=payload.effective_to,
        )
        self.db.add(item)
        self.db.flush()
        self._audit(admin, "ADMIN_UPDATE", "REFERENCE_RANGE", item.id)
        self.db.commit()
        return self._range_dto(item)

    def update_range(
        self, admin: AppUser, range_id: str, payload: AdminRangeUpdate
    ) -> AdminRangeDTO:
        item = self.db.get(ReferenceRange, range_id)
        if item is None:
            raise DomainError("RANGE_NOT_FOUND", "参考区间不存在。", 404)
        values = payload.model_dump(exclude_unset=True)
        merged = {
            "sex": values.get("sex", item.sex),
            "pregnancy": values.get("pregnancy", item.pregnancy),
            "age_min": values.get("age_min", item.age_min),
            "age_max": values.get("age_max", item.age_max),
            "lower": values.get("lower", item.lower_value),
            "upper": values.get("upper", item.upper_value),
            "effective_from": values.get("effective_from", item.effective_from),
            "effective_to": values.get("effective_to", item.effective_to),
        }
        self._check_range_values(**merged)
        self._check_overlap(
            item.indicator_id,
            sex=merged["sex"],
            pregnancy=merged["pregnancy"],
            age_min=merged["age_min"],
            age_max=merged["age_max"],
            effective_from=merged["effective_from"],
            effective_to=merged["effective_to"],
            exclude_id=item.id,
        )
        for key, value in values.items():
            if key == "lower":
                item.lower_value = value
            elif key == "upper":
                item.upper_value = value
            else:
                setattr(item, key, value)
        self._audit(admin, "ADMIN_UPDATE", "REFERENCE_RANGE", item.id)
        self.db.commit()
        return self._range_dto(item)

    def delete_range(self, admin: AppUser, range_id: str) -> None:
        item = self.db.get(ReferenceRange, range_id)
        if item is None:
            raise DomainError("RANGE_NOT_FOUND", "参考区间不存在。", 404)
        self._audit(admin, "ADMIN_UPDATE", "REFERENCE_RANGE", item.id, deleted=True)
        self.db.delete(item)
        self.db.commit()

    # advice
    @staticmethod
    def _advice_dto(item: AdviceTemplate) -> AdminAdviceDTO:
        return AdminAdviceDTO(
            id=item.id,
            indicator_id=item.indicator_id,
            level=item.level,
            title=item.title,
            body_md=item.body_md,
            source_ref=item.source_ref,
            enabled=bool(item.enabled),
        )

    def list_advice(
        self, indicator_id: str | None, level: str | None, enabled: bool | None
    ) -> list[AdminAdviceDTO]:
        stmt = select(AdviceTemplate)
        if indicator_id:
            stmt = stmt.where(AdviceTemplate.indicator_id == indicator_id)
        if level:
            stmt = stmt.where(AdviceTemplate.level == level)
        if enabled is not None:
            stmt = stmt.where(AdviceTemplate.enabled.is_(enabled))
        return [self._advice_dto(item) for item in self.db.scalars(stmt)]

    @staticmethod
    def _check_advice(indicator_id: str | None, level: str | None, db: Session) -> None:
        if level and level not in LEVELS:
            raise DomainError("VALIDATION_ERROR", "风险级别不合法。", 400)
        if indicator_id and db.get(Indicator, indicator_id) is None:
            raise DomainError("VALIDATION_ERROR", "关联指标不存在。", 400)

    def create_advice(self, admin: AppUser, payload: AdminAdviceCreate) -> AdminAdviceDTO:
        self._check_advice(payload.indicator_id, payload.level, self.db)
        item = AdviceTemplate(
            indicator_id=payload.indicator_id,
            level=payload.level,
            title=payload.title.strip(),
            body_md=sanitize_markdown(payload.body_md),
            source_ref=payload.source_ref,
            enabled=payload.enabled,
            created_at=utc_now_iso(),
            updated_at=utc_now_iso(),
        )
        self.db.add(item)
        self.db.flush()
        self._audit(admin, "ADMIN_UPDATE", "ADVICE", item.id)
        self.db.commit()
        return self._advice_dto(item)

    def update_advice(
        self, admin: AppUser, advice_id: str, payload: AdminAdviceUpdate
    ) -> AdminAdviceDTO:
        item = self.db.get(AdviceTemplate, advice_id)
        if item is None:
            raise DomainError("ADVICE_NOT_FOUND", "建议文案不存在。", 404)
        values = payload.model_dump(exclude_unset=True)
        self._check_advice(
            values.get("indicator_id", item.indicator_id),
            values.get("level", item.level),
            self.db,
        )
        for key, value in values.items():
            if key == "body_md" and value is not None:
                item.body_md = sanitize_markdown(value)
            else:
                setattr(item, key, value)
        item.updated_at = utc_now_iso()
        self._audit(admin, "ADMIN_UPDATE", "ADVICE", item.id)
        self.db.commit()
        return self._advice_dto(item)

    def delete_advice(self, admin: AppUser, advice_id: str) -> None:
        item = self.db.get(AdviceTemplate, advice_id)
        if item is None:
            raise DomainError("ADVICE_NOT_FOUND", "建议文案不存在。", 404)
        self._audit(admin, "ADMIN_UPDATE", "ADVICE", item.id, deleted=True)
        self.db.delete(item)
        self.db.commit()

    # rules
    def _rule_hits(self) -> tuple[dict[str, int], dict[str, str]]:
        counts = {
            code: int(count)
            for code, count in self.db.execute(
                select(RiskFinding.rule_code, func.count(RiskFinding.id)).group_by(
                    RiskFinding.rule_code
                )
            )
        }
        last = {
            code: value
            for code, value in self.db.execute(
                select(RiskFinding.rule_code, func.max(RiskFinding.created_at)).group_by(
                    RiskFinding.rule_code
                )
            )
        }
        return counts, last

    def list_rules(self, version: str | None) -> tuple[str, list[AdminRuleDTO]]:
        version = version or self.db.scalar(
            select(func.max(RiskRule.version))
        )
        if not version:
            return "", []
        counts, _ = self._rule_hits()
        rules = list(
            self.db.scalars(
                select(RiskRule)
                .where(RiskRule.version == version)
                .order_by(RiskRule.priority.asc(), RiskRule.code.asc())
            )
        )
        items = []
        for rule in rules:
            try:
                condition = json.loads(rule.condition_json)
            except ValueError:
                condition = {}
            items.append(
                AdminRuleDTO(
                    id=rule.id,
                    version=rule.version,
                    code=rule.code,
                    name=rule.name,
                    priority=rule.priority,
                    severity=rule.severity,
                    critical=bool(rule.critical),
                    scope=rule.scope,
                    condition=condition,
                    explain_template=rule.explain_template,
                    action_template=rule.action_template,
                    source_ref=rule.source_ref,
                    enabled=bool(rule.enabled),
                    hit_count=counts.get(rule.code, 0),
                )
            )
        return version, items

    def get_rule(self, code: str, version: str | None = None) -> AdminRuleDTO:
        version = version or self.db.scalar(select(func.max(RiskRule.version)))
        rule = self.db.scalar(
            select(RiskRule).where(
                RiskRule.code == code, RiskRule.version == version
            )
        )
        if rule is None:
            raise DomainError("RULE_NOT_FOUND", "规则不存在。", 404)
        counts, _ = self._rule_hits()
        try:
            condition = json.loads(rule.condition_json)
        except ValueError:
            condition = {}
        return AdminRuleDTO(
            id=rule.id,
            version=rule.version,
            code=rule.code,
            name=rule.name,
            priority=rule.priority,
            severity=rule.severity,
            critical=bool(rule.critical),
            scope=rule.scope,
            condition=condition,
            explain_template=rule.explain_template,
            action_template=rule.action_template,
            source_ref=rule.source_ref,
            enabled=bool(rule.enabled),
            hit_count=counts.get(rule.code, 0),
        )

    def rule_stats(self, code: str) -> AdminRuleStatsDTO:
        hits = int(
            self.db.scalar(
                select(func.count(RiskFinding.id)).where(RiskFinding.rule_code == code)
            )
            or 0
        )
        last = self.db.scalar(
            select(func.max(RiskFinding.created_at)).where(RiskFinding.rule_code == code)
        )
        low = int(
            self.db.scalar(
                select(func.count(RiskFinding.id))
                .join(
                    RiskAssessment,
                    RiskAssessment.id == RiskFinding.assessment_id,
                )
                .where(
                    RiskFinding.rule_code == code,
                    RiskAssessment.confidence < 0.65,
                )
            )
            or 0
        )
        return AdminRuleStatsDTO(
            code=code, hit_count=hits, last_hit=last, low_confidence_hits=low
        )

    # audit & stats
    def audit_logs(
        self,
        *,
        date_from: str | None,
        date_to: str | None,
        actor_id: str | None,
        action: str | None,
        page: int,
        size: int,
    ) -> Page[AuditDTO]:
        page = max(0, page)
        size = min(max(size, 1), 100)
        conditions = []
        if date_from:
            conditions.append(AuditLog.created_at >= date_from)
        if date_to:
            conditions.append(AuditLog.created_at <= f"{date_to}T23:59:59Z")
        if actor_id:
            conditions.append(AuditLog.actor_id == actor_id)
        if action:
            conditions.append(AuditLog.action == action)
        total = int(
            self.db.scalar(select(func.count(AuditLog.id)).where(*conditions)) or 0
        )
        rows = list(
            self.db.scalars(
                select(AuditLog)
                .where(*conditions)
                .order_by(AuditLog.created_at.desc())
                .offset(page * size)
                .limit(size)
            )
        )
        return Page[AuditDTO](
            items=[
                AuditDTO(
                    id=item.id,
                    actor_id=item.actor_id,
                    action=item.action,
                    resource_type=item.resource_type,
                    resource_id=item.resource_id,
                    member_id=item.member_id,
                    ip=item.ip,
                    result=item.result,
                    created_at=item.created_at,
                )
                for item in rows
            ],
            page=page,
            size=size,
            total=total,
            total_pages=(total + size - 1) // size,
        )

    def stats(self) -> AdminStatsDTO:
        members = int(
            self.db.scalar(
                select(func.count(FamilyMember.id)).where(
                    FamilyMember.status == "ACTIVE", FamilyMember.deleted_at.is_(None)
                )
            )
            or 0
        )
        reports = int(
            self.db.scalar(
                select(func.count(Report.id)).where(Report.status != "VOID")
            )
            or 0
        )
        assessments = int(
            self.db.scalar(select(func.count(RiskAssessment.id))) or 0
        )
        job_total = int(self.db.scalar(select(func.count(OcrJob.id))) or 0)
        job_success = int(
            self.db.scalar(
                select(func.count(OcrJob.id)).where(
                    OcrJob.status.in_(["PARSED", "APPLIED"])
                )
            )
            or 0
        )
        needs_review = int(
            self.db.scalar(
                select(func.count(RiskAssessment.id)).where(
                    RiskAssessment.needs_review.is_(True)
                )
            )
            or 0
        )
        top = list(
            self.db.execute(
                select(RiskFinding.rule_code, func.count(RiskFinding.id).label("count"))
                .group_by(RiskFinding.rule_code)
                .order_by(func.count(RiskFinding.id).desc())
                .limit(10)
            )
        )
        return AdminStatsDTO(
            members=members,
            reports=reports,
            assessments=assessments,
            ocr_success_rate=round(job_success / job_total * 100, 1) if job_total else 0.0,
            needs_review=needs_review,
            top_rules=[
                {"code": code, "count": int(count)} for code, count in top
            ],
        )
