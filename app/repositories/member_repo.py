from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.domain.models import FamilyMember, Report, RiskAssessment


class MemberRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def list_owned(self, owner_id: str, page: int, size: int) -> list[FamilyMember]:
        stmt = (
            select(FamilyMember)
            .where(
                FamilyMember.owner_id == owner_id,
                FamilyMember.status == "ACTIVE",
                FamilyMember.deleted_at.is_(None),
            )
            .order_by(FamilyMember.created_at.asc())
            .offset(page * size)
            .limit(size)
        )
        return list(self.db.scalars(stmt))

    def count_owned(self, owner_id: str) -> int:
        stmt = select(func.count(FamilyMember.id)).where(
            FamilyMember.owner_id == owner_id,
            FamilyMember.status == "ACTIVE",
            FamilyMember.deleted_at.is_(None),
        )
        return int(self.db.scalar(stmt) or 0)

    def get_owned(self, member_id: str, owner_id: str) -> FamilyMember | None:
        stmt = select(FamilyMember).where(
            FamilyMember.id == member_id,
            FamilyMember.owner_id == owner_id,
            FamilyMember.status == "ACTIVE",
            FamilyMember.deleted_at.is_(None),
        )
        return self.db.scalar(stmt)

    def report_count(self, member_id: str) -> int:
        stmt = select(func.count(Report.id)).where(
            Report.member_id == member_id, Report.status != "VOID"
        )
        return int(self.db.scalar(stmt) or 0)

    def last_exam_date(self, member_id: str) -> str | None:
        stmt = (
            select(Report.exam_date)
            .where(Report.member_id == member_id, Report.status != "VOID")
            .order_by(Report.exam_date.desc())
            .limit(1)
        )
        return self.db.scalar(stmt)

    def latest_level(self, member_id: str) -> str | None:
        stmt = (
            select(RiskAssessment.overall_level)
            .where(RiskAssessment.member_id == member_id)
            .order_by(RiskAssessment.created_at.desc())
            .limit(1)
        )
        return self.db.scalar(stmt)
