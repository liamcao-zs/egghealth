from __future__ import annotations

from datetime import date, datetime, timezone


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def utc_now_iso() -> str:
    return utc_now().isoformat().replace("+00:00", "Z")


def today() -> date:
    return date.today()


def age_from_birth_year(birth_year: int, on: date | None = None) -> int:
    return max(0, (on or today()).year - int(birth_year))
