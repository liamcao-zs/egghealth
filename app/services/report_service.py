from __future__ import annotations

import json
import logging

from sqlalchemy.orm import Session

from app.core.audit import audit
from app.core.errors import DomainError
from app.core.files import delete_encrypted, read_encrypted
from app.core.time import utc_now_iso
from app.domain.models import FamilyMember, Report, ReportMetric
from app.domain.values import (
    UnitUnsupported,
    age_at,
    flag_for,
    range_text,
    resolve_reference,
    to_canonical,
)
from app.repositories.indicator_repo import IndicatorRepository
from app.repositories.member_repo import MemberRepository
from app.repositories.report_repo import ReportRepository
from app.schemas.common import Page
from app.schemas.report import (
    MetricInput,
    ReportConfirmResult,
    ReportCreate,
    ReportDetail,
    ReportMetricDTO,
    ReportSummary,
    ReportUpdate,
)

logger = logging.getLogger(__name__)


class ReportService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.reports = ReportRepository(db)
        self.members = MemberRepository(db)
        self.indicators = IndicatorRepository(db)

    def _owned_member(self, member_id: str, owner_id: str) -> FamilyMember:
        member = self.members.get_owned(member_id, owner_id)
        if member is None:
            raise DomainError("MEMBER_NOT_FOUND", "成员不存在或无权访问。", 404)
        return member

    def _owned_report(self, report_id: str, owner_id: str) -> Report:
        report = self.reports.get_owned(report_id, owner_id)
        if report is None:
            raise DomainError("REPORT_NOT_FOUND", "报告不存在或无权访问。", 404)
        return report

    @staticmethod
    def _metric_dto(metric: ReportMetric) -> ReportMetricDTO:
        indicator = metric.indicator
        raw = metric.value_enc
        try:
            number = float(raw)
            value_text = None
            display = f"{number:.{indicator.precision}f}".rstrip("0").rstrip(".")
        except (TypeError, ValueError):
            number = None
            value_text = raw
            display = raw or "—"
        flag = metric.flag_override or flag_for(
            number,
            value_text,
            metric.ref_lower,
            metric.ref_upper,
        )
        try:
            bbox = json.loads(metric.bbox_json) if metric.bbox_json else None
        except ValueError:
            bbox = None
        return ReportMetricDTO(
            id=metric.id,
            indicator_id=indicator.id,
            indicator_code=indicator.code,
            indicator_name=indicator.name,
            category=indicator.category,
            value=number,
            value_text=value_text,
            display_value=display,
            unit=metric.unit or "",
            ref_lower=metric.ref_lower,
            ref_upper=metric.ref_upper,
            ref_text=metric.ref_text,
            flag=flag,
            flag_overridden=bool(metric.flag_override),
            source_page=metric.source_page,
            bbox=bbox,
            evidence=metric.evidence_enc,
            ocr_confidence=metric.ocr_confidence,
            corrected=bool(metric.corrected),
        )

    def _summary(self, report: Report, metrics: list[ReportMetric] | None = None) -> ReportSummary:
        items = metrics if metrics is not None else list(report.metrics)
        abnormal = 0
        for metric in items:
            dto = self._metric_dto(metric)
            if dto.flag in {"H", "L"}:
                abnormal += 1
        assessment = self.reports.latest_assessment(report.id)
        return ReportSummary(
            id=report.id,
            member_id=report.member_id,
            exam_date=report.exam_date,
            institution=report.institution_enc,
            source=report.source,
            status=report.status,
            metric_count=len(items),
            abnormal_count=abnormal,
            overall_level=assessment.overall_level if assessment else None,
            created_at=report.created_at,
        )

    def _detail(self, report: Report) -> ReportDetail:
        metrics = [self._metric_dto(metric) for metric in report.metrics]
        summary = self._summary(report)
        assessment = self.reports.latest_assessment(report.id)
        needs_review = any(
            (metric.ocr_confidence is not None and metric.ocr_confidence < 0.75)
            or (
                metric.indicator.value_type == "NUMERIC"
                and metric.ref_lower is None
                and metric.ref_upper is None
            )
            for metric in report.metrics
        )
        return ReportDetail(
            **summary.model_dump(),
            report_type=report.report_type,
            note=report.note_enc,
            file_mime=report.file_mime,
            confirmed_at=report.confirmed_at,
            metrics=metrics,
            assessment_id=assessment.id if assessment else None,
            needs_review=needs_review,
        )

    def _apply_metrics(
        self,
        report: Report,
        member: FamilyMember,
        inputs: list[MetricInput],
        *,
        strict_unit: bool,
    ) -> None:
        codes = [item.indicator_code.upper() for item in inputs]
        indicator_by_code = {item.code: item for item in self.indicators.get_by_codes(codes)}
        missing = [code for code in codes if code not in indicator_by_code]
        if missing:
            raise DomainError(
                "METRIC_INVALID",
                "存在无法匹配的指标编码。",
                422,
                [{"field": "metrics", "message": f"未知指标：{', '.join(sorted(set(missing)))}"}],
            )

        for line_no, item in enumerate(inputs, start=1):
            indicator = indicator_by_code[item.indicator_code.upper()]
            if not indicator.enabled:
                raise DomainError(
                    "METRIC_INVALID",
                    "该指标已停用，不能在新报告中录入。",
                    422,
                    [{"field": "metrics", "message": f"{indicator.name} 已停用"}],
                )
            is_text = indicator.value_type == "TEXT"
            number: float | None = None
            value_text: str | None = None
            unit = indicator.default_unit or ""
            if is_text:
                value_text = (item.value_text or "").strip()
                if not value_text:
                    raise DomainError(
                        "METRIC_INVALID",
                        "文本指标需要填写结果。",
                        422,
                        [{"field": "metrics", "message": f"{indicator.name} 缺少结果"}],
                    )
                raw_value = value_text
            else:
                if item.value is None:
                    raise DomainError(
                        "METRIC_INVALID",
                        "数值指标需要填写结果。",
                        422,
                        [{"field": "metrics", "message": f"{indicator.name} 缺少数值"}],
                    )
                try:
                    number, unit, unit_uncertain = to_canonical(
                        indicator.code, item.value, item.unit, indicator.default_unit
                    )
                except UnitUnsupported as exc:
                    raise DomainError(
                        "UNIT_UNSUPPORTED", "单位无法换算。", 422
                    ) from exc
                if unit_uncertain and strict_unit:
                    raise DomainError(
                        "UNIT_UNSUPPORTED",
                        "单位无法换算，请使用报告上的规范单位或先补录。",
                        422,
                        [{"field": "metrics", "message": f"{indicator.name} 单位不支持"}],
                    )
                raw_value = str(number)

            interval = resolve_reference(
                self.indicators.ranges(indicator.id),
                sex=member.sex,
                age=age_at(member.birth_year, report.exam_date),
                pregnancy=member.pregnancy_status,
                exam_date=report.exam_date,
            )
            if item.ref_lower is not None or item.ref_upper is not None:
                ref_lower = item.ref_lower
                ref_upper = item.ref_upper
                ref_text = item.ref_text or range_text(ref_lower, ref_upper)
            elif interval:
                ref_lower = interval.lower
                ref_upper = interval.upper
                ref_text = item.ref_text or range_text(
                    interval.lower, interval.upper, interval.lower_inclusive, interval.upper_inclusive
                )
            else:
                ref_lower = ref_upper = None
                ref_text = item.ref_text

            report.metrics.append(
                ReportMetric(
                    indicator_id=indicator.id,
                    line_no=line_no,
                    raw_name_enc=item.raw_name or indicator.name,
                    value_enc=raw_value,
                    unit=unit,
                    ref_lower=ref_lower,
                    ref_upper=ref_upper,
                    ref_text=ref_text,
                    flag_override=item.flag,
                    source_page=item.source_page,
                    bbox_json=json.dumps(item.bbox) if item.bbox else None,
                    evidence_enc=item.evidence,
                    ocr_confidence=item.ocr_confidence if item.ocr_confidence is not None else 1.0,
                    corrected=item.corrected,
                    created_at=utc_now_iso(),
                )
            )

    def create(
        self,
        member_id: str,
        owner_id: str,
        payload: ReportCreate,
        ip: str = "unknown",
        *,
        source: str = "MANUAL",
        strict_unit: bool = True,
        ocr_job_id: str | None = None,
        file_path: str | None = None,
        file_mime: str | None = None,
        file_size: int | None = None,
    ) -> ReportDetail:
        member = self._owned_member(member_id, owner_id)
        report = Report(
            member_id=member.id,
            exam_date=payload.exam_date.isoformat(),
            institution_enc=payload.institution,
            report_type=payload.report_type or "GENERAL",
            source=source,
            status="DRAFT",
            note_enc=payload.note,
            ocr_job_id=ocr_job_id,
            file_path=file_path,
            file_mime=file_mime,
            file_size=file_size,
            created_at=utc_now_iso(),
            updated_at=utc_now_iso(),
        )
        self.db.add(report)
        self.db.flush()
        self._apply_metrics(report, member, payload.metrics, strict_unit=strict_unit)
        audit(
            self.db,
            action="REPORT_CREATE",
            resource_type="REPORT",
            actor_id=owner_id,
            resource_id=report.id,
            member_id=member.id,
            ip=ip,
            detail={"source": source, "metricCount": len(payload.metrics)},
        )
        self.db.commit()
        report = self._owned_report(report.id, owner_id)
        return self._detail(report)

    def list(
        self,
        member_id: str,
        owner_id: str,
        *,
        date_from: str | None,
        date_to: str | None,
        status: str | None,
        source: str | None,
        report_type: str | None,
        page: int,
        size: int,
    ) -> Page[ReportSummary]:
        member = self._owned_member(member_id, owner_id)
        page = max(0, page)
        size = min(max(size, 1), 100)
        rows, total = self.reports.list_for_member(
            member.id,
            date_from=date_from,
            date_to=date_to,
            status=status,
            source=source,
            report_type=report_type,
            page=page,
            size=size,
        )
        return Page[ReportSummary](
            items=[self._summary(report) for report in rows],
            page=page,
            size=size,
            total=total,
            total_pages=(total + size - 1) // size,
        )

    def get(self, report_id: str, owner_id: str, ip: str = "unknown") -> ReportDetail:
        report = self._owned_report(report_id, owner_id)
        audit(
            self.db,
            action="REPORT_VIEW",
            resource_type="REPORT",
            actor_id=owner_id,
            resource_id=report.id,
            member_id=report.member_id,
            ip=ip,
        )
        self.db.commit()
        return self._detail(report)

    def update(
        self, report_id: str, owner_id: str, payload: ReportUpdate, ip: str = "unknown"
    ) -> ReportDetail:
        report = self._owned_report(report_id, owner_id)
        if report.status != "DRAFT":
            raise DomainError("REPORT_NOT_DRAFT", "已确认报告不可编辑。", 409)
        values = payload.model_dump(exclude_unset=True)
        if "exam_date" in values and values["exam_date"] is not None:
            report.exam_date = values["exam_date"].isoformat()
        if "institution" in values:
            report.institution_enc = values["institution"] or None
        if "report_type" in values:
            report.report_type = values["report_type"] or None
        if "note" in values:
            report.note_enc = values["note"] or None
        report.updated_at = utc_now_iso()
        audit(
            self.db,
            action="REPORT_UPDATE",
            resource_type="REPORT",
            actor_id=owner_id,
            resource_id=report.id,
            member_id=report.member_id,
            ip=ip,
        )
        self.db.commit()
        return self._detail(report)

    def replace_metrics(
        self,
        report_id: str,
        owner_id: str,
        inputs: list[MetricInput],
        ip: str = "unknown",
    ) -> ReportDetail:
        report = self._owned_report(report_id, owner_id)
        if report.status != "DRAFT":
            raise DomainError("REPORT_NOT_DRAFT", "已确认报告不可编辑。", 409)
        member = self._owned_member(report.member_id, owner_id)
        for metric in list(report.metrics):
            self.db.delete(metric)
        self.db.flush()
        report.metrics = []
        self._apply_metrics(report, member, inputs, strict_unit=True)
        report.updated_at = utc_now_iso()
        audit(
            self.db,
            action="REPORT_UPDATE",
            resource_type="REPORT",
            actor_id=owner_id,
            resource_id=report.id,
            member_id=report.member_id,
            ip=ip,
        )
        self.db.commit()
        report = self._owned_report(report.id, owner_id)
        return self._detail(report)

    def confirm(self, report_id: str, owner_id: str, ip: str = "unknown") -> ReportConfirmResult:
        report = self._owned_report(report_id, owner_id)
        if report.status == "CONFIRMED":
            assessment = self.reports.latest_assessment(report.id)
            return ReportConfirmResult(
                report_id=report.id,
                status=report.status,
                assessment_id=assessment.id if assessment else None,
                overall_level=assessment.overall_level if assessment else None,
                critical=bool(assessment.critical) if assessment else False,
                needs_review=bool(assessment.needs_review) if assessment else False,
            )
        if report.status != "DRAFT":
            raise DomainError("REPORT_NOT_DRAFT", "当前状态不能确认归档。", 409)
        report.status = "CONFIRMED"
        report.confirmed_at = utc_now_iso()
        report.updated_at = utc_now_iso()
        audit(
            self.db,
            action="REPORT_CONFIRM",
            resource_type="REPORT",
            actor_id=owner_id,
            resource_id=report.id,
            member_id=report.member_id,
            ip=ip,
        )
        self.db.commit()
        # Phase 4 wires risk assessment here; the report remains confirmed if it fails.
        assessment = None
        try:
            from app.services.risk_service import RiskService

            assessment = RiskService(self.db).assess(report, force=False)
        except ImportError:
            assessment = None
        except Exception:
            # The report is already confirmed; a failed assessment must not roll it back.
            logger.exception("assessment after confirm failed report=%s", report.id)
            self.db.rollback()
        return ReportConfirmResult(
            report_id=report.id,
            status=report.status,
            assessment_id=assessment.id if assessment else None,
            overall_level=assessment.overall_level if assessment else None,
            critical=bool(assessment.critical) if assessment else False,
            needs_review=bool(assessment.needs_review) if assessment else False,
        )

    def create_revision(
        self, report_id: str, owner_id: str, ip: str = "unknown"
    ) -> ReportDetail:
        report = self._owned_report(report_id, owner_id)
        if report.status != "CONFIRMED":
            raise DomainError(
                "REPORT_NOT_DRAFT", "仅已确认报告可以创建修订版。", 409
            )
        revision = Report(
            member_id=report.member_id,
            exam_date=report.exam_date,
            institution_enc=report.institution_enc,
            report_type=report.report_type,
            source=report.source,
            status="DRAFT",
            note_enc=report.note_enc,
            supersedes_report_id=report.id,
            created_at=utc_now_iso(),
            updated_at=utc_now_iso(),
        )
        self.db.add(revision)
        self.db.flush()
        for metric in report.metrics:
            self.db.add(
                ReportMetric(
                    report_id=revision.id,
                    indicator_id=metric.indicator_id,
                    line_no=metric.line_no,
                    raw_name_enc=metric.raw_name_enc,
                    value_enc=metric.value_enc,
                    unit=metric.unit,
                    ref_lower=metric.ref_lower,
                    ref_upper=metric.ref_upper,
                    ref_text=metric.ref_text,
                    flag_override=metric.flag_override,
                    source_page=metric.source_page,
                    bbox_json=metric.bbox_json,
                    evidence_enc=metric.evidence_enc,
                    ocr_confidence=metric.ocr_confidence,
                    corrected=metric.corrected,
                    created_at=utc_now_iso(),
                )
            )
        audit(
            self.db,
            action="REPORT_REVISE",
            resource_type="REPORT",
            actor_id=owner_id,
            resource_id=revision.id,
            member_id=report.member_id,
            ip=ip,
            detail={"supersedesReportId": report.id},
        )
        self.db.commit()
        revision = self._owned_report(revision.id, owner_id)
        return self._detail(revision)

    def delete(
        self, report_id: str, owner_id: str, *, confirm: bool, ip: str = "unknown"
    ) -> None:
        report = self._owned_report(report_id, owner_id)
        if report.status == "CONFIRMED" and not confirm:
            raise DomainError(
                "CONFIRM_REQUIRED", "已确认报告需要二次确认后才能删除。", 409
            )
        delete_encrypted(report.file_path)
        audit(
            self.db,
            action="REPORT_DELETE",
            resource_type="REPORT",
            actor_id=owner_id,
            resource_id=report.id,
            member_id=report.member_id,
            ip=ip,
        )
        self.db.delete(report)
        self.db.commit()

    def file_bytes(self, report_id: str, owner_id: str, ip: str = "unknown") -> tuple[bytes, str]:
        report = self._owned_report(report_id, owner_id)
        if not report.file_path:
            raise DomainError("FILE_NOT_FOUND", "该报告没有原文件。", 404)
        audit(
            self.db,
            action="FILE_VIEW",
            resource_type="REPORT",
            actor_id=owner_id,
            resource_id=report.id,
            member_id=report.member_id,
            ip=ip,
        )
        self.db.commit()
        return read_encrypted(report.file_path), report.file_mime or "application/octet-stream"
