from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.domain.models import AppUser


class UserRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_username(self, username: str) -> AppUser | None:
        return self.db.scalar(select(AppUser).where(AppUser.username == username.lower()))

    def get_by_id(self, user_id: str) -> AppUser | None:
        return self.db.get(AppUser, user_id)

    def add(self, user: AppUser) -> AppUser:
        self.db.add(user)
        self.db.flush()
        return user
