from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from app.ocr.evaluation import evaluate_cases, load_cases, write_report


def main() -> None:
    cases = load_cases(ROOT / "tests" / "ocr_eval" / "cases.json")
    metrics = evaluate_cases(cases)
    write_report(metrics, ROOT / "eval-output" / "ocr-eval")
    for layout, stats in metrics["layouts"].items():
        print(
            f"{layout}: rows={stats['parsedRows']}/{stats['expectedRows']} "
            f"rowF1={stats['rowF1']} valueExact={stats['valueExact']} "
            f"fieldF1={stats['fieldF1']}"
        )


if __name__ == "__main__":
    main()
