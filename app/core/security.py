from __future__ import annotations

from datetime import timedelta

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerifyMismatchError
from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import ExpiredSignatureError, InvalidTokenError
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.db import get_db
from app.core.errors import DomainError
from app.core.time import utc_now
from app.domain.models import AppUser

password_hasher = PasswordHasher()
bearer = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    return password_hasher.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return password_hasher.verify(password_hash, password)
    except (VerifyMismatchError, InvalidHashError):
        return False


def create_access_token(user: AppUser) -> tuple[str, int]:
    settings = get_settings()
    now = utc_now()
    expires_in = settings.jwt_ttl_seconds
    payload = {
        "sub": user.id,
        "role": user.role,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(seconds=expires_in)).timestamp()),
    }
    token = jwt.encode(payload, settings.jwt_secret, algorithm="HS256")
    return token, expires_in


def decode_token(token: str) -> dict:
    try:
        return jwt.decode(token, get_settings().jwt_secret, algorithms=["HS256"])
    except ExpiredSignatureError as exc:
        raise DomainError("TOKEN_EXPIRED", "登录已过期，请重新登录。", 401) from exc
    except InvalidTokenError as exc:
        raise DomainError("AUTH_INVALID", "登录凭证无效，请重新登录。", 401) from exc


def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: Session = Depends(get_db),
) -> AppUser:
    if credentials is None or not credentials.credentials:
        raise DomainError("AUTH_REQUIRED", "请先登录。", 401)
    payload = decode_token(credentials.credentials)
    user = db.get(AppUser, payload.get("sub"))
    if user is None or user.status != "ACTIVE":
        raise DomainError("AUTH_INVALID", "登录凭证无效，请重新登录。", 401)
    request.state.user_id = user.id
    return user


def require_user(user: AppUser = Depends(get_current_user)) -> AppUser:
    if user.role != "USER":
        raise DomainError(
            "FORBIDDEN", "管理员账号默认不能访问家庭成员健康数据。", 403
        )
    return user


def require_admin(user: AppUser = Depends(get_current_user)) -> AppUser:
    if user.role != "ADMIN":
        raise DomainError("FORBIDDEN", "需要管理员权限。", 403)
    return user


def client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def get_user_by_id(db: Session, user_id: str) -> AppUser | None:
    return db.scalar(select(AppUser).where(AppUser.id == user_id))
