from __future__ import annotations

import logging
import uuid
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from app.api import (
    admin,
    articles,
    auth,
    health,
    indicators,
    members,
    ocr,
    plans,
    reports,
    risk,
    trends,
)
from app.core.config import get_settings
from app.core.db import SessionLocal, init_db
from app.core.errors import install_error_handlers
from app.core.time import utc_now_iso
from app.seed import seed_all
from app.services.ocr_service import OcrService

logging.basicConfig(
    level=getattr(logging, get_settings().log_level.upper(), logging.INFO),
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)
logger = logging.getLogger(__name__)

FRONTEND_DIST = Path(__file__).resolve().parent.parent / "frontend" / "dist"


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    settings.assert_ready()
    init_db()
    with SessionLocal() as db:
        seed_all(db)
        OcrService.cleanup_stale_jobs(db)
    logger.info("HealthTrace started env=%s", settings.app_env)
    yield
    logger.info("HealthTrace stopped")


def create_app() -> FastAPI:
    settings = get_settings()
    is_dev = settings.app_env == "dev"
    app = FastAPI(
        title="康迹 HealthTrace Lite",
        version="1.0.0",
        lifespan=lifespan,
        docs_url="/docs" if is_dev else None,
        redoc_url=None,
        openapi_url="/openapi.json" if is_dev else None,
    )

    # Capacitor Android loads the bundle from http://localhost by default.
    # Keep an explicit list (no wildcard) so the LAN API is not wide open.
    allowed_origins = list(
        dict.fromkeys(
            [
                settings.cors_origin,
                "http://localhost",
                "https://localhost",
                "capacitor://localhost",
            ]
        )
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=allowed_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )

    @app.middleware("http")
    async def trace_and_headers(request: Request, call_next):
        trace_id = request.headers.get("x-trace-id") or uuid.uuid4().hex
        request.state.trace_id = trace_id
        response = await call_next(request)
        response.headers["X-Trace-Id"] = trace_id
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "same-origin"
        response.headers["Permissions-Policy"] = "camera=(self), microphone=()"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; img-src 'self' data: blob:; "
            "style-src 'self' 'unsafe-inline'; script-src 'self'; "
            "connect-src 'self'; object-src 'none'; base-uri 'self'; "
            "form-action 'self'; frame-ancestors 'none'"
        )
        return response

    install_error_handlers(app)
    app.include_router(health.router, prefix="/api/v1")
    app.include_router(auth.router, prefix="/api/v1")
    app.include_router(members.router, prefix="/api/v1")
    app.include_router(indicators.router, prefix="/api/v1")
    app.include_router(reports.router, prefix="/api/v1")
    app.include_router(ocr.router, prefix="/api/v1")
    app.include_router(trends.router, prefix="/api/v1")
    app.include_router(risk.router, prefix="/api/v1")
    app.include_router(plans.router, prefix="/api/v1")
    app.include_router(articles.router, prefix="/api/v1")
    app.include_router(admin.router, prefix="/api/v1")

    if FRONTEND_DIST.exists():
        assets = FRONTEND_DIST / "assets"
        if assets.exists():
            app.mount("/assets", StaticFiles(directory=assets), name="assets")

        @app.get("/{full_path:path}", include_in_schema=False)
        async def spa(full_path: str):
            if full_path.startswith("api/") or full_path in {
                "docs", "openapi.json", "redoc"
            }:
                return JSONResponse(status_code=404, content={"detail": "Not Found"})
            candidate = (FRONTEND_DIST / full_path).resolve()
            if full_path and candidate.is_file() and FRONTEND_DIST.resolve() in candidate.parents:
                return FileResponse(candidate)
            return FileResponse(FRONTEND_DIST / "index.html")

    else:

        @app.get("/", include_in_schema=False)
        async def root():
            return {
                "name": "HealthTrace Lite",
                "status": "ok",
                "message": "前端尚未构建；开发时请访问 Vite 或先执行 npm run build。",
                "time": utc_now_iso(),
            }

    return app


app = create_app()
