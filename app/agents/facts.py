from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass, field
from datetime import date, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.domain.models import FamilyMember, Indicator, Report, ReportMetric
from app.domain.values import (
    ReferenceInterval,
    age_at,
    flag_for,
    normalize_unit,
)
from app.domain.risk import RiskLevel


@dataclass
class MetricFacts:
    metric_id: str
    indicator_id: str
    code: str
    name: str
    category: str
    value: float | None
    value_text: str | None
    unit: str
    unit_uncertain: bool
    ref: ReferenceInterval | None
    flag: str
    ocr_confidence: float | None
    corrected: bool
    page: int | None
    evidence: str | None
    reliable: bool = True


@dataclass
class HistoryFacts:
    count: int = 0
    last: float | None = None
    last_date: str | None = None
    delta: float | None = None
    consecutive_above: int = 0
    consecutive_below: int = 0
    trend: str = "UNKNOWN"
    window_days: int = 365
    distinct_reports: int = 0


@dataclass
class DataQuality:
    completeness: float = 0.0
    unit_present: bool = True
    range_present: bool = True
    low_confidence_count: int = 0
    duplicate_conflicts: int = 0
    unit_missing: int = 0
    range_missing: int = 0
    unit_uncertain_count: int = 0


@dataclass
class FactSet:
    member: dict
    report: dict
    metrics: dict[str, MetricFacts]
    history: dict[str, HistoryFacts]
    data: DataQuality
    duplicate_codes: set[str] = field(default_factory=set)
    history_reports: int = 0

    def as_dict(self, metric: MetricFacts | None = None) -> dict:
        metrics_map = {
            code: {
                "value": item.value,
                "flag": item.flag,
                "unit": item.unit,
                "unitUncertain": item.unit_uncertain,
                "ref": {
                    "lower": item.ref.lower if item.ref else None,
                    "upper": item.ref.upper if item.ref else None,
                    "present": item.ref is not None,
                },
            }
            for code, item in self.metrics.items()
        }
        history_map = {
            code: {
                "count": item.count,
                "last": item.last,
                "lastDate": item.last_date,
                "delta": item.delta,
                "consecutiveAbove": item.consecutive_above,
                "consecutiveBelow": item.consecutive_below,
                "trend": item.trend,
                "windowDays": item.window_days,
            }
            for code, item in self.history.items()
        }
        data = {
            "completeness": self.data.completeness,
            "unitPresent": self.data.unit_present,
            "rangePresent": self.data.range_present,
            "lowConfidenceCount": self.data.low_confidence_count,
            "duplicateConflicts": self.data.duplicate_conflicts,
            "unitMissing": self.data.unit_missing,
            "rangeMissing": self.data.range_missing,
            "unitUncertainCount": self.data.unit_uncertain_count,
        }
        result = {
            "member": self.member,
            "report": self.report,
            "metrics": metrics_map,
            "history": history_map,
            "data": data,
        }
        if metric is not None:
            result.update(
                {
                    "indicator": {
                        "code": metric.code,
                        "name": metric.name,
                        "category": metric.category,
                    },
                    "value": {
                        "number": metric.value,
                        "text": metric.value_text,
                        "unit": metric.unit,
                        "unitUncertain": metric.unit_uncertain,
                        "ratioUpper": (
                            metric.value / metric.ref.upper
                            if metric.value is not None
                            and metric.ref is not None
                            and metric.ref.upper
                            else None
                        ),
                    },
                    "ref": {
                        "lower": metric.ref.lower if metric.ref else None,
                        "upper": metric.ref.upper if metric.ref else None,
                        "present": metric.ref is not None,
                    },
                    "metric": {
                        "ocrConfidence": metric.ocr_confidence,
                        "corrected": metric.corrected,
                    },
                }
            )
        return result

    def fingerprint(self) -> str:
        payload = self.as_dict()
        payload["historyReports"] = self.history_reports
        canonical = json.dumps(payload, ensure_ascii=False, sort_keys=True, default=str)
        return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


