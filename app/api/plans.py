from __future__ import annotations

from fastapi import APIRouter, Depends, Query, Request, Response
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.security import client_ip, require_user
from app.domain.models import AppUser
from app.schemas.plan import PlanDayDTO, PlanDTO, PlanGenerateRequest, PlanItemUpdate
from app.services.plan_service import PlanService

router = APIRouter(tags=["plans"])


@router.post("/members/{member_id}/plans", response_model=PlanDTO, status_code=201)
def generate_plan(
    member_id: str,
    payload: PlanGenerateRequest,
    request: Request,
    response: Response,
    user: AppUser = Depends(require_user),
    db: Session = Depends(get_db),
):
    plan, created = PlanService(db).generate(
        member_id,
        user.id,
        payload.assessment_id,
        payload.week_start,
        payload.force,
        client_ip(request),
    )
    if not created:
        response.status_code = 200
    return plan


@router.get("/members/{member_id}/plans", response_model=PlanDTO)
def get_plan(
    member_id: str,
    week_start: str | None = Query(default=None, alias="weekStart"),
    user: AppUser = Depends(require_user),
    db: Session = Depends(get_db),
):
    return PlanService(db).get(member_id, user.id, week_start)


@router.patch("/plan-items/{item_id}", response_model=PlanDayDTO)
def update_plan_item(
    item_id: str,
    payload: PlanItemUpdate,
    request: Request,
    user: AppUser = Depends(require_user),
    db: Session = Depends(get_db),
):
    return PlanService(db).update_item(
        item_id, user.id, payload.done, client_ip(request)
    )
