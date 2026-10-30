"""Generate the deterministic 80-case synthetic agent evaluation set.

Labels follow docs/05 example thresholds and are not clinical ground truth.
No patient data is used.
"""

from __future__ import annotations

import json
from pathlib import Path

REF = {
    "GLU_FASTING": (3.9, 6.1, "mmol/L"),
    "SBP": (90, 139, "mmHg"),
    "DBP": (60, 89, "mmHg"),
    "TG": (0.45, 1.7, "mmol/L"),
    "LDL_C": (1.5, 3.4, "mmol/L"),
    "UA_M": (208, 428, "µmol/L"),
    "UA_F": (155, 357, "µmol/L"),
    "ALT": (9, 50, "U/L"),
}


def metric(code, value, sex="MALE"):
    key = code
    if code == "UA":
        key = "UA_M" if sex == "MALE" else "UA_F"
    low, high, unit = REF[key]
    return {
        "code": code,
        "value": value,
        "unit": unit,
        "refLower": low,
        "refUpper": high,
    }


def main() -> None:
    cases = []

    def add(case_id, expected, description, metrics, sex="MALE", history=None):
        cases.append(
            {
                "id": case_id,
                "expected": expected,
                "description": description,
                "sex": sex,
                "age": 40,
                "metrics": metrics,
                "history": history or {},
            }
        )

    # 20 NORMAL
    for index in range(5):
        add(
            f"N-{index + 1:02d}",
            "NORMAL",
            "空腹血糖在参考区间内",
            [metric("GLU_FASTING", round(4.5 + index * 0.2, 2))],
        )
    for index in range(5):
        add(
            f"N-{index + 6:02d}",
            "NORMAL",
            "血压在参考区间内",
            [
                metric("SBP", 110 + index * 3),
                metric("DBP", 70 + index * 2),
            ],
        )
    for index in range(5):
        add(
            f"N-{index + 11:02d}",
            "NORMAL",
            "血脂在参考区间内",
            [
                metric("TG", round(0.8 + index * 0.12, 2)),
                metric("LDL_C", round(2.1 + index * 0.18, 2)),
            ],
        )
    for index in range(5):
        add(
            f"N-{index + 16:02d}",
            "NORMAL",
            "多项指标均在参考区间内",
            [
                metric("GLU_FASTING", round(4.8 + index * 0.1, 2)),
                metric("SBP", 118 + index * 2),
                metric("TG", round(1.0 + index * 0.1, 2)),
                metric("LDL_C", round(2.3 + index * 0.15, 2)),
            ],
        )

    # 20 ATTENTION
    for index in range(4):
        add(
            f"A-{index + 1:02d}",
            "ATTENTION",
            "空腹血糖处于关注区间",
            [metric("GLU_FASTING", round(6.2 + index * 0.2, 2))],
        )
    for index in range(4):
        add(
            f"A-{index + 5:02d}",
            "ATTENTION",
            "收缩压处于正常高值",
            [metric("SBP", 132 + index * 2)],
        )
    for index in range(3):
        add(
            f"A-{index + 9:02d}",
            "ATTENTION",
            "舒张压处于正常高值",
            [metric("DBP", 86 + index)],
        )
    for index in range(3):
        add(
            f"A-{index + 12:02d}",
            "ATTENTION",
            "甘油三酯偏高",
            [metric("TG", round(1.8 + index * 0.3, 2))],
        )
    for index in range(3):
        add(
            f"A-{index + 15:02d}",
            "ATTENTION",
            "男性尿酸偏高",
            [metric("UA", 430 + index * 20, "MALE")],
            sex="MALE",
        )
    for index in range(3):
        add(
            f"A-{index + 18:02d}",
            "ATTENTION",
            "女性尿酸偏高",
            [metric("UA", 370 + index * 15, "FEMALE")],
            sex="FEMALE",
        )

    # 20 REVISIT
    for index in range(5):
        add(
            f"R-{index + 1:02d}",
            "REVISIT",
            "空腹血糖达到复查阈值",
            [metric("GLU_FASTING", round(7.1 + index * 0.5, 2))],
        )
    for index in range(4):
        add(
            f"R-{index + 6:02d}",
            "REVISIT",
            "收缩压达到复查范围",
            [metric("SBP", 142 + index * 8)],
        )
    for index in range(3):
        add(
            f"R-{index + 10:02d}",
            "REVISIT",
            "舒张压达到复查范围",
            [metric("DBP", 92 + index * 4)],
        )
    for index in range(3):
        add(
            f"R-{index + 13:02d}",
            "REVISIT",
            "LDL-C 偏高",
            [metric("LDL_C", round(3.5 + index * 0.4, 2))],
        )
    for index in range(4):
        add(
            f"R-{index + 16:02d}",
            "REVISIT",
            "代谢风险聚集（血压/血糖/甘油三酯）",
            [
                metric("SBP", 150 + index),
                metric("GLU_FASTING", round(6.5 + index * 0.2, 2)),
                metric("TG", round(2.0 + index * 0.2, 2)),
            ],
        )
    add(
        "R-20",
        "REVISIT",
        "空腹血糖关注区间且连续三次高于上限",
        [metric("GLU_FASTING", 6.5)],
        history={"GLU_FASTING": {"consecutiveAbove": 3}},
    )

    # 20 SEE_DOCTOR
    for index in range(4):
        add(
            f"D-{index + 1:02d}",
            "SEE_DOCTOR",
            "空腹血糖达到危急阈值",
            [metric("GLU_FASTING", round(11.1 + index * 0.5, 2))],
        )
    for index in range(4):
        add(
            f"D-{index + 5:02d}",
            "SEE_DOCTOR",
            "收缩压达到危急阈值",
            [metric("SBP", 180 + index * 4)],
        )
    for index in range(3):
        add(
            f"D-{index + 9:02d}",
            "SEE_DOCTOR",
            "舒张压达到危急阈值",
            [metric("DBP", 110 + index * 4)],
        )
    for index in range(3):
        add(
            f"D-{index + 12:02d}",
            "SEE_DOCTOR",
            "甘油三酯达到就医阈值",
            [metric("TG", round(5.6 + index * 0.4, 2))],
        )
    for index in range(2):
        add(
            f"D-{index + 15:02d}",
            "SEE_DOCTOR",
            "LDL-C 明显升高",
            [metric("LDL_C", round(4.9 + index * 0.3, 2))],
        )
    for index in range(2):
        add(
            f"D-{index + 17:02d}",
            "SEE_DOCTOR",
            "男性尿酸达到就医阈值",
            [metric("UA", 540 + index * 20, "MALE")],
            sex="MALE",
        )
    add(
        "D-19",
        "SEE_DOCTOR",
        "女性尿酸达到就医阈值",
        [metric("UA", 490, "FEMALE")],
        sex="FEMALE",
    )
    add(
        "D-20",
        "SEE_DOCTOR",
        "ALT 超过 5 倍参考上限",
        [metric("ALT", 300)],
    )

    assert len(cases) == 80
    target = Path(__file__).resolve().parents[1] / "tests" / "eval" / "agent_cases.json"
    target.write_text(json.dumps(cases, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"wrote {len(cases)} cases to {target}")


if __name__ == "__main__":
    main()
