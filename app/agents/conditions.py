from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Any

ALLOWED_OPS = {"eq", "ne", "gt", "gte", "lt", "lte", "between", "in", "exists"}
_MISSING = object()
MAX_DEPTH = 8
MAX_NODES = 50


def _allowed_path(path: str) -> bool:
    if path.startswith("history.") or path.startswith("metrics."):
        return True
    return path in {
        "indicator.code",
        "indicator.name",
        "indicator.category",
        "value.number",
        "value.text",
        "value.unit",
        "value.unitUncertain",
        "value.ratioUpper",
        "ref.lower",
        "ref.upper",
        "ref.present",
        "metric.ocrConfidence",
        "metric.corrected",
        "member.sex",
        "member.age",
        "member.pregnancy",
        "member.pregnancyStatus",
        "member.bmi",
        "report.examDate",
        "report.source",
        "data.completeness",
        "data.unitPresent",
        "data.rangePresent",
        "data.lowConfidenceCount",
        "data.duplicateConflicts",
        "data.unitMissing",
        "data.rangeMissing",
        "data.unitUncertainCount",
    }


def resolve(facts: dict, path: str) -> Any:
    node: Any = facts
    for part in path.split("."):
        if not isinstance(node, dict) or part not in node:
            return _MISSING
        node = node[part]
    return node


class Condition(ABC):
    @abstractmethod
    def evaluate(self, facts: dict, failures: list[str]) -> bool: ...

    @abstractmethod
    def describe(self) -> str: ...

    def referenced_codes(self) -> set[str]:  # indicator codes for prefilter/coverage
        return set()


class Comparison(Condition):
    def __init__(
        self,
        fact: str,
        op: str,
        value: Any = None,
        low: float | None = None,
        high: float | None = None,
        low_inclusive: bool = True,
        high_inclusive: bool = True,
    ) -> None:
        self.fact = fact
        self.op = op
        self.value = value
        self.low = low
        self.high = high
        self.low_inclusive = low_inclusive
        self.high_inclusive = high_inclusive

    def _fail(self, failures: list[str], expression: str) -> bool:
        failures.append(expression)
        return False

    def evaluate(self, facts: dict, failures: list[str]) -> bool:
        actual = resolve(facts, self.fact)
        if self.op == "exists":
            if actual is _MISSING or actual is None:
                return self._fail(failures, f"{self.fact} exists")
            return True
        if actual is _MISSING:
            return self._fail(failures, f"{self.fact} is missing")
        try:
            if self.op == "eq":
                return actual == self.value or self._fail(failures, f"{self.fact} == {self.value}")
            if self.op == "ne":
                return actual != self.value or self._fail(failures, f"{self.fact} != {self.value}")
            if self.op in {"gt", "gte", "lt", "lte"}:
                left = float(actual)
                right = float(self.value)
                result = {
                    "gt": left > right,
                    "gte": left >= right,
                    "lt": left < right,
                    "lte": left <= right,
                }[self.op]
                if result:
                    return True
                symbol = {"gt": ">", "gte": ">=", "lt": "<", "lte": "<="}[self.op]
                return self._fail(failures, f"{self.fact} {symbol} {self.value}")
            if self.op == "in":
                return actual in self.value or self._fail(
                    failures, f"{self.fact} in {self.value}"
                )
            if self.op == "between":
                number = float(actual)
                low_ok = (
                    number >= float(self.low)
                    if self.low_inclusive
                    else number > float(self.low)
                )
                high_ok = (
                    number <= float(self.high)
                    if self.high_inclusive
                    else number < float(self.high)
                )
                if low_ok and high_ok:
                    return True
                return self._fail(
                    failures,
                    f"{self.fact} between {self.low} and {self.high}",
                )
        except (TypeError, ValueError):
            return self._fail(failures, f"{self.fact} is not comparable")
        return self._fail(failures, f"{self.fact} failed {self.op}")

    def describe(self) -> str:
        if self.op == "between":
            return f"{self.fact} ∈ [{self.low}, {self.high}]"
        if self.op == "exists":
            return f"{self.fact} 存在"
        return f"{self.fact} {self.op} {self.value}"

    def referenced_codes(self) -> set[str]:
        codes: set[str] = set()
        if self.fact == "indicator.code" and self.op in {"eq", "in"}:
            if isinstance(self.value, str):
                codes.add(self.value)
            elif isinstance(self.value, list):
                codes.update(str(item) for item in self.value)
        if self.fact.startswith("metrics."):
            parts = self.fact.split(".")
            if len(parts) >= 3:
                codes.add(parts[1])
        return codes


