from __future__ import annotations

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.security import require_admin
from app.domain.models import AppUser
from app.schemas.admin import (
    AdminAdviceCreate,
    AdminAdviceDTO,
    AdminAdviceUpdate,
    AdminIndicatorCreate,
    AdminIndicatorUpdate,
    AdminRangeCreate,
    AdminRangeDTO,
    AdminRangeUpdate,
    AdminRuleDTO,
    AdminRuleStatsDTO,
    AdminStatsDTO,
    AuditDTO,
)
from app.schemas.common import Page
from app.services.admin_service import AdminService

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/indicators")
def admin_indicators(
    q: str | None = Query(default=None),
    category: str | None = Query(default=None),
    enabled: bool | None = Query(default=None),
    admin: AppUser = Depends(require_admin),
    db: Session = Depends(get_db),
):
    del admin
    items = AdminService(db).list_indicators(q, category, enabled)
    return {"items": [item.model_dump(by_alias=True) for item in items]}


@router.post("/indicators", status_code=201)
def admin_create_indicator(
    payload: AdminIndicatorCreate,
    admin: AppUser = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return AdminService(db).create_indicator(admin, payload).model_dump(by_alias=True)


@router.patch("/indicators/{indicator_id}")
def admin_update_indicator(
    indicator_id: str,
    payload: AdminIndicatorUpdate,
    admin: AppUser = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return AdminService(db).update_indicator(admin, indicator_id, payload).model_dump(
        by_alias=True
    )


@router.delete("/indicators/{indicator_id}")
def admin_disable_indicator(
    indicator_id: str,
    admin: AppUser = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return AdminService(db).disable_indicator(admin, indicator_id).model_dump(
        by_alias=True
    )


@router.get("/indicators/{indicator_id}/ranges")
def admin_ranges(
    indicator_id: str,
    admin: AppUser = Depends(require_admin),
    db: Session = Depends(get_db),
):
    del admin
    items = AdminService(db).list_ranges(indicator_id)
    return {"items": [item.model_dump(by_alias=True) for item in items]}


@router.post("/indicators/{indicator_id}/ranges", status_code=201)
def admin_create_range(
    indicator_id: str,
    payload: AdminRangeCreate,
    admin: AppUser = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return AdminService(db).create_range(admin, indicator_id, payload).model_dump(
        by_alias=True
    )


@router.patch("/ranges/{range_id}")
def admin_update_range(
    range_id: str,
    payload: AdminRangeUpdate,
    admin: AppUser = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return AdminService(db).update_range(admin, range_id, payload).model_dump(
        by_alias=True
    )


@router.delete("/ranges/{range_id}", status_code=204)
def admin_delete_range(
    range_id: str,
    admin: AppUser = Depends(require_admin),
    db: Session = Depends(get_db),
):
    AdminService(db).delete_range(admin, range_id)
    return Response(status_code=204)


@router.get("/advice")
def admin_advice(
    indicator_id: str | None = Query(default=None, alias="indicatorId"),
    level: str | None = Query(default=None),
    enabled: bool | None = Query(default=None),
    admin: AppUser = Depends(require_admin),
    db: Session = Depends(get_db),
):
    del admin
    items = AdminService(db).list_advice(indicator_id, level, enabled)
    return {"items": [item.model_dump(by_alias=True) for item in items]}


@router.post("/advice", status_code=201)
def admin_create_advice(
    payload: AdminAdviceCreate,
    admin: AppUser = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return AdminService(db).create_advice(admin, payload).model_dump(by_alias=True)


@router.patch("/advice/{advice_id}")
def admin_update_advice(
    advice_id: str,
    payload: AdminAdviceUpdate,
    admin: AppUser = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return AdminService(db).update_advice(admin, advice_id, payload).model_dump(
        by_alias=True
    )


@router.delete("/advice/{advice_id}", status_code=204)
def admin_delete_advice(
    advice_id: str,
    admin: AppUser = Depends(require_admin),
    db: Session = Depends(get_db),
):
    AdminService(db).delete_advice(admin, advice_id)
    return Response(status_code=204)


@router.get("/rules")
def admin_rules(
    version: str | None = Query(default=None),
    admin: AppUser = Depends(require_admin),
    db: Session = Depends(get_db),
):
    del admin
    resolved, items = AdminService(db).list_rules(version)
    return {
        "version": resolved,
        "items": [item.model_dump(by_alias=True) for item in items],
    }


@router.get("/rules/{code}")
def admin_rule(
    code: str,
    version: str | None = Query(default=None),
    admin: AppUser = Depends(require_admin),
    db: Session = Depends(get_db),
):
    del admin
    return AdminService(db).get_rule(code, version).model_dump(by_alias=True)


@router.get("/rules/{code}/stats", response_model=AdminRuleStatsDTO)
def admin_rule_stats(
    code: str,
    admin: AppUser = Depends(require_admin),
    db: Session = Depends(get_db),
):
    del admin
    return AdminService(db).rule_stats(code)


@router.get("/audit-logs", response_model=Page[AuditDTO])
def admin_audit_logs(
    date_from: str | None = Query(default=None, alias="from"),
    date_to: str | None = Query(default=None, alias="to"),
    actor_id: str | None = Query(default=None, alias="actorId"),
    action: str | None = Query(default=None),
    page: int = Query(default=0, ge=0),
    size: int = Query(default=20, ge=1, le=100),
    admin: AppUser = Depends(require_admin),
    db: Session = Depends(get_db),
):
    del admin
    return AdminService(db).audit_logs(
        date_from=date_from,
        date_to=date_to,
        actor_id=actor_id,
        action=action,
        page=page,
        size=size,
    )


@router.get("/stats", response_model=AdminStatsDTO)
def admin_stats(
    admin: AppUser = Depends(require_admin),
    db: Session = Depends(get_db),
):
    del admin
    return AdminService(db).stats()
