from pathlib import Path

from app.agents.evaluation import evaluate_cases, load_cases

CASES = Path(__file__).parent / "eval" / "agent_cases.json"


def test_agent_eval_dataset_has_eighty_cases():
    cases = load_cases(CASES)
    assert len(cases) == 80
    counts = {}
    for case in cases:
        counts[case["expected"]] = counts.get(case["expected"], 0) + 1
    assert counts == {
        "NORMAL": 20,
        "ATTENTION": 20,
        "REVISIT": 20,
        "SEE_DOCTOR": 20,
    }


def test_agent_eval_meets_lite_thresholds():
    metrics = evaluate_cases(load_cases(CASES))
    assert metrics["accuracy"] >= 0.85
    assert metrics["macroF1"] >= 0.85
    assert metrics["seeDoctorRecall"] == 1.0
    assert metrics["falseReassurance"] == 0
