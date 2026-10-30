from __future__ import annotations

import json
import logging
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FutureTimeout
from datetime import timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.audit import audit
from app.core.config import get_settings
from app.core.db import SessionLocal
from app.core.errors import DomainError
from app.core.files import read_encrypted, save_encrypted
from app.core.time import utc_now, utc_now_iso
from app.domain.models import FamilyMember, Indicator, OcrJob, Report
from app.ocr.engine import OcrUnavailable, get_ocr_engine
from app.ocr.normalize import match_rows
from app.ocr.parsers import parse_blocks
from app.ocr.validate import validate_upload
from app.reports import mime_from_path
from app.repositories.member_repo import MemberRepository
from app.schemas.ocr import (
    OcrApplyRequest,
    OcrJobDTO,
    OcrResultDTO,
    OcrRowDTO,
    OcrSummaryDTO,
)
from app.schemas.report import MetricInput, ReportCreate
from app.services.report_service import ReportService

logger = logging.getLogger(__name__)

_MAX_JOBS_PER_HOUR = 10
_recent_jobs: dict[str, list] = {}


def _rate_limit(user_id: str) -> None:
    now = utc_now()
    cutoff = now - timedelta(hours=1)
    entries = [item for item in _recent_jobs.get(user_id, []) if item > cutoff]
    if len(entries) >= _MAX_JOBS_PER_HOUR:
        _recent_jobs[user_id] = entries
        raise DomainError(
            "RATE_LIMITED",
            "上传过于频繁，请稍后再试。",
            429,
            headers={"Retry-After": "600"},
        )
    entries.append(now)
    _recent_jobs[user_id] = entries


