from __future__ import annotations

from dataclasses import dataclass, field

from app.agents.engine import CompiledRule, RuleMatch
from app.agents.facts import MetricFacts
from app.domain.risk import RANK, RiskLevel, max_level


@dataclass
class ResolvedFinding:
    level: str
    rule: CompiledRule
    metric: MetricFacts | None
    facts: dict
    supporting_rules: list[str] = field(default_factory=list)


@dataclass
class Resolution:
    findings: list[ResolvedFinding]
    overall_level: str
    critical: bool
    notes: list[str]


def _sort_key(match: RuleMatch) -> tuple[int, int, str]:
    return (-RANK.get(RiskLevel(match.rule.severity), 0), match.rule.priority, match.rule.code)


class ConflictResolver:
    def resolve(self, matches: list[RuleMatch]) -> Resolution:
        medical: dict[str, list[RuleMatch]] = {}
        quality: dict[str, list[RuleMatch]] = {}
        for match in matches:
            key = f"metric:{match.metric.code}" if match.metric else f"report:{match.rule.code}"
            if match.rule.severity == RiskLevel.UNKNOWN.value:
                quality.setdefault(key, []).append(match)
            else:
                medical.setdefault(key, []).append(match)

        findings: list[ResolvedFinding] = []
        notes: list[str] = []
        for key, group in medical.items():
            group.sort(key=_sort_key)
            primary = group[0]
            supporting = [item.rule.code for item in group[1:]]
            findings.append(
                ResolvedFinding(
                    level=primary.rule.severity,
                    rule=primary.rule,
                    metric=primary.metric,
                    facts=primary.facts,
                    supporting_rules=supporting,
                )
            )
            if supporting:
                label = primary.metric.name if primary.metric else primary.rule.name
                notes.append(
                    f"{label}：同时命中 {', '.join(supporting)}，保留级别更高的 {primary.rule.code}"
                )
        for key, group in quality.items():
            group.sort(key=_sort_key)
            primary = group[0]
            findings.append(
                ResolvedFinding(
                    level=RiskLevel.UNKNOWN.value,
                    rule=primary.rule,
                    metric=primary.metric,
                    facts=primary.facts,
                    supporting_rules=[item.rule.code for item in group[1:]],
                )
            )

        findings.sort(
            key=lambda item: (
                -RANK.get(RiskLevel(item.level), 0),
                item.rule.priority,
                item.rule.code,
                item.metric.code if item.metric else "",
            )
        )
        medical_levels = [
            item.level for item in findings if item.level != RiskLevel.UNKNOWN.value
        ]
        critical = any(
            item.rule.critical and item.level != RiskLevel.UNKNOWN.value
            for item in findings
        )
        if critical:
            overall = RiskLevel.SEE_DOCTOR.value
        elif medical_levels:
            overall = max_level(medical_levels)
        elif findings:
            overall = RiskLevel.UNKNOWN.value
        else:
            overall = RiskLevel.NORMAL.value
        return Resolution(
            findings=findings,
            overall_level=overall,
            critical=critical,
            notes=notes,
        )
