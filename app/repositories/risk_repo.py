from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.domain.models import FamilyMember, RiskAssessment, RiskFinding


class RiskRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_owned(self, assessment_id: str, owner_id: str) -> RiskAssessment | None:
        return self.db.scalar(
            select(RiskAssessment)
            .join(FamilyMember, FamilyMember.id == RiskAssessment.member_id)
            .where(
                RiskAssessment.id == assessment_id,
                FamilyMember.owner_id == owner_id,
                FamilyMember.status == "ACTIVE",
                FamilyMember.deleted_at.is_(None),
            )
            .options(selectinload(RiskAssessment.findings))
        )

    def latest_for_report(self, report_id: str) -> RiskAssessment | None:
        return self.db.scalar(
            select(RiskAssessment)
            .where(RiskAssessment.report_id == report_id)
            .order_by(RiskAssessment.created_at.desc())
            .limit(1)
            .options(selectinload(RiskAssessment.findings))
        )

    def by_hash(self, report_id: str, input_hash: str) -> RiskAssessment | None:
        return self.db.scalar(
            select(RiskAssessment)
            .where(
                RiskAssessment.report_id == report_id,
                RiskAssessment.input_hash == input_hash,
            )
            .order_by(RiskAssessment.created_at.desc())
            .limit(1)
            .options(selectinload(RiskAssessment.findings))
        )

    def latest_for_member(
        self, member_id: str, owner_id: str
    ) -> RiskAssessment | None:
        return self.db.scalar(
            select(RiskAssessment)
            .join(FamilyMember, FamilyMember.id == RiskAssessment.member_id)
            .where(
                RiskAssessment.member_id == member_id,
                FamilyMember.owner_id == owner_id,
                FamilyMember.status == "ACTIVE",
                FamilyMember.deleted_at.is_(None),
            )
            .order_by(RiskAssessment.created_at.desc())
            .limit(1)
            .options(selectinload(RiskAssessment.findings))
        )

    def list_for_report(
        self, report_id: str, page: int, size: int
    ) -> tuple[list[RiskAssessment], int]:
        conditions = [RiskAssessment.report_id == report_id]
        total = int(
            self.db.scalar(
                select(func.count(RiskAssessment.id)).where(*conditions)
            )
            or 0
        )
        rows = list(
            self.db.scalars(
                select(RiskAssessment)
                .where(*conditions)
                .order_by(RiskAssessment.created_at.desc())
                .offset(page * size)
                .limit(size)
                .options(selectinload(RiskAssessment.findings))
            )
        )
        return rows, total
