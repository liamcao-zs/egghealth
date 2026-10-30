from __future__ import annotations

import json

from sqlalchemy.orm import Session

from app.core.errors import DomainError
from app.domain.values import age_at, resolve_reference
from app.repositories.indicator_repo import IndicatorRepository
from app.repositories.member_repo import MemberRepository
from app.schemas.indicator import IndicatorDTO, ReferenceRangeDTO


def indicator_dto(indicator) -> IndicatorDTO:
    try:
        aliases = json.loads(indicator.aliases_json) if indicator.aliases_json else []
    except ValueError:
        aliases = []
    return IndicatorDTO(
        id=indicator.id,
        code=indicator.code,
        name=indicator.name,
        aliases=aliases,
        category=indicator.category,
        default_unit=indicator.default_unit or "",
        value_type=indicator.value_type,
        precision=indicator.precision,
        enabled=bool(indicator.enabled),
        sort_order=indicator.sort_order,
        description=indicator.description,
    )


class IndicatorService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = IndicatorRepository(db)
        self.members = MemberRepository(db)

    def list(
        self,
        *,
        category: str | None = None,
        q: str | None = None,
        enabled: bool | None = True,
    ) -> list[IndicatorDTO]:
        return [indicator_dto(item) for item in self.repo.list(category=category, q=q, enabled=enabled)]

    def get(self, indicator_id: str):
        indicator = self.repo.get(indicator_id)
        if indicator is None:
            raise DomainError("INDICATOR_NOT_FOUND", "指标不存在。", 404)
        return indicator

    def range_for(
        self, indicator_id: str, member_id: str, owner_id: str, exam_date: str
    ) -> ReferenceRangeDTO:
        indicator = self.get(indicator_id)
        member = self.members.get_owned(member_id, owner_id)
        if member is None:
            raise DomainError("MEMBER_NOT_FOUND", "成员不存在或无权访问。", 404)
        age = age_at(member.birth_year, exam_date)
        interval = resolve_reference(
            self.repo.ranges(indicator.id),
            sex=member.sex,
            age=age,
            pregnancy=member.pregnancy_status,
            exam_date=exam_date,
        )
        if interval is None:
            return ReferenceRangeDTO(
                indicator_id=indicator.id,
                present=False,
                message="参考区间待维护",
            )
        return ReferenceRangeDTO(
            indicator_id=indicator.id,
            lower=interval.lower,
            upper=interval.upper,
            lower_inclusive=interval.lower_inclusive,
            upper_inclusive=interval.upper_inclusive,
            unit=interval.unit or indicator.default_unit or "",
            source=interval.source,
            specificity=interval.specificity,
            present=True,
        )
