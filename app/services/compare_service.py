from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.errors import DomainError
from app.domain.models import FamilyMember, Report, ReportMetric
from app.domain.values import flag_for
from app.repositories.indicator_repo import IndicatorRepository
from app.repositories.member_repo import MemberRepository
from app.schemas.member import CompareResponseDTO, CompareRowDTO, CompareValueDTO


class CompareService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.members = MemberRepository(db)
        self.indicators = IndicatorRepository(db)

    def _latest_report(self, member_id: str) -> Report | None:
        return self.db.scalar(
            select(Report)
            .where(
                Report.member_id == member_id,
                Report.status == "CONFIRMED",
            )
            .order_by(Report.exam_date.desc(), Report.created_at.desc())
            .limit(1)
            .options(selectinload(Report.metrics).selectinload(ReportMetric.indicator))
        )

    def compare(
        self,
        owner_id: str,
        member_ids: list[str],
        codes: list[str],
    ) -> CompareResponseDTO:
        unique_ids = list(dict.fromkeys(member_ids))
        if not 2 <= len(unique_ids) <= 5:
            raise DomainError("VALIDATION_ERROR", "请选择 2–5 名成员。", 400)
        members: list[FamilyMember] = []
        for member_id in unique_ids:
            member = self.members.get_owned(member_id, owner_id)
            if member is None:
                raise DomainError("MEMBER_NOT_FOUND", "成员不存在或无权访问。", 404)
            members.append(member)
        reports = {member.id: self._latest_report(member.id) for member in members}

        requested = [code.upper() for code in codes if code.strip()]
        if not requested:
            abnormal = []
            for report in reports.values():
                if report is None:
                    continue
                for metric in report.metrics:
                    flag = metric.flag_override or flag_for(
                        float(metric.value_enc)
                        if _is_numeric(metric.value_enc)
                        else None,
                        None if _is_numeric(metric.value_enc) else metric.value_enc,
                        metric.ref_lower,
                        metric.ref_upper,
                    )
                    if flag in {"H", "L"}:
                        abnormal.append(metric.indicator.code)
            requested = list(dict.fromkeys(abnormal))[:5]
        if len(requested) > 5:
            raise DomainError("VALIDATION_ERROR", "最多对比 5 个指标。", 400)
        if not requested:
            return CompareResponseDTO(
                codes=[],
                members=[{"id": member.id, "name": member.name_enc} for member in members],
                rows=[],
            )
        indicators = {item.code: item for item in self.indicators.get_by_codes(requested)}
        bad = [code for code in requested if code not in indicators]
        if bad:
            raise DomainError(
                "VALIDATION_ERROR", f"指标不存在：{', '.join(bad)}", 400
            )

        rows = []
        for code in requested:
            indicator = indicators[code]
            values = []
            for member in members:
                report = reports.get(member.id)
                metric = None
                if report is not None:
                    metric = next(
                        (
                            item
                            for item in report.metrics
                            if item.indicator.code == code
                        ),
                        None,
                    )
                if metric is None:
                    values.append(
                        CompareValueDTO(
                            member_id=member.id,
                            value=None,
                            date=report.exam_date if report else None,
                            flag="UNKNOWN",
                            ref_lower=None,
                            ref_upper=None,
                            applicable=False,
                        )
                    )
                    continue
                numeric = _is_numeric(metric.value_enc)
                value = float(metric.value_enc) if numeric else None
                text = None if numeric else metric.value_enc
                flag = metric.flag_override or flag_for(
                    value, text, metric.ref_lower, metric.ref_upper
                )
                has_ref = metric.ref_lower is not None or metric.ref_upper is not None
                values.append(
                    CompareValueDTO(
                        member_id=member.id,
                        value=value,
                        date=report.exam_date,
                        flag=flag,
                        ref_lower=metric.ref_lower,
                        ref_upper=metric.ref_upper,
                        applicable=has_ref,
                    )
                )
            rows.append(
                CompareRowDTO(
                    indicator_code=code,
                    indicator_name=indicator.name,
                    unit=indicator.default_unit or "",
                    values=values,
                )
            )
        return CompareResponseDTO(
            codes=requested,
            members=[{"id": member.id, "name": member.name_enc} for member in members],
            rows=rows,
        )


def _is_numeric(value: str) -> bool:
    try:
        float(value)
        return True
    except (TypeError, ValueError):
        return False
