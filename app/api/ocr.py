from __future__ import annotations

from typing import Literal

from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    File,
    Form,
    Query,
    Request,
    UploadFile,
)
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.db import get_db
from app.core.errors import DomainError
from app.core.security import client_ip, require_user
from app.domain.models import AppUser
from app.schemas.ocr import (
    OcrApplyRequest,
    OcrJobDTO,
    OcrResultDTO,
    OcrRetryRequest,
)
from app.services.ocr_service import OcrService, process_job

router = APIRouter(tags=["ocr"])


@router.post("/members/{member_id}/ocr-jobs", status_code=202)
def create_ocr_job(
    member_id: str,
    background_tasks: BackgroundTasks,
    request: Request,
    file: UploadFile = File(...),
    layout_hint: Literal["auto", "A", "B", "C"] = Form(default="auto", alias="layoutHint"),
    user: AppUser = Depends(require_user),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    data = file.file.read(settings.max_upload_mb * 1024 * 1024 + 1)
    if len(data) > settings.max_upload_mb * 1024 * 1024:
        raise DomainError(
            "FILE_TOO_LARGE",
            f"文件不能超过 {settings.max_upload_mb}MB。请压缩后重试。",
            413,
        )
    job = OcrService(db).create_job(
        member_id,
        user.id,
        data,
        file.filename or "upload",
        client_ip(request),
    )
    background_tasks.add_task(process_job, job.id, layout_hint)
    return {"jobId": job.id, "status": job.status, "createdAt": job.created_at}


@router.get("/ocr-jobs/{job_id}", response_model=OcrJobDTO)
def get_ocr_job(
    job_id: str,
    user: AppUser = Depends(require_user),
    db: Session = Depends(get_db),
):
    return OcrService(db).get_job(job_id, user.id)


@router.get("/ocr-jobs/{job_id}/result", response_model=OcrResultDTO)
def get_ocr_result(
    job_id: str,
    user: AppUser = Depends(require_user),
    db: Session = Depends(get_db),
):
    return OcrService(db).result(job_id, user.id)


@router.post("/ocr-jobs/{job_id}/apply", status_code=201)
def apply_ocr_result(
    job_id: str,
    payload: OcrApplyRequest,
    request: Request,
    user: AppUser = Depends(require_user),
    db: Session = Depends(get_db),
):
    report_id = OcrService(db).apply(job_id, user.id, payload, client_ip(request))
    return {"reportId": report_id, "status": "DRAFT"}


@router.post("/ocr-jobs/{job_id}/retry", status_code=202)
def retry_ocr_job(
    job_id: str,
    payload: OcrRetryRequest,
    background_tasks: BackgroundTasks,
    request: Request,
    user: AppUser = Depends(require_user),
    db: Session = Depends(get_db),
):
    job = OcrService(db).retry(
        job_id, user.id, payload.layout_hint, client_ip(request)
    )
    background_tasks.add_task(process_job, job.id, payload.layout_hint)
    return {"jobId": job.id, "status": job.status, "createdAt": job.created_at}
