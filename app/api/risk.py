from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.security import require_user
from app.domain.models import AppUser
from app.schemas.common import Page
from app.schemas.risk import AssessmentDTO, TraceDTO
from app.services.risk_service import RiskService

router = APIRouter(tags=["risk"])


@router.post("/reports/{report_id}/assess", response_model=AssessmentDTO)
def assess_report(
    report_id: str,
    force: bool = Query(default=False),
    user: AppUser = Depends(require_user),
    db: Session = Depends(get_db),
):
    service = RiskService(db)
    assessment = service.assess_report(report_id, user.id, force)
    return service.to_dto(assessment)


@router.get("/reports/{report_id}/assessments", response_model=Page[AssessmentDTO])
def list_report_assessments(
    report_id: str,
    page: int = Query(default=0, ge=0),
    size: int = Query(default=20, ge=1, le=100),
    user: AppUser = Depends(require_user),
    db: Session = Depends(get_db),
):
    return RiskService(db).list_for_report(report_id, user.id, page, size)


@router.get("/assessments/{assessment_id}", response_model=AssessmentDTO)
def get_assessment(
    assessment_id: str,
    user: AppUser = Depends(require_user),
    db: Session = Depends(get_db),
):
    return RiskService(db).get(assessment_id, user.id)


@router.get("/assessments/{assessment_id}/trace", response_model=TraceDTO)
def get_assessment_trace(
    assessment_id: str,
    user: AppUser = Depends(require_user),
    db: Session = Depends(get_db),
):
    return RiskService(db).trace(assessment_id, user.id)


@router.get("/members/{member_id}/assessments/latest", response_model=AssessmentDTO)
def get_latest_assessment(
    member_id: str,
    user: AppUser = Depends(require_user),
    db: Session = Depends(get_db),
):
    return RiskService(db).latest(member_id, user.id)