class AllCondition(Condition):
    def __init__(self, children: list[Condition]) -> None:
        self.children = children

    def evaluate(self, facts: dict, failures: list[str]) -> bool:
        return all(child.evaluate(facts, failures) for child in self.children)

    def describe(self) -> str:
        return " 且 ".join(child.describe() for child in self.children)

    def referenced_codes(self) -> set[str]:
        result: set[str] = set()
        for child in self.children:
            result |= child.referenced_codes()
        return result


class AnyCondition(Condition):
    def __init__(self, children: list[Condition]) -> None:
        self.children = children

    def evaluate(self, facts: dict, failures: list[str]) -> bool:
        local: list[str] = []
        for child in self.children:
            if child.evaluate(facts, local):
                return True
        failures.extend(local)
        return False

    def describe(self) -> str:
        return " 或 ".join(f"({child.describe()})" for child in self.children)

    def referenced_codes(self) -> set[str]:
        result: set[str] = set()
        for child in self.children:
            result |= child.referenced_codes()
        return result


class NotCondition(Condition):
    def __init__(self, child: Condition) -> None:
        self.child = child

    def evaluate(self, facts: dict, failures: list[str]) -> bool:
        local: list[str] = []
        if self.child.evaluate(facts, local):
            failures.append(f"not ({self.child.describe()})")
            return False
        return True

    def describe(self) -> str:
        return f"非 ({self.child.describe()})"

    def referenced_codes(self) -> set[str]:
        return self.child.referenced_codes()


def parse_condition(node: dict, depth: int = 0, counter: list[int] | None = None) -> Condition:
    if counter is None:
        counter = [0]
    counter[0] += 1
    if depth > MAX_DEPTH:
        raise ValueError("condition tree is too deep")
    if counter[0] > MAX_NODES:
        raise ValueError("condition tree has too many nodes")
    if not isinstance(node, dict):
        raise ValueError("condition node must be an object")
    keys = set(node.keys())
    if "all" in keys:
        if keys - {"all"}:
            raise ValueError("all node has extra keys")
        children = node["all"]
        if not isinstance(children, list) or not children:
            raise ValueError("all requires a non-empty list")
        return AllCondition(
            [parse_condition(child, depth + 1, counter) for child in children]
        )
    if "any" in keys:
        if keys - {"any"}:
            raise ValueError("any node has extra keys")
        children = node["any"]
        if not isinstance(children, list) or not children:
            raise ValueError("any requires a non-empty list")
        return AnyCondition(
            [parse_condition(child, depth + 1, counter) for child in children]
        )
    if "not" in keys:
        if keys - {"not"}:
            raise ValueError("not node has extra keys")
        if depth >= 3:
            raise ValueError("not nesting exceeds 3 levels")
        return NotCondition(parse_condition(node["not"], depth + 1, counter))
    if "fact" not in node or "op" not in node:
        raise ValueError("comparison requires fact and op")
    allowed = {"fact", "op", "value", "low", "high", "lowInclusive", "highInclusive"}
    if keys - allowed:
        raise ValueError("comparison has unknown keys")
    fact = node["fact"]
    op = node["op"]
    if not isinstance(fact, str) or not _allowed_path(fact):
        raise ValueError(f"unknown fact path: {fact}")
    if op not in ALLOWED_OPS:
        raise ValueError(f"unknown operator: {op}")
    if op == "between":
        if not isinstance(node.get("low"), (int, float)) or not isinstance(
            node.get("high"), (int, float)
        ):
            raise ValueError("between requires numeric low/high")
        if node["low"] > node["high"]:
            raise ValueError("between low must be <= high")
    if op != "between" and op != "exists" and "value" not in node:
        raise ValueError(f"operator {op} requires value")
    return Comparison(
        fact=fact,
        op=op,
        value=node.get("value"),
        low=node.get("low"),
        high=node.get("high"),
        low_inclusive=node.get("lowInclusive", True),
        high_inclusive=node.get("highInclusive", True),
    )


def referenced_indicator_codes(condition: Condition) -> set[str]:
    codes = condition.referenced_codes()
    return codes
