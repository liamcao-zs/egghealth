from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.domain.models import FamilyMember, Report, ReportMetric, RiskAssessment


class ReportRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_owned(self, report_id: str, owner_id: str) -> Report | None:
        stmt = (
            select(Report)
            .join(FamilyMember, FamilyMember.id == Report.member_id)
            .where(
                Report.id == report_id,
                FamilyMember.owner_id == owner_id,
                FamilyMember.status == "ACTIVE",
                FamilyMember.deleted_at.is_(None),
                Report.status != "VOID",
            )
            .options(selectinload(Report.metrics).selectinload(ReportMetric.indicator))
        )
        return self.db.scalar(stmt)

    def get(self, report_id: str) -> Report | None:
        return self.db.get(Report, report_id)

    def list_for_member(
        self,
        member_id: str,
        *,
        date_from: str | None,
        date_to: str | None,
        status: str | None,
        source: str | None,
        report_type: str | None,
        page: int,
        size: int,
    ) -> tuple[list[Report], int]:
        conditions = [Report.member_id == member_id, Report.status != "VOID"]
        if date_from:
            conditions.append(Report.exam_date >= date_from)
        if date_to:
            conditions.append(Report.exam_date <= date_to)
        if status:
            conditions.append(Report.status == status)
        if source:
            conditions.append(Report.source == source)
        if report_type:
            conditions.append(Report.report_type == report_type)
        base = select(Report).where(*conditions)
        total = int(self.db.scalar(select(func.count()).select_from(base.subquery())) or 0)
        rows = list(
            self.db.scalars(
                base.order_by(Report.exam_date.desc(), Report.created_at.desc())
                .options(selectinload(Report.metrics).selectinload(ReportMetric.indicator))
                .offset(page * size)
                .limit(size)
            )
        )
        return rows, total

    def metric_count(self, report_id: str) -> int:
        return int(
            self.db.scalar(
                select(func.count(ReportMetric.id)).where(ReportMetric.report_id == report_id)
            )
            or 0
        )

    def latest_assessment(self, report_id: str) -> RiskAssessment | None:
        return self.db.scalar(
            select(RiskAssessment)
            .where(RiskAssessment.report_id == report_id)
            .order_by(RiskAssessment.created_at.desc())
            .limit(1)
        )

    def latest_level(self, report_id: str) -> str | None:
        assessment = self.latest_assessment(report_id)
        return assessment.overall_level if assessment else None
