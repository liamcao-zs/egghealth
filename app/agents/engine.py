from __future__ import annotations

import json
import time
from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.agents.conditions import Condition, parse_condition
from app.agents.facts import FactSet, MetricFacts
from app.domain.models import RiskRule


@dataclass
class CompiledRule:
    rule_id: str
    version: str
    code: str
    name: str
    priority: int
    severity: str
    critical: bool
    scope: str
    condition: Condition
    explain_template: str
    action_template: str
    source_ref: str | None


@dataclass
class RuleMatch:
    rule: CompiledRule
    metric: MetricFacts | None
    facts: dict


@dataclass
class EngineResult:
    matches: list[RuleMatch]
    matched_trace: list[dict]
    not_matched_top: list[dict]
    covered_codes: set[str]
    evaluated: int
    duration_us: int


class RuleSetProvider:
    def __init__(self, db: Session) -> None:
        self.db = db

    def latest_version(self) -> str | None:
        versions = list(self.db.scalars(select(RiskRule.version).distinct()))
        return max(versions) if versions else None

    def load(self, version: str | None = None) -> tuple[str, list[CompiledRule]]:
        version = version or self.latest_version()
        if not version:
            return "", []
        rules = list(
            self.db.scalars(
                select(RiskRule)
                .where(RiskRule.version == version, RiskRule.enabled.is_(True))
                .order_by(RiskRule.priority.asc(), RiskRule.code.asc())
            )
        )
        compiled = []
        for rule in rules:
            condition = parse_condition(json.loads(rule.condition_json))
            compiled.append(
                CompiledRule(
                    rule_id=rule.id,
                    version=rule.version,
                    code=rule.code,
                    name=rule.name,
                    priority=rule.priority,
                    severity=rule.severity,
                    critical=bool(rule.critical),
                    scope=rule.scope,
                    condition=condition,
                    explain_template=rule.explain_template,
                    action_template=rule.action_template,
                    source_ref=rule.source_ref,
                )
            )
        return version, compiled


class RuleEngine:
    def __init__(self, rules: list[CompiledRule]) -> None:
        self.rules = rules

    def evaluate(self, facts: FactSet) -> EngineResult:
        matches: list[RuleMatch] = []
        matched_trace: list[dict] = []
        failed: list[dict] = []
        covered: set[str] = set()
        started = time.perf_counter_ns()
        evaluated = 0

        for rule in self.rules:
            covered |= rule.condition.referenced_codes()
            if rule.scope == "REPORT":
                evaluated += 1
                facts_dict = facts.as_dict()
                rule_started = time.perf_counter_ns()
                failures: list[str] = []
                try:
                    hit = rule.condition.evaluate(facts_dict, failures)
                except Exception as exc:  # a broken rule must not break the assessment
                    failed.append(
                        {
                            "ruleCode": rule.code,
                            "ruleName": rule.name,
                            "failedCondition": f"规则执行异常：{type(exc).__name__}",
                            "indicatorCode": None,
                        }
                    )
                    continue
                duration = max(1, (time.perf_counter_ns() - rule_started) // 1000)
                if hit:
                    matches.append(RuleMatch(rule=rule, metric=None, facts=facts_dict))
                    matched_trace.append(_matched(rule, None, duration))
                else:
                    failed.append(
                        {
                            "ruleCode": rule.code,
                            "ruleName": rule.name,
                            "failedCondition": failures[0] if failures else "条件不成立",
                            "indicatorCode": None,
                        }
                    )
                continue

            codes = rule.condition.referenced_codes()
            candidates = [
                metric
                for metric in facts.metrics.values()
                if metric.reliable and (not codes or metric.code in codes)
            ]
            for metric in candidates:
                evaluated += 1
                facts_dict = facts.as_dict(metric)
                failures = []
                rule_started = time.perf_counter_ns()
                try:
                    hit = rule.condition.evaluate(facts_dict, failures)
                except Exception as exc:
                    failed.append(
                        {
                            "ruleCode": rule.code,
                            "ruleName": rule.name,
                            "failedCondition": f"规则执行异常：{type(exc).__name__}",
                            "indicatorCode": metric.code,
                        }
                    )
                    continue
                duration = max(1, (time.perf_counter_ns() - rule_started) // 1000)
                if hit:
                    matches.append(
                        RuleMatch(rule=rule, metric=metric, facts=facts_dict)
                    )
                    matched_trace.append(_matched(rule, metric, duration))
                else:
                    failed.append(
                        {
                            "ruleCode": rule.code,
                            "ruleName": rule.name,
                            "failedCondition": failures[0] if failures else "条件不成立",
                            "indicatorCode": metric.code,
                        }
                    )
        duration_us = max(1, (time.perf_counter_ns() - started) // 1000)
        return EngineResult(
            matches=matches,
            matched_trace=matched_trace,
            not_matched_top=failed[:5],
            covered_codes=covered,
            evaluated=evaluated,
            duration_us=duration_us,
        )


def _matched(rule: CompiledRule, metric: MetricFacts | None, duration: int) -> dict:
    return {
        "ruleCode": rule.code,
        "ruleName": rule.name,
        "severity": rule.severity,
        "priority": rule.priority,
        "critical": rule.critical,
        "scope": rule.scope,
        "indicatorCode": metric.code if metric else None,
        "durationUs": duration,
        "source": rule.source_ref,
    }
