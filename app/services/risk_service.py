from __future__ import annotations

import json
import logging
import time
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.agents.confidence import ConfidenceCalculator
from app.agents.conflict import ConflictResolver, ResolvedFinding
from app.agents.engine import RuleEngine, RuleSetProvider
from app.agents.explain import render
from app.agents.facts import FactSet, FactBuilder, MetricFacts
from app.core.audit import audit
from app.core.errors import DomainError
from app.core.time import utc_now_iso
from app.domain.models import (
    AdviceTemplate,
    FamilyMember,
    Report,
    RiskAssessment,
    RiskFinding,
)
from app.domain.risk import RANK, RiskLevel
from app.repositories.report_repo import ReportRepository
from app.repositories.risk_repo import RiskRepository
from app.schemas.common import Page
from app.schemas.risk import (
    AssessmentDTO,
    AssessmentSummaryDTO,
    FindingDTO,
    TraceDTO,
)

logger = logging.getLogger(__name__)

ENGINE_VERSION = "hta-lite-1.0"
DISCLAIMER = "本系统用于健康信息整理与风险提示，不构成诊断或治疗建议。"


class RiskService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.reports = ReportRepository(db)
        self.risk = RiskRepository(db)

    def assess_report(self, report_id: str, owner_id: str, force: bool = False) -> RiskAssessment:
        report = self.reports.get_owned(report_id, owner_id)
        if report is None:
            raise DomainError("REPORT_NOT_FOUND", "报告不存在或无权访问。", 404)
        return self.assess(report, force=force)

    def assess(self, report: Report, force: bool = False) -> RiskAssessment:
        if report.status != "CONFIRMED":
            raise DomainError("REPORT_NOT_CONFIRMED", "仅已确认报告可以评估。", 409)
        if not report.metrics:
            raise DomainError("NO_METRICS", "报告没有指标，无法评估。", 409)
        member = self.db.get(FamilyMember, report.member_id)
        if member is None:
            raise DomainError("MEMBER_NOT_FOUND", "成员不存在或无权访问。", 404)

        started = time.perf_counter()
        facts = FactBuilder(self.db).build(report, member)
        input_hash = facts.fingerprint()
        existing = self.risk.by_hash(report.id, input_hash)
        if existing is not None and not force:
            return existing

        version, rules = RuleSetProvider(self.db).load()
        if not rules:
            raise DomainError("RULE_SET_EMPTY", "规则集为空，无法评估。", 503)
        rule_names = {rule.code: rule.name for rule in rules}
        advice_templates = {
            (item.indicator_id, item.level): item.body_md
            for item in self.db.scalars(
                select(AdviceTemplate).where(AdviceTemplate.enabled.is_(True))
            )
        }
        engine_result = RuleEngine(rules).evaluate(facts)
        resolution = ConflictResolver().resolve(engine_result.matches)
        matched_codes = {
            match.metric.code
            for match in engine_result.matches
            if match.metric is not None and match.rule.severity != RiskLevel.UNKNOWN.value
        }
        confidence = ConfidenceCalculator().calculate(
            facts,
            covered_codes=engine_result.covered_codes,
            matched_codes=matched_codes,
        )
        quality_details = self._quality_details(facts)

        overall = resolution.overall_level
        if quality_details and overall == RiskLevel.NORMAL.value:
            overall = RiskLevel.UNKNOWN.value
        if resolution.critical:
            overall = RiskLevel.SEE_DOCTOR.value
        needs_review = (
            confidence.needs_review
            or bool(quality_details)
            or any(
                finding.level == RiskLevel.UNKNOWN.value
                for finding in resolution.findings
            )
        )
        latency_ms = max(1, int((time.perf_counter() - started) * 1000))

        try:
            assessment = RiskAssessment(
                member_id=report.member_id,
                report_id=report.id,
                rule_version=version,
                overall_level=overall,
                critical=resolution.critical,
                needs_review=needs_review,
                confidence=confidence.value,
                data_completeness=facts.data.completeness,
                latency_ms=latency_ms,
                input_hash=input_hash,
                created_at=utc_now_iso(),
            )
            self.db.add(assessment)
            self.db.flush()

            for resolved in resolution.findings:
                if (
                    resolved.rule.code == "DATA_QUALITY"
                    and resolved.metric is None
                    and quality_details
                ):
                    # The per-indicator quality findings below are more actionable.
                    continue
                explanation, action = render(resolved.rule, resolved.facts, resolved.metric)
                advice = None
                if resolved.metric:
                    advice = advice_templates.get(
                        (resolved.metric.indicator_id, resolved.level)
                    ) or advice_templates.get((None, resolved.level))
                else:
                    advice = advice_templates.get((None, resolved.level))
                if advice:
                    action = advice
                if resolved.supporting_rules:
                    supporting_names = [
                        rule_names.get(code, code) for code in resolved.supporting_rules
                    ]
                    explanation = (
                        explanation.rstrip("。")
                        + "。补充依据："
                        + "、".join(supporting_names)
                        + "。"
                    )
                evidence = self._evidence(
                    resolved.metric,
                    rule_code=resolved.rule.code,
                    source=resolved.rule.source_ref,
                    supporting_rules=resolved.supporting_rules,
                    extra={"deviation": self._deviation(resolved.metric)},
                )
                self.db.add(
                    RiskFinding(
                        assessment_id=assessment.id,
                        indicator_id=(
                            resolved.metric.indicator_id if resolved.metric else None
                        ),
                        metric_id=resolved.metric.metric_id if resolved.metric else None,
                        level=resolved.level,
                        rule_code=resolved.rule.code,
                        critical=resolved.rule.critical,
                        deviation_enc=self._deviation(resolved.metric) if resolved.metric else None,
                        explanation_enc=explanation,
                        action_enc=action,
                        evidence_enc=json.dumps(evidence, ensure_ascii=False),
                        created_at=utc_now_iso(),
                    )
                )

            for detail in quality_details:
                self.db.add(self._quality_finding(detail, assessment.id))

            trace = {
                "engineVersion": ENGINE_VERSION,
                "ruleSetVersion": version,
                "inputHash": input_hash,
                "latencyMs": latency_ms,
                "confidenceComponents": confidence.components,
                "matched": engine_result.matched_trace,
                "notMatchedTop": engine_result.not_matched_top,
                "conflictResolution": "；".join(resolution.notes) if resolution.notes else "未发生规则冲突",
                "dataQuality": {
                    "unitMissing": facts.data.unit_missing,
                    "rangeMissing": facts.data.range_missing,
                    "lowConfidence": facts.data.low_confidence_count,
                    "duplicateConflicts": facts.data.duplicate_conflicts,
                    "unitUncertain": facts.data.unit_uncertain_count,
                    "completeness": facts.data.completeness,
                },
                "dataQualityFindings": [
                    {
                        "indicatorCode": detail["metric"].code,
                        "indicatorName": detail["metric"].name,
                        "reasons": detail["reasons"],
                    }
                    for detail in quality_details
                ],
                "evaluatedRules": engine_result.evaluated,
            }
            assessment.trace_enc = json.dumps(trace, ensure_ascii=False)
            audit(
                self.db,
                action="ASSESSMENT_CREATE",
                resource_type="ASSESSMENT",
                actor_id=member.owner_id,
                resource_id=assessment.id,
                member_id=member.id,
                detail={
                    "reportId": report.id,
                    "ruleVersion": version,
                    "overall": overall,
                },
            )
            self.db.commit()
            return assessment
        except Exception:
            self.db.rollback()
            logger.exception("assessment failed report=%s", report.id)
            raise

    def _quality_details(self, facts: FactSet) -> list[dict]:
        details = []
        for metric in facts.metrics.values():
            reasons: list[str] = []
            if metric.code in facts.duplicate_codes:
                reasons.append("同一指标存在多个不一致的值，本次未参与阈值判断")
            if metric.ocr_confidence is not None and metric.ocr_confidence < 0.75:
                reasons.append(
                    f"识别置信度 {round(metric.ocr_confidence * 100)}%，建议核对原图"
                )
            if metric.unit_uncertain:
                reasons.append(f"单位「{metric.unit}」无法确认，本次不套阈值")
            if metric.value is not None and metric.ref is None:
                reasons.append("参考区间待维护")
            if reasons:
                details.append({"metric": metric, "reasons": reasons})
        return details

    def _quality_finding(self, detail: dict, assessment_id: str) -> RiskFinding:
        metric = detail["metric"]
        reasons = detail["reasons"]
        explanation = f"「{metric.name}」需要复核：" + "；".join(reasons) + "。该提示不改变医学分级。"
        action = "请核对原图或原始报告，必要时手工修正后再评估。"
        evidence = self._evidence(
            metric,
            rule_code="DATA_QUALITY",
            source="数据质量规则（不构成诊断）",
            supporting_rules=[],
            extra={"reasons": reasons},
        )
        return RiskFinding(
            assessment_id=assessment_id,
            indicator_id=metric.indicator_id,
            metric_id=metric.metric_id,
            level=RiskLevel.UNKNOWN.value,
            rule_code="DATA_QUALITY",
            critical=False,
            deviation_enc="待复核",
            explanation_enc=explanation,
            action_enc=action,
            evidence_enc=json.dumps(evidence, ensure_ascii=False),
            created_at=utc_now_iso(),
        )

    @staticmethod
    def _evidence(
        metric: MetricFacts | None,
        *,
        rule_code: str,
        source: str | None,
        supporting_rules: list[str],
        extra: dict | None = None,
    ) -> dict:
        evidence = {
            "indicatorCode": metric.code if metric else None,
            "indicatorName": metric.name if metric else None,
            "value": metric.value if metric else None,
            "unit": metric.unit if metric else None,
            "flag": metric.flag if metric else None,
            "refLower": metric.ref.lower if metric and metric.ref else None,
            "refUpper": metric.ref.upper if metric and metric.ref else None,
            "ruleCode": rule_code,
            "source": source,
            "supportingRules": supporting_rules,
            "ocrConfidence": metric.ocr_confidence if metric else None,
        }
        if extra:
            evidence.update(extra)
        return evidence

    @staticmethod
    def _deviation(metric: MetricFacts | None) -> str:
        if metric is None or metric.value is None or metric.ref is None:
            return "见指标记录"
        if metric.ref.upper is not None and metric.value > metric.ref.upper:
            return f"高于参考上限 {round(metric.value - metric.ref.upper, 4)} {metric.unit}"
        if metric.ref.lower is not None and metric.value < metric.ref.lower:
            return f"低于参考下限 {round(metric.ref.lower - metric.value, 4)} {metric.unit}"
        return "参考区间内"

    def get(self, assessment_id: str, owner_id: str) -> AssessmentDTO:
        assessment = self.risk.get_owned(assessment_id, owner_id)
        if assessment is None:
            raise DomainError("ASSESSMENT_NOT_FOUND", "评估不存在或无权访问。", 404)
        return self.to_dto(assessment)

    def latest(self, member_id: str, owner_id: str) -> AssessmentDTO:
        assessment = self.risk.latest_for_member(member_id, owner_id)
        if assessment is None:
            raise DomainError("ASSESSMENT_NOT_FOUND", "还没有风险评估。", 404)
        return self.to_dto(assessment)

    def list_for_report(
        self, report_id: str, owner_id: str, page: int, size: int
    ) -> Page[AssessmentDTO]:
        report = self.reports.get_owned(report_id, owner_id)
        if report is None:
            raise DomainError("REPORT_NOT_FOUND", "报告不存在或无权访问。", 404)
        page = max(0, page)
        size = min(max(size, 1), 100)
        rows, total = self.risk.list_for_report(report.id, page, size)
        return Page[AssessmentDTO](
            items=[self.to_dto(item) for item in rows],
            page=page,
            size=size,
            total=total,
            total_pages=(total + size - 1) // size,
        )

    def trace(self, assessment_id: str, owner_id: str) -> TraceDTO:
        assessment = self.risk.get_owned(assessment_id, owner_id)
        if assessment is None:
            raise DomainError("ASSESSMENT_NOT_FOUND", "评估不存在或无权访问。", 404)
        try:
            payload = json.loads(assessment.trace_enc or "{}")
        except ValueError:
            payload = {}
        return TraceDTO(
            assessment_id=assessment.id,
            rule_set_version=payload.get("ruleSetVersion", assessment.rule_version),
            engine_version=payload.get("engineVersion", ENGINE_VERSION),
            input_hash=payload.get("inputHash", assessment.input_hash or ""),
            latency_ms=payload.get("latencyMs", assessment.latency_ms or 0),
            confidence_components=payload.get("confidenceComponents", {}),
            matched=payload.get("matched", []),
            not_matched_top=payload.get("notMatchedTop", []),
            conflict_resolution=payload.get("conflictResolution", ""),
            data_quality=payload.get("dataQuality", {}),
            data_quality_findings=payload.get("dataQualityFindings", []),
            evaluated_rules=payload.get("evaluatedRules", 0),
        )

    @staticmethod
    def to_dto(assessment: RiskAssessment) -> AssessmentDTO:
        findings: list[FindingDTO] = []
        for finding in assessment.findings:
            try:
                evidence = json.loads(finding.evidence_enc or "{}")
            except ValueError:
                evidence = {}
            findings.append(
                FindingDTO(
                    id=finding.id,
                    indicator_code=evidence.get("indicatorCode"),
                    indicator_name=evidence.get("indicatorName"),
                    value=evidence.get("value"),
                    unit=evidence.get("unit"),
                    level=finding.level,
                    critical=bool(finding.critical),
                    rule_code=finding.rule_code,
                    explanation=finding.explanation_enc,
                    action=finding.action_enc,
                    source=evidence.get("source"),
                    reported_at=finding.created_at,
                )
            )
        findings.sort(
            key=lambda item: (
                -RANK.get(RiskLevel(item.level), 0),
                item.indicator_code or "",
                item.rule_code,
            )
        )
        return AssessmentDTO(
            id=assessment.id,
            member_id=assessment.member_id,
            report_id=assessment.report_id,
            rule_set_version=assessment.rule_version,
            overall_level=assessment.overall_level,
            critical=bool(assessment.critical),
            needs_review=bool(assessment.needs_review),
            confidence=assessment.confidence,
            data_completeness=assessment.data_completeness,
            summary=AssessmentSummaryDTO(
                total_findings=len(findings),
                see_doctor=sum(1 for item in findings if item.level == "SEE_DOCTOR"),
                revisit=sum(1 for item in findings if item.level == "REVISIT"),
                attention=sum(1 for item in findings if item.level == "ATTENTION"),
                unknown=sum(1 for item in findings if item.level == "UNKNOWN"),
            ),
            findings=findings,
            disclaimer=DISCLAIMER,
            created_at=assessment.created_at,
        )
