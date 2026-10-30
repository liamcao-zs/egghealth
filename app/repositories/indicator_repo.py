from __future__ import annotations

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.domain.models import Indicator, ReferenceRange


class IndicatorRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def list(
        self,
        *,
        category: str | None = None,
        q: str | None = None,
        enabled: bool | None = None,
    ) -> list[Indicator]:
        stmt = select(Indicator)
        if category:
            stmt = stmt.where(Indicator.category == category)
        if enabled is not None:
            stmt = stmt.where(Indicator.enabled.is_(enabled))
        if q:
            pattern = f"%{q.strip()}%"
            stmt = stmt.where(
                or_(
                    Indicator.name.like(pattern),
                    Indicator.code.like(pattern.upper()),
                    Indicator.aliases_json.like(pattern),
                )
            )
        stmt = stmt.order_by(Indicator.sort_order.asc(), Indicator.name.asc())
        return list(self.db.scalars(stmt))

    def get(self, indicator_id: str) -> Indicator | None:
        return self.db.get(Indicator, indicator_id)

    def get_by_code(self, code: str) -> Indicator | None:
        return self.db.scalar(select(Indicator).where(Indicator.code == code.upper()))

    def get_by_codes(self, codes: list[str]) -> list[Indicator]:
        if not codes:
            return []
        return list(
            self.db.scalars(
                select(Indicator).where(Indicator.code.in_([code.upper() for code in codes]))
            )
        )

    def ranges(self, indicator_id: str) -> list[ReferenceRange]:
        return list(
            self.db.scalars(
                select(ReferenceRange)
                .where(ReferenceRange.indicator_id == indicator_id)
                .order_by(ReferenceRange.sex, ReferenceRange.age_min)
            )
        )
