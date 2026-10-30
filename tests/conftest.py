from __future__ import annotations

import base64
import os
import tempfile
from pathlib import Path

os.environ["APP_ENV"] = "test"
os.environ["DEMO_DATA"] = "false"
os.environ["APP_CRYPTO_KEY"] = base64.b64encode(b"healthtrace-test-key-32-bytes!!!").decode()
os.environ["JWT_SECRET"] = "test-jwt-secret-that-is-long-enough-1234567890"
os.environ["DATABASE_PATH"] = str(
    Path(tempfile.gettempdir()) / "healthtrace_pytest" / "healthtrace_test.db"
)
os.environ["UPLOAD_DIR"] = str(Path(tempfile.gettempdir()) / "healthtrace_pytest" / "uploads")
os.environ["CORS_ORIGIN"] = "http://localhost:5173"

Path(os.environ["UPLOAD_DIR"]).mkdir(parents=True, exist_ok=True)

import pytest
from fastapi.testclient import TestClient

from app.core.db import Base, engine
from app.core.security import hash_password
from app.main import app
from app.services.auth_service import reset_login_attempts


@pytest.fixture()
def client():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    reset_login_attempts()
    from app.services.ocr_service import _recent_jobs

    _recent_jobs.clear()
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture()
def token(client) -> str:
    response = client.post(
        "/api/v1/auth/login", json={"username": "demo", "password": "Demo@2026"}
    )
    assert response.status_code == 200, response.text
    return response.json()["accessToken"]


@pytest.fixture()
def auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def second_user_headers(client):
    from app.core.db import SessionLocal
    from app.domain.models import AppUser, new_id

    with SessionLocal() as db:
        user = AppUser(
            id=new_id(),
            username="other",
            password_hash=hash_password("Other@2026"),
            role="USER",
            display_name_enc="另一用户",
            status="ACTIVE",
        )
        db.add(user)
        db.commit()
    response = client.post(
        "/api/v1/auth/login", json={"username": "other", "password": "Other@2026"}
    )
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['accessToken']}"}


@pytest.fixture()
def admin_headers(client):
    response = client.post(
        "/api/v1/auth/login", json={"username": "admin", "password": "Admin@2026"}
    )
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['accessToken']}"}
