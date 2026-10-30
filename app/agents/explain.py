from __future__ import annotations

from typing import Any

from app.agents.conditions import AllCondition, AnyCondition, Comparison, Condition, NotCondition
from app.agents.engine import CompiledRule
from app.agents.facts import MetricFacts

SEX_LABELS = {"MALE": "男", "FEMALE": "女", "OTHER": "其他"}
REPLACEMENTS = {
    "确诊": "提示",
    "患有": "存在",
    "一定是": "可能",
    "无需担心": "仍需按建议复查",
}


class SafeDict(dict):
    def __missing__(self, key: str) -> str:
        return "—"


def _first_threshold(condition: Condition) -> float | None:
    if isinstance(condition, Comparison):
        if condition.fact == "value.number" and condition.op in {"gt", "gte", "eq"}:
            try:
                return float(condition.value)
            except (TypeError, ValueError):
                return None
        if condition.fact == "value.number" and condition.op == "between":
            return condition.high
        return None
    if isinstance(condition, (AllCondition, AnyCondition)):
        for child in condition.children:
            found = _first_threshold(child)
            if found is not None:
                return found
    if isinstance(condition, NotCondition):
        return _first_threshold(condition.child)
    return None


def _fmt(value: Any) -> str:
    if value is None:
        return "—"
    if isinstance(value, float):
        text = f"{value:.4f}".rstrip("0").rstrip(".")
        return text or "0"
    return str(value)


def _safe(text: str) -> str:
    for source, target in REPLACEMENTS.items():
        text = text.replace(source, target)
    return text


def render(
    rule: CompiledRule,
    facts: dict,
    metric: MetricFacts | None,
) -> tuple[str, str]:
    ref = facts.get("ref") or {}
    value = facts.get("value") or {}
    data = facts.get("data") or {}
    member = facts.get("member") or {}
    report = facts.get("report") or {}
    variables = SafeDict(
        indicator=metric.name if metric else "本次报告",
        name=metric.name if metric else "本次报告",
        value=_fmt(value.get("number")) if value.get("number") is not None else _fmt(value.get("text")),
        unit=value.get("unit") or (metric.unit if metric else ""),
        lower=_fmt(ref.get("lower")),
        upper=_fmt(ref.get("upper")),
        threshold=_fmt(_first_threshold(rule.condition)),
        age=member.get("age", "—"),
        sex=SEX_LABELS.get(member.get("sex"), "—"),
        date=report.get("examDate", "—"),
        confidence=_fmt(
            round(metric.ocr_confidence * 100)
            if metric and metric.ocr_confidence is not None
            else None
        ),
        ratio=_fmt(value.get("ratioUpper")),
        lowConfidenceCount=data.get("lowConfidenceCount", 0),
        unitMissing=data.get("unitMissing", 0),
        rangeMissing=data.get("rangeMissing", 0),
        duplicateConflicts=data.get("duplicateConflicts", 0),
        source=rule.source_ref or "",
    )
    try:
        explanation = rule.explain_template.format_map(variables)
    except (ValueError, KeyError):
        explanation = rule.explain_template
    try:
        action = rule.action_template.format_map(variables)
    except (ValueError, KeyError):
        action = rule.action_template
    return _safe(explanation), _safe(action)
