from __future__ import annotations

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.db import get_db

router = APIRouter(tags=["health"])


@router.get("/health")
def health(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
    except Exception:
        return JSONResponse(
            status_code=503, content={"status": "degraded", "db": "down", "ocr": "lazy"}
        )
    try:
        from app.ocr.engine import get_ocr_engine

        ocr_status = get_ocr_engine().status()
    except Exception:
        ocr_status = "lazy"
    return {"status": "ok", "db": "ok", "ocr": ocr_status}
