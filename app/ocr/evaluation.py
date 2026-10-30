from __future__ import annotations

import csv
import json
import time
from pathlib import Path

from app.ocr.blocks import TextBlock
from app.ocr.normalize import normalize_name
from app.ocr.parsers import parse_blocks

LAYOUTS = ["A", "B", "C"]
TARGETS = {
    "A": {"rowF1": 0.90, "valueExact": 0.92, "fieldF1": 0.90},
    "B": {"rowF1": 0.88, "valueExact": 0.90, "fieldF1": 0.90},
    "C": {"rowF1": 0.78, "valueExact": 0.82, "fieldF1": 0.80},
}


def _value_equal(left, right) -> bool:
    if left is None or right is None:
        return left is right
    try:
        return abs(float(left) - float(right)) < 1e-6
    except (TypeError, ValueError):
        return str(left) == str(right)


def _range_equal(row, expected) -> bool:
    return _value_equal(row.ref_lower, expected["refLower"]) and _value_equal(
        row.ref_upper, expected["refUpper"]
    )


def evaluate_cases(cases: list[dict]) -> dict:
    per_layout = {
        layout: {
            "cases": 0,
            "expectedRows": 0,
            "parsedRows": 0,
            "correctRows": 0,
            "correctValues": 0,
            "fields": 0,
            "correctFields": 0,
            "reviewRows": 0,
            "errors": [],
            "latencyMs": [],
        }
        for layout in LAYOUTS
    }
    for case in cases:
        layout = case["layout"]
        stats = per_layout[layout]
        stats["cases"] += 1
        blocks = [
            TextBlock(
                text=item["text"],
                bbox=tuple(item["bbox"]) if item.get("bbox") else None,
                confidence=float(item.get("confidence", 1.0)),
                page=int(item.get("page", 1)),
            )
            for item in case["blocks"]
        ]
        started = time.perf_counter()
        rows = parse_blocks(blocks, layout)
        stats["latencyMs"].append((time.perf_counter() - started) * 1000)
        stats["expectedRows"] += len(case["expected"])
        stats["parsedRows"] += len(rows)
        stats["reviewRows"] += sum(1 for row in rows if row.confidence < 0.75)
        used = set()
        for expected in case["expected"]:
            match_index = None
            for index, row in enumerate(rows):
                if index in used:
                    continue
                if normalize_name(row.raw_name) == normalize_name(expected["rawName"]) and _value_equal(
                    row.value, expected["value"]
                ):
                    match_index = index
                    break
            if match_index is None:
                stats["errors"].append(
                    {
                        "caseId": case["id"],
                        "type": "ROW_MISSED",
                        "expected": expected,
                    }
                )
                continue
            used.add(match_index)
            row = rows[match_index]
            stats["correctRows"] += 1
            stats["correctValues"] += 1
            fields = [
                normalize_name(row.raw_name) == normalize_name(expected["rawName"]),
                _value_equal(row.value, expected["value"]),
                (row.unit or "").replace("μ", "µ") == (expected["unit"] or "").replace("μ", "µ"),
                _range_equal(row, expected),
            ]
            stats["fields"] += 4
            stats["correctFields"] += sum(1 for item in fields if item)
            if not all(fields):
                stats["errors"].append(
                    {
                        "caseId": case["id"],
                        "type": "FIELD_MISMATCH",
                        "expected": expected,
                        "parsed": {
                            "rawName": row.raw_name,
                            "value": row.value,
                            "unit": row.unit,
                            "refLower": row.ref_lower,
                            "refUpper": row.ref_upper,
                        },
                    }
                )
        stats["parsedRows"] = stats["parsedRows"]

    summary = {}
    for layout, stats in per_layout.items():
        tp = stats["correctRows"]
        precision = tp / stats["parsedRows"] if stats["parsedRows"] else 0.0
        recall = tp / stats["expectedRows"] if stats["expectedRows"] else 0.0
        row_f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
        summary[layout] = {
            "cases": stats["cases"],
            "expectedRows": stats["expectedRows"],
            "parsedRows": stats["parsedRows"],
            "rowPrecision": round(precision, 4),
            "rowRecall": round(recall, 4),
            "rowF1": round(row_f1, 4),
            "valueExact": round(
                stats["correctValues"] / stats["expectedRows"], 4
            )
            if stats["expectedRows"]
            else 0.0,
            "fieldF1": round(stats["correctFields"] / stats["fields"], 4)
            if stats["fields"]
            else 0.0,
            "reviewRate": round(
                stats["reviewRows"] / stats["parsedRows"], 4
            )
            if stats["parsedRows"]
            else 0.0,
            "avgParserLatencyMs": round(
                sum(stats["latencyMs"]) / len(stats["latencyMs"]), 2
            )
            if stats["latencyMs"]
            else 0.0,
            "targets": TARGETS[layout],
            "errors": stats["errors"],
        }
    return {
        "datasetVersion": "ocr-3x3-parser-v1",
        "sampleCount": len(cases),
        "note": "解析器 fixture 评测，不是 PaddleOCR 真机推理；图像为合成演示，不含真实患者数据。",
        "layouts": summary,
    }


def write_report(metrics: dict, output_dir: str | Path) -> None:
    output = Path(output_dir)
    output.mkdir(parents=True, exist_ok=True)
    compact = {
        key: value
        for key, value in metrics.items()
        if key != "layouts"
    }
    compact["layouts"] = {
        layout: {
            key: value for key, value in stats.items() if key != "errors"
        }
        for layout, stats in metrics["layouts"].items()
    }
    (output / "metrics.json").write_text(
        json.dumps(compact, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    with (output / "errors.csv").open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=["layout", "caseId", "type", "detail"])
        writer.writeheader()
        for layout, stats in metrics["layouts"].items():
            for error in stats["errors"]:
                writer.writerow(
                    {
                        "layout": layout,
                        "caseId": error["caseId"],
                        "type": error["type"],
                        "detail": json.dumps(error, ensure_ascii=False),
                    }
                )


def load_cases(path: str | Path) -> list[dict]:
    return json.loads(Path(path).read_text(encoding="utf-8"))
