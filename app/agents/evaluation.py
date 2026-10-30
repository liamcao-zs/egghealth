from __future__ import annotations

import csv
import json
from collections import Counter
from datetime import date
from pathlib import Path

from app.agents.conditions import parse_condition
from app.agents.conflict import ConflictResolver
from app.agents.engine import CompiledRule, RuleEngine
from app.agents.facts import DataQuality, FactSet, HistoryFacts, MetricFacts
from app.domain.risk import RiskLevel
from app.domain.values import ReferenceInterval, flag_for
from app.rules_data import RULES, RULE_VERSION

LABELS = ["NORMAL", "ATTENTION", "REVISIT", "SEE_DOCTOR"]
NAMES = {
    "GLU_FASTING": ("空腹血糖", "GLUCOSE"),
    "SBP": ("收缩压", "VITAL"),
    "DBP": ("舒张压", "VITAL"),
    "TG": ("甘油三酯", "LIPID"),
    "LDL_C": ("低密度脂蛋白胆固醇", "LIPID"),
    "UA": ("尿酸", "RENAL"),
    "ALT": ("丙氨酸氨基转移酶", "LIVER"),
}


def _compiled_rules() -> list[CompiledRule]:
    rules = []
    for item in RULES:
        rules.append(
            CompiledRule(
                rule_id=item["code"],
                version=RULE_VERSION,
                code=item["code"],
                name=item["name"],
                priority=item["priority"],
                severity=item["severity"],
                critical=bool(item["critical"]),
                scope=item.get("scope", "METRIC"),
                condition=parse_condition(item["when"]),
                explain_template=item["explain"],
                action_template=item["action"],
                source_ref=item["source"],
            )
        )
    return rules


def _facts(case: dict) -> FactSet:
    metrics: dict[str, MetricFacts] = {}
    for index, item in enumerate(case["metrics"]):
        name, category = NAMES[item["code"]]
        lower = item.get("refLower")
        upper = item.get("refUpper")
        ref = ReferenceInterval(lower=lower, upper=upper, unit=item["unit"]) if (
            lower is not None or upper is not None
        ) else None
        metrics[item["code"]] = MetricFacts(
            metric_id=f"m{index}",
            indicator_id=f"i-{item['code']}",
            code=item["code"],
            name=name,
            category=category,
            value=item["value"],
            value_text=None,
            unit=item["unit"],
            unit_uncertain=False,
            ref=ref,
            flag=flag_for(item["value"], None, lower, upper),
            ocr_confidence=1.0,
            corrected=False,
            page=None,
            evidence=None,
        )
    history = {}
    for code, values in case.get("history", {}).items():
        history[code] = HistoryFacts(
            count=values.get("count", values.get("consecutiveAbove", 0)),
            last=None,
            last_date=None,
            delta=None,
            consecutive_above=values.get("consecutiveAbove", 0),
            consecutive_below=values.get("consecutiveBelow", 0),
            trend="STABLE",
            window_days=365,
            distinct_reports=2,
        )
    return FactSet(
        member={
            "sex": case.get("sex", "MALE"),
            "age": case.get("age", 40),
            "pregnancy": False,
            "bmi": 23.0,
        },
        report={"id": case["id"], "examDate": "2026-10-12", "source": "SYNTHETIC"},
        metrics=metrics,
        history=history,
        data=DataQuality(
            completeness=1.0,
            unit_present=True,
            range_present=True,
            low_confidence_count=0,
            duplicate_conflicts=0,
            unit_missing=0,
            range_missing=0,
        ),
        duplicate_codes=set(),
        history_reports=2,
    )


def evaluate_cases(cases: list[dict]) -> dict:
    rules = _compiled_rules()
    engine = RuleEngine(rules)
    results = []
    for case in cases:
        fact_set = _facts(case)
        outcome = engine.evaluate(fact_set)
        resolution = ConflictResolver().resolve(outcome.matches)
        predicted = resolution.overall_level
        results.append(
            {
                "id": case["id"],
                "expected": case["expected"],
                "predicted": predicted,
                "rules": sorted({match.rule.code for match in outcome.matches}),
                "description": case.get("description", ""),
            }
        )

    confusion = {expected: Counter() for expected in LABELS}
    for result in results:
        confusion[result["expected"]][result["predicted"]] += 1
    per_class = {}
    f1_values = []
    for label in LABELS:
        tp = confusion[label][label]
        fp = sum(confusion[other][label] for other in LABELS if other != label)
        fn = sum(
            confusion[label][other] for other in LABELS if other != label
        )
        precision = tp / (tp + fp) if tp + fp else 0.0
        recall = tp / (tp + fn) if tp + fn else 0.0
        f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
        per_class[label] = {
            "precision": round(precision, 4),
            "recall": round(recall, 4),
            "f1": round(f1, 4),
            "support": sum(confusion[label].values()),
        }
        f1_values.append(f1)
    correct = sum(1 for result in results if result["expected"] == result["predicted"])
    false_reassurance = sum(
        1
        for result in results
        if result["expected"] in {"REVISIT", "SEE_DOCTOR"}
        and result["predicted"] == "NORMAL"
    )
    return {
        "datasetVersion": "agent-eval-v1",
        "ruleSetVersion": RULE_VERSION,
        "engineVersion": "hta-lite-1.0",
        "generatedAt": date.today().isoformat(),
        "sampleCount": len(results),
        "accuracy": round(correct / len(results), 4) if results else 0.0,
        "macroF1": round(sum(f1_values) / len(f1_values), 4) if f1_values else 0.0,
        "seeDoctorRecall": per_class["SEE_DOCTOR"]["recall"],
        "seeDoctorPrecision": per_class["SEE_DOCTOR"]["precision"],
        "falseReassurance": false_reassurance,
        "perClass": per_class,
        "confusion": {
            expected: {label: confusion[expected][label] for label in LABELS}
            for expected in LABELS
        },
        "results": results,
        "notes": "合成规则一致性评测，不构成临床验证；未使用真实患者数据。",
    }


def load_cases(path: str | Path) -> list[dict]:
    return json.loads(Path(path).read_text(encoding="utf-8"))


def write_report(metrics: dict, output_dir: str | Path) -> None:
    output = Path(output_dir)
    output.mkdir(parents=True, exist_ok=True)
    (output / "metrics.json").write_text(
        json.dumps({key: value for key, value in metrics.items() if key != "results"},
                   ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    labels = LABELS
    lines = ["| 真实\\预测 | " + " | ".join(labels) + " |"]
    lines.append("|---|" + "---|" * len(labels))
    for expected in LABELS:
        row = metrics["confusion"][expected]
        lines.append(
            f"| {expected} | " + " | ".join(str(row[label]) for label in labels) + " |"
        )
    (output / "confusion.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    with (output / "errors.csv").open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(
            handle,
            fieldnames=["caseId", "expected", "predicted", "rules", "description"],
        )
        writer.writeheader()
        for result in metrics["results"]:
            if result["expected"] != result["predicted"]:
                writer.writerow(
                    {
                        "caseId": result["id"],
                        "expected": result["expected"],
                        "predicted": result["predicted"],
                        "rules": ",".join(result["rules"]),
                        "description": result["description"],
                    }
                )
