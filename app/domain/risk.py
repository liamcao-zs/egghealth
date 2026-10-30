from __future__ import annotations

from enum import StrEnum


class RiskLevel(StrEnum):
    NORMAL = "NORMAL"
    ATTENTION = "ATTENTION"
    REVISIT = "REVISIT"
    SEE_DOCTOR = "SEE_DOCTOR"
    UNKNOWN = "UNKNOWN"


RANK = {
    RiskLevel.UNKNOWN: -1,
    RiskLevel.NORMAL: 0,
    RiskLevel.ATTENTION: 1,
    RiskLevel.REVISIT: 2,
    RiskLevel.SEE_DOCTOR: 3,
}

LABELS = {
    RiskLevel.NORMAL: "未见提示",
    RiskLevel.ATTENTION: "关注",
    RiskLevel.REVISIT: "复查",
    RiskLevel.SEE_DOCTOR: "就医",
    RiskLevel.UNKNOWN: "待确认",
}


def max_level(levels: list[str]) -> str:
    if not levels:
        return RiskLevel.NORMAL.value
    return max(levels, key=lambda level: RANK.get(RiskLevel(level), 0))
