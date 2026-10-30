from __future__ import annotations

import logging

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.time import utc_now_iso
from app.domain.models import FamilyMember
from app.services.auth_service import ensure_user

logger = logging.getLogger(__name__)

DEMO_MEMBERS = [
    {
        "name": "陈默",
        "relation": "SELF",
        "sex": "MALE",
        "birth_year": 1988,
        "height": 175,
        "weight": 72,
        "pregnancy": None,
        "notes": "演示数据：本人",
    },
    {
        "name": "陈建国",
        "relation": "FATHER",
        "sex": "MALE",
        "birth_year": 1958,
        "height": 170,
        "weight": 68,
        "pregnancy": None,
        "notes": "演示数据：父亲",
    },
    {
        "name": "王秀兰",
        "relation": "MOTHER",
        "sex": "FEMALE",
        "birth_year": 1963,
        "height": 158,
        "weight": 58,
        "pregnancy": None,
        "notes": "演示数据：母亲",
    },
]


def seed_users(db: Session) -> None:
    settings = get_settings()
    if settings.demo_data or settings.app_env != "prod":
        ensure_user(db, "demo", "Demo@2026", "USER", "陈默")
        ensure_user(db, "admin", "Admin@2026", "ADMIN", "管理员")
        db.commit()


def seed_demo_members(db: Session) -> None:
    settings = get_settings()
    if not settings.demo_data:
        return
    from app.domain.models import AppUser

    demo = db.scalar(select(AppUser).where(AppUser.username == "demo"))
    if demo is None:
        return
    existing = db.scalar(select(FamilyMember).where(FamilyMember.owner_id == demo.id))
    if existing is not None:
        return
    for item in DEMO_MEMBERS:
        db.add(
            FamilyMember(
                owner_id=demo.id,
                name_enc=item["name"],
                relation=item["relation"],
                sex=item["sex"],
                birth_year=item["birth_year"],
                height_cm_enc=str(item["height"]),
                weight_kg_enc=str(item["weight"]),
                pregnancy_status=item["pregnancy"],
                notes_enc=item["notes"],
                status="ACTIVE",
                created_at=utc_now_iso(),
                updated_at=utc_now_iso(),
            )
        )
    db.commit()


def seed_all(db: Session) -> None:
    seed_users(db)
    seed_demo_members(db)
    logger.info("seed complete")
