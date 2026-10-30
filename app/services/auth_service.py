from __future__ import annotations

from datetime import datetime, timedelta, timezone

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.audit import audit
from app.core.errors import DomainError
from app.core.security import create_access_token, hash_password, verify_password
from app.core.time import utc_now, utc_now_iso
from app.domain.models import AppUser
from app.repositories.user_repo import UserRepository
from app.schemas.auth import LoginResponse, UserDTO

MAX_FAILURES = 5
LOCK_MINUTES = 10

# Single-process Lite deployment: in-memory lockout is sufficient.
_attempts: dict[str, int] = {}
_locked_until: dict[str, datetime] = {}


def reset_login_attempts() -> None:
    _attempts.clear()
    _locked_until.clear()


def _is_locked(username: str) -> bool:
    until = _locked_until.get(username)
    if until is None:
        return False
    if utc_now() >= until:
        _locked_until.pop(username, None)
        _attempts.pop(username, None)
        return False
    return True


def _record_failure(db: Session, user: AppUser | None, username: str) -> None:
    _attempts[username] = _attempts.get(username, 0) + 1
    if _attempts[username] >= MAX_FAILURES:
        until = utc_now() + timedelta(minutes=LOCK_MINUTES)
        _locked_until[username] = until
        if user is not None:
            user.failed_attempts = _attempts[username]
            user.locked_until = until.isoformat()
            db.commit()


class AuthService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.users = UserRepository(db)

    def login(self, username: str, password: str, ip: str = "unknown") -> LoginResponse:
        username = username.strip().lower()
        if _is_locked(username):
            audit(
                self.db,
                action="LOGIN",
                resource_type="USER",
                ip=ip,
                result="DENIED",
                detail={"reason": "locked"},
            )
            self.db.commit()
            raise DomainError("AUTH_LOCKED", "账号已锁定，请 10 分钟后重试。", 423)

        user = self.users.get_by_username(username)
        if user is None or not verify_password(password, user.password_hash):
            _record_failure(self.db, user, username)
            audit(
                self.db,
                action="LOGIN",
                resource_type="USER",
                actor_id=user.id if user else None,
                ip=ip,
                result="FAILED",
            )
            self.db.commit()
            if _is_locked(username):
                raise DomainError("AUTH_LOCKED", "账号已锁定，请 10 分钟后重试。", 423)
            raise DomainError("AUTH_INVALID", "用户名或密码不正确。", 401)

        if user.status != "ACTIVE":
            raise DomainError("AUTH_LOCKED", "账号暂不可用，请联系管理员。", 423)

        _attempts.pop(username, None)
        _locked_until.pop(username, None)
        user.failed_attempts = 0
        user.locked_until = None
        token, expires_in = create_access_token(user)
        audit(
            self.db,
            action="LOGIN",
            resource_type="USER",
            actor_id=user.id,
            ip=ip,
            result="SUCCESS",
        )
        self.db.commit()
        return LoginResponse(
            access_token=token,
            expires_in=expires_in,
            user=UserDTO(
                id=user.id,
                username=user.username,
                display_name=user.display_name_enc or user.username,
                role=user.role,
            ),
        )

    def logout(self, user: AppUser, ip: str = "unknown") -> None:
        audit(
            self.db,
            action="LOGOUT",
            resource_type="USER",
            actor_id=user.id,
            ip=ip,
            result="SUCCESS",
        )
        self.db.commit()


def ensure_user(
    db: Session, username: str, password: str, role: str, display_name: str
) -> AppUser:
    repo = UserRepository(db)
    existing = repo.get_by_username(username)
    if existing:
        return existing
    user = AppUser(
        username=username.lower(),
        password_hash=hash_password(password),
        role=role,
        display_name_enc=display_name,
        status="ACTIVE",
        created_at=utc_now_iso(),
    )
    try:
        return repo.add(user)
    except IntegrityError:
        db.rollback()
        found = repo.get_by_username(username)
        if found is None:
            raise
        return found
