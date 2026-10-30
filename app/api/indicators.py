from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.security import require_user
from app.domain.models import AppUser
from app.schemas.indicator import IndicatorDTO, ReferenceRangeDTO
from app.services.indicator_service import IndicatorService

router = APIRouter(prefix="/indicators", tags=["indicators"])


@router.get("", response_model=dict)
def list_indicators(
    category: str | None = Query(default=None),
    q: str | None = Query(default=None, max_length=80),
    enabled: bool = Query(default=True),
    user: AppUser = Depends(require_user),
    db: Session = Depends(get_db),
):
    del user
    items = IndicatorService(db).list(category=category, q=q, enabled=enabled)
    return {"items": [item.model_dump(by_alias=True) for item in items]}


@router.get("/{indicator_id}/range", response_model=ReferenceRangeDTO)
def get_range(
    indicator_id: str,
    member_id: str = Query(alias="memberId"),
    exam_date: date = Query(alias="examDate"),
    user: AppUser = Depends(require_user),
    db: Session = Depends(get_db),
):
    return IndicatorService(db).range_for(
        indicator_id, member_id, user.id, exam_date.isoformat()
    )
