from __future__ import annotations

from dataclasses import dataclass
from datetime import date


class UnitUnsupported(ValueError):
    pass


@dataclass(frozen=True)
class ReferenceInterval:
    lower: float | None
    upper: float | None
    lower_inclusive: bool = True
    upper_inclusive: bool = True
    unit: str = ""
    source: str | None = None
    specificity: str = "ANY"


_UNIT_ALIASES = {
    "μmol/l": "µmol/L",
    "umol/l": "µmol/L",
    "µmol/l": "µmol/L",
    "mmo1/l": "mmol/L",
    "mmol/l": "mmol/L",
    "mg/dl": "mg/dL",
    "g/dl": "g/dL",
    "g/l": "g/L",
    "u/l": "U/L",
    "iu/l": "U/L",
    "10e9/l": "10^9/L",
    "10^9/l": "10^9/L",
    "10e12/l": "10^12/L",
    "10^12/l": "10^12/L",
    "kg/m2": "kg/m²",
    "kg/m²": "kg/m²",
    "miu/l": "mIU/L",
    "%": "%",
}

# code -> (source unit, canonical unit, multiplier)
_CONVERSIONS: dict[str, tuple[str, str, float]] = {
    "GLU_FASTING": ("mg/dL", "mmol/L", 1 / 18.018),
    "TC": ("mg/dL", "mmol/L", 1 / 38.67),
    "LDL_C": ("mg/dL", "mmol/L", 1 / 38.67),
    "HDL_C": ("mg/dL", "mmol/L", 1 / 38.67),
    "TG": ("mg/dL", "mmol/L", 1 / 88.57),
    "UA": ("mg/dL", "µmol/L", 59.48),
    "CREA": ("mg/dL", "µmol/L", 88.4),
    "TBIL": ("mg/dL", "µmol/L", 17.1),
    "DBIL": ("mg/dL", "µmol/L", 17.1),
    "HGB": ("g/dL", "g/L", 10.0),
}


def normalize_unit(unit: str | None) -> str:
    if not unit:
        return ""
    key = unit.strip().replace("μ", "µ").lower()
    return _UNIT_ALIASES.get(key, unit.strip())


def to_canonical(
    code: str, value: float, unit: str | None, default_unit: str | None
) -> tuple[float, str, bool]:
    """Return (value, stored unit, unit_uncertain)."""
    canonical = normalize_unit(default_unit)
    supplied = normalize_unit(unit)
    if not supplied:
        return value, canonical, False
    if not canonical or supplied.lower() == canonical.lower():
        return value, canonical or supplied, False
    conversion = _CONVERSIONS.get(code)
    if conversion:
        source, target, factor = conversion
        if supplied.lower() == source.lower() and canonical.lower() == target.lower():
            return round(value * factor, 6), canonical, False
        if supplied.lower() == target.lower() and canonical.lower() == source.lower():
            return round(value / factor, 6), canonical, False
    return value, supplied, True


def range_text(
    lower: float | None,
    upper: float | None,
    lower_inclusive: bool = True,
    upper_inclusive: bool = True,
) -> str:
    if lower is not None and upper is not None:
        return f"{_fmt(lower)}–{_fmt(upper)}"
    if upper is not None:
        return ("≤" if upper_inclusive else "<") + _fmt(upper)
    if lower is not None:
        return ("≥" if lower_inclusive else ">") + _fmt(lower)
    return "待维护"


def _fmt(value: float) -> str:
    text = f"{value:.4f}".rstrip("0").rstrip(".")
    return text or "0"


def flag_for(
    value: float | None,
    value_text: str | None,
    lower: float | None,
    upper: float | None,
    lower_inclusive: bool = True,
    upper_inclusive: bool = True,
) -> str:
    if value is not None:
        if lower is None and upper is None:
            return "UNKNOWN"
        if upper is not None:
            if value > upper or (not upper_inclusive and value == upper):
                return "H"
        if lower is not None:
            if value < lower or (not lower_inclusive and value == lower):
                return "L"
        return "N"
    if value_text:
        text = value_text.strip().lower()
        if text in {"阴性", "negative", "-", "正常", "未见异常"}:
            return "N"
        if text in {"阳性", "positive", "+", "++", "+++", "异常"}:
            return "H"
    return "UNKNOWN"


def pregnancy_flag(status: str | None) -> str:
    if status == "PREGNANT":
        return "YES"
    if status in {"NONE", "BREASTFEEDING"}:
        return "NO"
    return "UNKNOWN"


def resolve_reference(
    ranges,
    *,
    sex: str,
    age: int,
    pregnancy: str | None,
    exam_date: str,
) -> ReferenceInterval | None:
    """Resolve by sex, pregnancy, age, effective date (docs/04 §5.1)."""
    pregnancy_value = pregnancy_flag(pregnancy)
    candidates: list[tuple[int, int, object]] = []
    for item in ranges:
        if item.effective_from and item.effective_from > exam_date:
            continue
        if item.effective_to and item.effective_to < exam_date:
            continue
        if item.sex not in ("ANY", sex):
            continue
        if item.pregnancy not in ("ANY", pregnancy_value):
            continue
        if not (item.age_min <= age <= item.age_max):
            continue
        score = 0
        if item.sex == sex:
            score += 4
        if item.pregnancy == pregnancy_value and item.pregnancy != "ANY":
            score += 3
        if item.age_max - item.age_min < 120:
            score += 2
        score += 1 if item.effective_from else 0
        candidates.append((score, item.effective_from or "", item))
    if not candidates:
        return None
    chosen = max(candidates, key=lambda entry: (entry[0], entry[1]))[2]
    precise = []
    if chosen.sex != "ANY":
        precise.append("SEX")
    if chosen.pregnancy != "ANY":
        precise.append("PREGNANCY")
    if chosen.age_min > 0 or chosen.age_max < 120:
        precise.append("AGE")
    return ReferenceInterval(
        lower=chosen.lower_value,
        upper=chosen.upper_value,
        lower_inclusive=bool(chosen.lower_inclusive),
        upper_inclusive=bool(chosen.upper_inclusive),
        unit=chosen.unit,
        source=chosen.source,
        specificity="_".join(precise) if precise else "ANY",
    )


def age_at(birth_year: int, exam_date: str | date) -> int:
    year = exam_date.year if isinstance(exam_date, date) else int(exam_date[:4])
    return max(0, year - birth_year)
