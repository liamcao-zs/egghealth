from __future__ import annotations

import json
from typing import Any

from sqlalchemy.orm import Session

from app.core.time import utc_now_iso
from app.domain.models import AuditLog


def audit(
    db: Session,
    *,
    action: str,
    resource_type: str,
    actor_id: str | None = None,
    resource_id: str | None = None,
    member_id: str | None = None,
    result: str = "SUCCESS",
    ip: str | None = None,
    detail: dict[str, Any] | None = None,
) -> None:
    """Append-only audit. Never pass names, metric values, or OCR text here."""
    db.add(
        AuditLog(
            actor_id=actor_id,
            action=action,
            resource_type=resource_type,
            resource_id=resource_id,
            member_id=member_id,
            ip=ip,
            result=result,
            detail_json=json.dumps(detail, ensure_ascii=False) if detail else None,
            created_at=utc_now_iso(),
        )
    )