class OcrService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.members = MemberRepository(db)

    def _owned_member(self, member_id: str, owner_id: str) -> FamilyMember:
        member = self.members.get_owned(member_id, owner_id)
        if member is None:
            raise DomainError("MEMBER_NOT_FOUND", "成员不存在或无权访问。", 404)
        return member

    def _owned_job(self, job_id: str, owner_id: str) -> OcrJob:
        stmt = (
            select(OcrJob)
            .join(FamilyMember, FamilyMember.id == OcrJob.member_id)
            .where(
                OcrJob.id == job_id,
                FamilyMember.owner_id == owner_id,
                FamilyMember.status == "ACTIVE",
                FamilyMember.deleted_at.is_(None),
            )
        )
        job = self.db.scalar(stmt)
        if job is None:
            raise DomainError("OCR_JOB_NOT_FOUND", "识别任务不存在或无权访问。", 404)
        return job

    @staticmethod
    def _dto(job: OcrJob) -> OcrJobDTO:
        progress = {
            "PENDING": 0.0,
            "RUNNING": 0.4,
            "PARSED": 1.0,
            "APPLIED": 1.0,
            "FAILED": 0.0,
        }.get(job.status, 0.0)
        return OcrJobDTO(
            id=job.id,
            status=job.status,
            layout_type=job.layout_type,
            progress=progress,
            error_code=job.error_code,
            error_message=job.error_message,
            created_at=job.created_at,
            started_at=job.started_at,
            finished_at=job.finished_at,
        )

    def create_job(
        self,
        member_id: str,
        owner_id: str,
        data: bytes,
        original_name: str,
        ip: str = "unknown",
    ) -> OcrJob:
        member = self._owned_member(member_id, owner_id)
        _rate_limit(owner_id)
        validation = validate_upload(data)
        file_path, sha256, size = save_encrypted(
            data, validation.suffix, original_name=original_name
        )
        job = OcrJob(
            member_id=member.id,
            status="PENDING",
            file_path=file_path,
            original_name_enc=original_name,
            sha256=sha256,
            created_at=utc_now_iso(),
        )
        self.db.add(job)
        self.db.flush()
        audit(
            self.db,
            action="OCR_UPLOAD",
            resource_type="OCR_JOB",
            actor_id=owner_id,
            resource_id=job.id,
            member_id=member.id,
            ip=ip,
            detail={"mime": validation.mime, "size": size},
        )
        self.db.commit()
        return job

    def get_job(self, job_id: str, owner_id: str) -> OcrJobDTO:
        return self._dto(self._owned_job(job_id, owner_id))

    @staticmethod
    def _envelope(job: OcrJob) -> dict:
        if not job.raw_result_enc:
            return {}
        try:
            return json.loads(job.raw_result_enc)
        except ValueError:
            return {}

    def result(self, job_id: str, owner_id: str) -> OcrResultDTO:
        job = self._owned_job(job_id, owner_id)
        if job.status not in {"PARSED", "APPLIED"}:
            raise DomainError("OCR_NOT_PARSED", "识别尚未完成，不能查看结果。", 409)
        envelope = self._envelope(job)
        rows = [OcrRowDTO(**row) for row in envelope.get("rows", [])]
        return OcrResultDTO(
            job_id=job.id,
            layout_type=job.layout_type or "UNKNOWN",
            layout_confidence=envelope.get("layoutConfidence", 0),
            engine_version=envelope.get("engineVersion", "unknown"),
            page_count=envelope.get("pageCount", 1),
            rows=rows,
            summary=OcrSummaryDTO(
                total=len(rows),
                needs_review=sum(1 for row in rows if row.needs_review),
                unmatched=sum(1 for row in rows if not row.indicator_code),
            ),
            warnings=envelope.get("warnings", []),
        )

    def retry(
        self,
        job_id: str,
        owner_id: str,
        layout_hint: str,
        ip: str = "unknown",
    ) -> OcrJob:
        original = self._owned_job(job_id, owner_id)
        member = self._owned_member(original.member_id, owner_id)
        _rate_limit(owner_id)
        job = OcrJob(
            member_id=member.id,
            status="PENDING",
            file_path=original.file_path,
            original_name_enc=original.original_name_enc,
            sha256=original.sha256,
            created_at=utc_now_iso(),
        )
        self.db.add(job)
        self.db.flush()
        audit(
            self.db,
            action="OCR_RETRY",
            resource_type="OCR_JOB",
            actor_id=owner_id,
            resource_id=job.id,
            member_id=member.id,
            ip=ip,
            detail={"sourceJobId": original.id, "layoutHint": layout_hint},
        )
        self.db.commit()
        return job

    def apply(self, job_id: str, owner_id: str, payload: OcrApplyRequest, ip: str = "unknown"):
        job = self._owned_job(job_id, owner_id)
        if job.status == "APPLIED":
            raise DomainError(
                "OCR_ALREADY_APPLIED",
                "该识别任务已生成报告。",
                409,
                [{"field": "reportId", "message": job.report_id or ""}],
            )
        if job.status != "PARSED":
            raise DomainError("OCR_NOT_PARSED", "识别尚未完成，不能保存。", 409)
        envelope = self._envelope(job)
        raw_by_id = {
            row.get("rowId"): row for row in envelope.get("rows", []) if row.get("rowId")
        }
        metrics: list[MetricInput] = []
        for row in payload.rows:
            raw = raw_by_id.get(row.row_id, {})
            if row.value is None and not row.value_text:
                raise DomainError(
                    "METRIC_INVALID", "识别结果缺少数值或文本。", 400
                )
            metrics.append(
                MetricInput(
                    indicator_code=row.indicator_code,
                    value=row.value,
                    value_text=row.value_text,
                    unit=row.unit,
                    ref_lower=row.ref_lower,
                    ref_upper=row.ref_upper,
                    ref_text=row.ref_text,
                    raw_name=raw.get("rawName"),
                    source_page=raw.get("page"),
                    bbox=raw.get("bbox"),
                    evidence=raw.get("evidence"),
                    ocr_confidence=raw.get("confidence"),
                    corrected=row.corrected,
                )
            )
        mime = mime_from_path(job.file_path)
        report = ReportService(self.db).create(
            job.member_id,
            owner_id,
            ReportCreate(
                exam_date=payload.exam_date,
                institution=payload.institution,
                report_type=payload.report_type,
                note="OCR 识别后人工校对归档",
                metrics=metrics,
            ),
            ip=ip,
            source="OCR",
            strict_unit=False,
            ocr_job_id=job.id,
            file_path=job.file_path,
            file_mime=mime,
            file_size=None,
        )
        job.report_id = report.id
        job.status = "APPLIED"
        job.finished_at = job.finished_at or utc_now_iso()
        audit(
            self.db,
            action="OCR_APPLY",
            resource_type="OCR_JOB",
            actor_id=owner_id,
            resource_id=job.id,
            member_id=job.member_id,
            ip=ip,
            detail={"reportId": report.id},
        )
        self.db.commit()
        return report.id

    @staticmethod
    def cleanup_stale_jobs(db: Session) -> int:
        cutoff = (utc_now() - timedelta(minutes=10)).isoformat()
        jobs = list(
            db.scalars(
                select(OcrJob).where(OcrJob.status == "RUNNING", OcrJob.started_at < cutoff)
            )
        )
        for job in jobs:
            job.status = "FAILED"
            job.error_code = "OCR_TIMEOUT"
            job.error_message = "识别超时，可重试或手工录入。"
            job.finished_at = utc_now_iso()
        if jobs:
            db.commit()
        return len(jobs)