class FactBuilder:
    def __init__(self, db: Session) -> None:
        self.db = db

    @staticmethod
    def _parse_value(metric: ReportMetric) -> tuple[float | None, str | None]:
        try:
            return float(metric.value_enc), None
        except (TypeError, ValueError):
            return None, metric.value_enc

    def build(self, report: Report, member: FamilyMember) -> FactSet:
        current: dict[str, list[ReportMetric]] = {}
        for metric in report.metrics:
            current.setdefault(metric.indicator.code, []).append(metric)

        duplicate_codes: set[str] = set()
        metrics: dict[str, MetricFacts] = {}
        for code, rows in current.items():
            values = {row.value_enc for row in rows}
            duplicate = len(values) > 1
            if duplicate:
                duplicate_codes.add(code)
            row = rows[0]
            indicator = row.indicator
            number, text = self._parse_value(row)
            unit = row.unit or indicator.default_unit or ""
            uncertain = bool(
                unit
                and indicator.default_unit
                and normalize_unit(unit).lower() != normalize_unit(indicator.default_unit).lower()
            )
            ref = None
            if row.ref_lower is not None or row.ref_upper is not None:
                ref = ReferenceInterval(
                    lower=row.ref_lower,
                    upper=row.ref_upper,
                    unit=unit,
                )
            metrics[code] = MetricFacts(
                metric_id=row.id,
                indicator_id=indicator.id,
                code=code,
                name=indicator.name,
                category=indicator.category,
                value=number,
                value_text=text,
                unit=unit,
                unit_uncertain=uncertain,
                ref=ref,
                flag=row.flag_override
                or flag_for(
                    number,
                    text,
                    row.ref_lower,
                    row.ref_upper,
                ),
                ocr_confidence=row.ocr_confidence,
                corrected=bool(row.corrected),
                page=row.source_page,
                evidence=row.evidence_enc,
                reliable=not duplicate and not uncertain,
            )

        previous_reports = list(
            self.db.scalars(
                select(Report)
                .where(
                    Report.member_id == member.id,
                    Report.status == "CONFIRMED",
                    Report.exam_date < report.exam_date,
                )
                .order_by(Report.exam_date.desc())
            )
        )
        history: dict[str, HistoryFacts] = {}
        if current:
            codes = list(current.keys())
            rows = list(
                self.db.execute(
                    select(ReportMetric, Report, Indicator)
                    .join(Report, Report.id == ReportMetric.report_id)
                    .join(Indicator, Indicator.id == ReportMetric.indicator_id)
                    .where(
                        Report.member_id == member.id,
                        Report.status == "CONFIRMED",
                        Report.exam_date < report.exam_date,
                        Indicator.code.in_(codes),
                    )
                    .order_by(Report.exam_date.desc())
                )
            )
            by_code: dict[str, list[dict]] = {code: [] for code in codes}
            for metric, prior_report, indicator in rows:
                number, _ = self._parse_value(metric)
                if number is None:
                    continue
                by_code[indicator.code].append(
                    {
                        "date": prior_report.exam_date,
                        "value": number,
                        "flag": metric.flag_override
                        or flag_for(number, None, metric.ref_lower, metric.ref_upper),
                    }
                )
            for code in codes:
                prior = sorted(by_code.get(code, []), key=lambda item: item["date"], reverse=True)
                current_metric = metrics[code]
                if current_metric.value is None:
                    history[code] = HistoryFacts(count=len(prior), distinct_reports=len(previous_reports))
                    continue
                chain = [
                    {
                        "date": report.exam_date,
                        "value": current_metric.value,
                        "flag": current_metric.flag,
                    }
                ] + prior
                last = prior[0] if prior else None
                above = 0
                below = 0
                for point in chain:
                    if point["flag"] == "H":
                        above += 1
                    else:
                        break
                for point in chain:
                    if point["flag"] == "L":
                        below += 1
                    else:
                        break
                trend = "UNKNOWN"
                if len(chain) >= 2:
                    if chain[0]["value"] > chain[1]["value"]:
                        trend = "RISING"
                    elif chain[0]["value"] < chain[1]["value"]:
                        trend = "FALLING"
                    else:
                        trend = "STABLE"
                history[code] = HistoryFacts(
                    count=len(prior),
                    last=last["value"] if last else None,
                    last_date=last["date"] if last else None,
                    delta=(
                        current_metric.value - last["value"]
                        if last and current_metric.value is not None
                        else None
                    ),
                    consecutive_above=above,
                    consecutive_below=below,
                    trend=trend,
                    window_days=365,
                    distinct_reports=len(previous_reports),
                )

        total = len(report.metrics)
        complete = 0
        unit_missing = 0
        range_missing = 0
        low_confidence = 0
        unit_uncertain_count = sum(
            1 for metric in metrics.values() if metric.unit_uncertain
        )
        for metric in report.metrics:
            number, text = self._parse_value(metric)
            unit = metric.unit or metric.indicator.default_unit or ""
            has_ref = metric.ref_lower is not None or metric.ref_upper is not None
            if metric.indicator.value_type == "TEXT":
                if text:
                    complete += 1
            else:
                if unit:
                    pass
                else:
                    unit_missing += 1
                if not has_ref:
                    range_missing += 1
                if number is not None and unit and has_ref:
                    complete += 1
            if metric.ocr_confidence is not None and metric.ocr_confidence < 0.75:
                low_confidence += 1
        quality = DataQuality(
            completeness=round(complete / total, 4) if total else 0.0,
            unit_present=unit_missing == 0,
            range_present=range_missing == 0,
            low_confidence_count=low_confidence,
            duplicate_conflicts=len(duplicate_codes),
            unit_missing=unit_missing,
            range_missing=range_missing,
            unit_uncertain_count=unit_uncertain_count,
        )

        height = _float(member.height_cm_enc)
        weight = _float(member.weight_kg_enc)
        bmi = round(weight / ((height / 100) ** 2), 2) if height and weight else None
        member_facts = {
            "id": member.id,
            "sex": member.sex,
            "age": age_at(member.birth_year, report.exam_date),
            "birthYear": member.birth_year,
            "pregnancy": member.pregnancy_status == "PREGNANT",
            "pregnancyStatus": member.pregnancy_status,
            "bmi": bmi,
        }
        report_facts = {
            "id": report.id,
            "examDate": report.exam_date,
            "source": report.source,
        }
        return FactSet(
            member=member_facts,
            report=report_facts,
            metrics=metrics,
            history=history,
            data=quality,
            duplicate_codes=duplicate_codes,
            history_reports=len(previous_reports),
        )


def _float(value: str | None) -> float | None:
    try:
        return float(value) if value not in (None, "") else None
    except (TypeError, ValueError):
        return None
