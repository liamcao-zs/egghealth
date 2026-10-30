from __future__ import annotations

from typing import Literal

from pydantic import Field, field_validator

from app.schemas.common import CamelModel

Relation = Literal["SELF", "FATHER", "MOTHER", "SPOUSE", "CHILD", "OTHER"]
Sex = Literal["MALE", "FEMALE", "OTHER"]
Pregnancy = Literal["NONE", "PREGNANT", "BREASTFEEDING", "UNKNOWN"]


class MemberCreate(CamelModel):
    name: str = Field(min_length=1, max_length=50)
    relation: Relation = "OTHER"
    sex: Sex
    birth_year: int = Field(ge=1900, le=2100)
    height_cm: float | None = Field(default=None, ge=50, le=250)
    weight_kg: float | None = Field(default=None, ge=10, le=300)
    pregnancy_status: Pregnancy | None = None
    phone: str | None = Field(default=None, max_length=30)
    notes: str | None = Field(default=None, max_length=500)

    @field_validator("birth_year")
    @classmethod
    def _birth_year_not_future(cls, value: int) -> int:
        from datetime import date

        if value > date.today().year:
            raise ValueError("出生年份不能晚于今年")
        return value


class MemberUpdate(CamelModel):
    name: str | None = Field(default=None, min_length=1, max_length=50)
    relation: Relation | None = None
    sex: Sex | None = None
    birth_year: int | None = Field(default=None, ge=1900, le=2100)
    height_cm: float | None = Field(default=None, ge=50, le=250)
    weight_kg: float | None = Field(default=None, ge=10, le=300)
    pregnancy_status: Pregnancy | None = None
    phone: str | None = Field(default=None, max_length=30)
    notes: str | None = Field(default=None, max_length=500)

    @field_validator("birth_year")
    @classmethod
    def _birth_year_not_future(cls, value: int | None) -> int | None:
        from datetime import date

        if value is not None and value > date.today().year:
            raise ValueError("出生年份不能晚于今年")
        return value


class MemberDTO(CamelModel):
    id: str
    name: str
    relation: str
    sex: str
    age: int
    birth_year: int
    height_cm: float | None
    weight_kg: float | None
    bmi: float | None
    pregnancy_status: str | None
    phone: str | None
    notes: str | None
    report_count: int
    last_exam_date: str | None
    latest_level: str | None
