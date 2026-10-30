from __future__ import annotations

from dataclasses import dataclass

from app.agents.facts import FactSet


@dataclass
class ConfidenceResult:
    value: float
    components: dict[str, float]
    needs_review: bool


class ConfidenceCalculator:
    def calculate(
        self, facts: FactSet, *, covered_codes: set[str], matched_codes: set[str]
    ) -> ConfidenceResult:
        metrics = list(facts.metrics.values())
        numeric = [
            metric
            for metric in metrics
            if metric.value is not None or metric.value_text is not None
        ]
        completeness = facts.data.completeness
        confidences = [
            metric.ocr_confidence if metric.ocr_confidence is not None else 1.0
            for metric in numeric
        ]
        ocr_quality = (
            round(sum(confidences) / len(confidences), 4) if confidences else 1.0
        )
        covered = 0
        for metric in numeric:
            if metric.code in covered_codes or metric.code in matched_codes:
                covered += 1
        rule_coverage = round(covered / len(numeric), 4) if numeric else 0.0
        specificity_values = [0.8 if metric.ref is not None else 0.3 for metric in metrics]
        range_specificity = (
            round(sum(specificity_values) / len(specificity_values), 4)
            if specificity_values
            else 0.3
        )
        if facts.history_reports >= 2:
            history_availability = 1.0
        elif facts.history_reports == 1:
            history_availability = 0.6
        else:
            history_availability = 0.3
        value = (
            0.30 * completeness
            + 0.20 * ocr_quality
            + 0.20 * rule_coverage
            + 0.15 * range_specificity
            + 0.15 * history_availability
        )
        value = round(max(0.0, min(1.0, value)), 4)
        components = {
            "completeness": round(completeness, 4),
            "ocrQuality": round(ocr_quality, 4),
            "ruleCoverage": rule_coverage,
            "rangeSpecificity": range_specificity,
            "historyAvailability": history_availability,
        }
        needs_review = (
            facts.data.low_confidence_count > 0
            or facts.data.unit_missing > 0
            or facts.data.range_missing > 0
            or facts.data.duplicate_conflicts > 0
            or value < 0.65
        )
        return ConfidenceResult(
            value=value, components=components, needs_review=needs_review
        )
