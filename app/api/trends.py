from __future__ import annotations

from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.security import require_user
from app.domain.models import AppUser
from app.schemas.trend import TrendResponseDTO
from app.services.trend_service import TrendService

router = APIRouter(tags=["trends"])


@router.get("/members/{member_id}/trends", response_model=TrendResponseDTO)
def get_trends(
    member_id: str,
    codes: str = Query(..., description="逗号分隔，1–5 个指标编码"),
    range: Literal["1Y", "3Y", "ALL"] = Query(default="ALL"),
    date_from: date | None = Query(default=None, alias="from"),
    date_to: date | None = Query(default=None, alias="to"),
    user: AppUser = Depends(require_user),
    db: Session = Depends(get_db),
):
    return TrendService(db).get(
        member_id,
        user.id,
        codes=[code.strip() for code in codes.split(",") if code.strip()],
        range_key=range,
        date_from=date_from.isoformat() if date_from else None,
        date_to=date_to.isoformat() if date_to else None,
    )
