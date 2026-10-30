from pathlib import Path

from app.ocr.evaluation import evaluate_cases, load_cases

CASES = Path(__file__).parent / "ocr_eval" / "cases.json"


def test_ocr_dataset_is_three_layouts_by_three_cases():
    cases = load_cases(CASES)
    assert len(cases) == 9
    for layout in ("A", "B", "C"):
        assert sum(1 for case in cases if case["layout"] == layout) == 3


def test_ocr_parser_meets_lite_thresholds():
    metrics = evaluate_cases(load_cases(CASES))
    targets = {
        "A": {"rowF1": 0.90, "valueExact": 0.92, "fieldF1": 0.90},
        "B": {"rowF1": 0.88, "valueExact": 0.90, "fieldF1": 0.90},
        "C": {"rowF1": 0.78, "valueExact": 0.82, "fieldF1": 0.80},
    }
    for layout, target in targets.items():
        stats = metrics["layouts"][layout]
        assert stats["rowF1"] >= target["rowF1"], (layout, stats)
        assert stats["valueExact"] >= target["valueExact"], (layout, stats)
        assert stats["fieldF1"] >= target["fieldF1"], (layout, stats)
