from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from app.agents.evaluation import evaluate_cases, load_cases, write_report


def main() -> None:
    cases = load_cases(ROOT / "tests" / "eval" / "agent_cases.json")
    metrics = evaluate_cases(cases)
    write_report(metrics, ROOT / "eval-output" / "agent-eval")
    print(
        f"cases={metrics['sampleCount']} accuracy={metrics['accuracy']} "
        f"macroF1={metrics['macroF1']} seeDoctorRecall={metrics['seeDoctorRecall']} "
        f"falseReassurance={metrics['falseReassurance']}"
    )


if __name__ == "__main__":
    main()