def process_job(job_id: str, layout_hint: str = "auto") -> None:
    settings = get_settings()
    with SessionLocal() as db:
        job = db.get(OcrJob, job_id)
        if job is None or job.status not in {"PENDING", "FAILED"}:
            return
        job.status = "RUNNING"
        job.started_at = utc_now_iso()
        job.error_code = None
        job.error_message = None
        db.commit()
        try:
            data = read_encrypted(job.file_path)
            mime = mime_from_path(job.file_path)
            engine = get_ocr_engine()
            with ThreadPoolExecutor(max_workers=1) as executor:
                future = executor.submit(
                    engine.extract, data, mime, 1
                )
                try:
                    extraction = future.result(timeout=settings.ocr_timeout_seconds)
                except FutureTimeout as exc:
                    raise DomainError(
                        "OCR_TIMEOUT", "识别超时，可重试或手工录入。", 504
                    ) from exc
            layout = (
                layout_hint
                if layout_hint in {"A", "B", "C"}
                else extraction.layout_type
            )
            parsed = parse_blocks(extraction.blocks, layout)
            indicators = list(
                db.scalars(select(Indicator).where(Indicator.enabled.is_(True)))
            )
            rows = match_rows(parsed, indicators)
            if not rows:
                raise DomainError(
                    "OCR_NO_ROWS",
                    "没有识别到指标，请换一张清晰图片或手工录入。",
                    422,
                )
            for index, row in enumerate(rows, start=1):
                row["rowId"] = f"r{index}"
            confidence_avg = round(
                sum(row["confidence"] for row in rows) / len(rows), 4
            )
            envelope = {
                "engineVersion": extraction.engine_version,
                "layoutConfidence": extraction.layout_confidence,
                "pageCount": extraction.page_count,
                "warnings": extraction.warnings,
                "rows": rows,
            }
            job.raw_result_enc = json.dumps(envelope, ensure_ascii=False)
            job.layout_type = layout
            job.confidence_avg = confidence_avg
            job.status = "PARSED"
            job.finished_at = utc_now_iso()
            db.commit()
        except OcrUnavailable as exc:
            job.status = "FAILED"
            job.error_code = "OCR_UNAVAILABLE"
            job.error_message = str(exc) or "识别服务暂不可用，可先手工录入。"
            job.finished_at = utc_now_iso()
            db.commit()
            logger.warning("OCR unavailable job=%s", job_id)
        except DomainError as exc:
            job.status = "FAILED"
            job.error_code = exc.code
            job.error_message = exc.message
            job.finished_at = utc_now_iso()
            db.commit()
            logger.info("OCR failed job=%s code=%s", job_id, exc.code)
        except Exception:
            logger.exception("OCR failed unexpectedly job=%s", job_id)
            job.status = "FAILED"
            job.error_code = "OCR_FAILED"
            job.error_message = "识别失败，可重试或手工录入。"
            job.finished_at = utc_now_iso()
            db.commit()
