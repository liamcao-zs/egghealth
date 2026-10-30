from __future__ import annotations

from datetime import date

from pydantic import Field, field_validator

from app.schemas.common import CamelModel


class PlanGenerateRequest(CamelModel):
    assessment_id: str
    week_start: date
    force: bool = False

    @field_validator("week_start")
    @classmethod
    def _monday(cls, value: date) -> date:
        if value.weekday() != 0:
            raise ValueError("weekStart 必须是周一")
        return value


class PlanDayDTO(CamelModel):
    day_of_week: int
    date: str
    diet: str
    exercise: str
    done_diet: bool
    done_exercise: bool
    diet_item_id: str | None
    exercise_item_id: str | None


class PlanDTO(CamelModel):
    id: str
    member_id: str
    assessment_id: str
    week_start: str
    status: str
    source_note: str
    days: list[PlanDayDTO]
    precautions: str
    disclaimer: str


class PlanItemUpdate(CamelModel):
    done: bool
