from __future__ import annotations

from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, Query, Request, Response
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.security import client_ip, require_user
from app.domain.models import AppUser
from app.schemas.common import Page
from app.schemas.report import (
    MetricReplace,
    ReportConfirmResult,
    ReportCreate,
    ReportDetail,
    ReportSummary,
    ReportUpdate,
)
from app.services.report_service import ReportService

router = APIRouter(tags=["reports"])


@router.get("/members/{member_id}/reports", response_model=Page[ReportSummary])
def list_reports(
    member_id: str,
    date_from: date | None = Query(default=None, alias="from"),
    date_to: date | None = Query(default=None, alias="to"),
    status: Literal["DRAFT", "CONFIRMED"] | None = Query(default=None),
    source: Literal["MANUAL", "OCR"] | None = Query(default=None),
    report_type: str | None = Query(default=None, alias="reportType"),
    page: int = Query(default=0, ge=0),
    size: int = Query(default=20, ge=1, le=100),
    user: AppUser = Depends(require_user),
    db: Session = Depends(get_db),
):
    return ReportService(db).list(
        member_id,
        user.id,
        date_from=date_from.isoformat() if date_from else None,
        date_to=date_to.isoformat() if date_to else None,
        status=status,
        source=source,
        report_type=report_type,
        page=page,
        size=size,
    )


@router.post("/members/{member_id}/reports", response_model=ReportDetail, status_code=201)
def create_report(
    member_id: str,
    payload: ReportCreate,
    request: Request,
    user: AppUser = Depends(require_user),
    db: Session = Depends(get_db),
):
    return ReportService(db).create(
        member_id, user.id, payload, client_ip(request), source="MANUAL", strict_unit=True
    )


@router.get("/reports/{report_id}", response_model=ReportDetail)
def get_report(
    report_id: str,
    request: Request,
    user: AppUser = Depends(require_user),
    db: Session = Depends(get_db),
):
    return ReportService(db).get(report_id, user.id, client_ip(request))


@router.patch("/reports/{report_id}", response_model=ReportDetail)
def update_report(
    report_id: str,
    payload: ReportUpdate,
    request: Request,
    user: AppUser = Depends(require_user),
    db: Session = Depends(get_db),
):
    return ReportService(db).update(report_id, user.id, payload, client_ip(request))


@router.put("/reports/{report_id}/metrics", response_model=ReportDetail)
def replace_metrics(
    report_id: str,
    payload: MetricReplace,
    request: Request,
    user: AppUser = Depends(require_user),
    db: Session = Depends(get_db),
):
    return ReportService(db).replace_metrics(
        report_id, user.id, payload.metrics, client_ip(request)
    )


@router.post("/reports/{report_id}/confirm", response_model=ReportConfirmResult)
def confirm_report(
    report_id: str,
    request: Request,
    user: AppUser = Depends(require_user),
    db: Session = Depends(get_db),
):
    return ReportService(db).confirm(report_id, user.id, client_ip(request))


@router.post("/reports/{report_id}/revisions", response_model=ReportDetail, status_code=201)
def create_revision(
    report_id: str,
    request: Request,
    user: AppUser = Depends(require_user),
    db: Session = Depends(get_db),
):
    return ReportService(db).create_revision(report_id, user.id, client_ip(request))


@router.delete("/reports/{report_id}", status_code=204)
def delete_report(
    report_id: str,
    request: Request,
    confirm: bool = Query(default=False),
    user: AppUser = Depends(require_user),
    db: Session = Depends(get_db),
):
    ReportService(db).delete(report_id, user.id, confirm=confirm, ip=client_ip(request))
    return Response(status_code=204)


@router.get("/reports/{report_id}/file")
def report_file(
    report_id: str,
    request: Request,
    user: AppUser = Depends(require_user),
    db: Session = Depends(get_db),
):
    content, mime = ReportService(db).file_bytes(
        report_id, user.id, client_ip(request)
    )
    return Response(
        content=content,
        media_type=mime,
        headers={"Content-Disposition": 'inline; filename="report-file"'},
    )
