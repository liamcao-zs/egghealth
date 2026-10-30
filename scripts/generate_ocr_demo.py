"""Generate synthetic OCR demo images and parser fixtures (no real patient data)."""

from __future__ import annotations

import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "demo-data" / "ocr"
CASES_OUT = ROOT / "tests" / "ocr_eval" / "cases.json"
FONT_PATH = Path("C:/Windows/Fonts/msyh.ttc")


def font(size: int):
    if FONT_PATH.exists():
        return ImageFont.truetype(str(FONT_PATH), size)
    return ImageFont.load_default()


def block(text: str, x: int, y: int, confidence: float = 0.95) -> dict:
    return {
        "text": text,
        "bbox": [x, y, x + max(60, len(text) * 14), y + 24],
        "confidence": confidence,
        "page": 1,
    }


A_CASES = {
    "a1": [
        ("空腹血糖", "7.4", "mmol/L", "3.9-6.1"),
        ("甘油三酯", "2.6", "mmol/L", "0.45-1.7"),
        ("丙氨酸氨基转移酶", "52", "U/L", "9-50"),
    ],
    "a2": [
        ("白细胞计数", "6.2", "10^9/L", "3.5-9.5"),
        ("血红蛋白", "148", "g/L", "130-175"),
        ("血小板计数", "230", "10^9/L", "125-350"),
    ],
    "a3": [
        ("总胆固醇", "5.6", "mmol/L", "2.8-5.2"),
        ("低密度脂蛋白胆固醇", "3.8", "mmol/L", "1.5-3.4"),
        ("尿酸", "520", "µmol/L", "208-428"),
    ],
}

B_CASES = {
    "b1": [
        ("血常规", None),
        ("白细胞计数 6.2 10^9/L 3.5-9.5", ["白细胞计数", 6.2, "10^9/L", 3.5, 9.5]),
        ("血红蛋白 148 g/L 130-175", ["血红蛋白", 148.0, "g/L", 130.0, 175.0]),
        ("肝功能", None),
        ("丙氨酸氨基转移酶 52 U/L 9-50 ↑", ["丙氨酸氨基转移酶", 52.0, "U/L", 9.0, 50.0]),
    ],
    "b2": [
        ("肾功能", None),
        ("肌酐 90 µmol/L 57-97", ["肌酐", 90.0, "µmol/L", 57.0, 97.0]),
        ("尿酸 520 µmol/L 208-428 ↑", ["尿酸", 520.0, "µmol/L", 208.0, 428.0]),
        ("血脂", None),
        ("甘油三酯 2.6 mmol/L 0.45-1.7 ↑", ["甘油三酯", 2.6, "mmol/L", 0.45, 1.7]),
        ("低密度脂蛋白胆固醇 3.8 mmol/L 1.5-3.4 ↑", ["低密度脂蛋白胆固醇", 3.8, "mmol/L", 1.5, 3.4]),
    ],
    "b3": [
        ("血常规", None),
        ("血小板计数 230 10^9/L 125-350", ["血小板计数", 230.0, "10^9/L", 125.0, 350.0]),
        ("肝功能", None),
        ("天门冬氨酸氨基转移酶 31 U/L 15-40", ["天门冬氨酸氨基转移酶", 31.0, "U/L", 15.0, 40.0]),
        ("γ-谷氨酰转肽酶 42 U/L 10-60", ["γ-谷氨酰转肽酶", 42.0, "U/L", 10.0, 60.0]),
        ("血糖", None),
        ("空腹血糖 7.4 mmol/L 3.9-6.1 ↑", ["空腹血糖", 7.4, "mmol/L", 3.9, 6.1]),
    ],
}

C_CASES = {
    "c1": [
        ("空腹血糖 7.4 mmol/L 3.9-6.1 ↑", ["空腹血糖", 7.4, "mmol/L", 3.9, 6.1], 0.88),
        ("甘油三酯 2.6 mmol/L <1.7 ↑", ["甘油三酯", 2.6, "mmol/L", None, 1.7], 0.68),
        ("丙氨酸氨基转移酶 52 U/L 9-50 ↑", ["丙氨酸氨基转移酶", 52.0, "U/L", 9.0, 50.0], 0.86),
    ],
    "c2": [
        ("收缩压 152 mmHg 90-139 ↑", ["收缩压", 152.0, "mmHg", 90.0, 139.0], 0.9),
        ("舒张压 95 mmHg 60-89 ↑", ["舒张压", 95.0, "mmHg", 60.0, 89.0], 0.84),
        ("尿酸 520 µmol/L 208-428 ↑", ["尿酸", 520.0, "µmol/L", 208.0, 428.0], 0.72),
    ],
    "c3": [
        ("血红蛋白 108 g/L 115-150 ↓", ["血红蛋白", 108.0, "g/L", 115.0, 150.0], 0.8),
        ("总胆固醇 6.4 mmol/L 2.8-5.2 ↑", ["总胆固醇", 6.4, "mmol/L", 2.8, 5.2], 0.76),
        ("低密度脂蛋白胆固醇 4.0 mmol/L 1.5-3.4 ↑", ["低密度脂蛋白胆固醇", 4.0, "mmol/L", 1.5, 3.4], 0.92),
    ],
}


def expected(name, value, unit, lower, upper):
    return {"rawName": name, "value": value, "unit": unit, "refLower": lower, "refUpper": upper}


def draw_a(path: Path, rows):
    image = Image.new("RGB", (1000, 620), "white")
    draw = ImageDraw.Draw(image)
    draw.text((40, 30), "体检报告（合成演示） A 版式", fill="black", font=font(28))
    headers = [("项目", 40), ("结果", 380), ("单位", 520), ("参考范围", 660), ("提示", 860)]
    y = 100
    for text, x in headers:
        draw.text((x, y), text, fill="black", font=font(22))
    for row_index, (name, value, unit, ref) in enumerate(rows):
        y = 160 + row_index * 70
        for text, x in [(name, 40), (value, 380), (unit, 520), (ref, 660), ("↑", 860)]:
            draw.text((x, y), text, fill="black", font=font(21))
        draw.line((30, y + 36, 960, y + 36), fill="#999999", width=1)
    draw.rectangle((30, 90, 960, 390), outline="#555555", width=1)
    image.save(path)


def draw_b(path: Path, rows):
    image = Image.new("RGB", (1000, 700), "white")
    draw = ImageDraw.Draw(image)
    draw.text((40, 30), "体检报告（合成演示） B 版式", fill="black", font=font(28))
    y = 110
    for text, _ in rows:
        if _ is None:
            draw.text((40, y), text, fill="#333333", font=font(24))
            y += 50
        else:
            draw.text((50, y), text, fill="black", font=font(21))
            y += 42
    image.save(path)


def draw_c(path: Path, rows):
    image = Image.new("RGB", (1000, 700), "#f4f2ed")
    draw = ImageDraw.Draw(image)
    draw.text((50, 40), "体检报告  （手机拍照 / 无框线，合成演示）", fill="#333333", font=font(26))
    draw.text((50, 90), "姓名 陈默    男    38岁    2026-10-12", fill="#555555", font=font(20))
    y = 160
    for text, _, _ in rows:
        draw.text((60, y), text, fill="#111111", font=font(23))
        y += 70
    draw.text((60, y + 20), "提示：本报告为合成演示数据，仅供课程演示", fill="#777777", font=font(18))
    image = image.rotate(-3, expand=True, fillcolor="#f4f2ed")
    image.save(path)


def build_cases():
    cases = []
    for name, rows in A_CASES.items():
        blocks = [
            block("项目", 40, 100),
            block("结果", 380, 100),
            block("单位", 520, 100),
            block("参考范围", 660, 100),
            block("提示", 860, 100),
        ]
        expected_rows = []
        for index, (item, value, unit, ref) in enumerate(rows):
            y = 160 + index * 70
            blocks.extend(
                [
                    block(item, 40, y, 0.96),
                    block(value, 380, y, 0.95),
                    block(unit, 520, y, 0.94),
                    block(ref, 660, y, 0.93),
                    block("↑", 860, y, 0.9),
                ]
            )
            lower, upper = [
                None if part in {"", "—"} else float(part)
                for part in (ref.split("-") + [None])[:2]
            ] if "-" in ref else (None, float(ref.lstrip("<≤")))
            expected_rows.append(expected(item, float(value), unit, lower, upper))
        cases.append(
            {
                "id": name.upper(),
                "layout": "A",
                "image": f"A/{name}.png",
                "blocks": blocks,
                "expected": expected_rows,
            }
        )
    for name, rows in B_CASES.items():
        blocks = []
        expected_rows = []
        y = 110
        for text, spec in rows:
            if spec is None:
                blocks.append(block(text, 40, y, 0.94))
                y += 50
            else:
                blocks.append(block(text, 50, y, 0.9))
                expected_rows.append(expected(*spec))
                y += 42
        cases.append(
            {
                "id": name.upper(),
                "layout": "B",
                "image": f"B/{name}.png",
                "blocks": blocks,
                "expected": expected_rows,
            }
        )
    for name, rows in C_CASES.items():
        blocks = [
            block("体检报告（手机拍照 / 无框线，合成演示）", 50, 40, 0.99),
            block("姓名 陈默 男 38岁 2026-10-12", 50, 90, 0.93),
        ]
        expected_rows = []
        y = 160
        for text, spec, confidence in rows:
            blocks.append(block(text, 60, y, confidence))
            expected_rows.append(expected(*spec))
            y += 70
        cases.append(
            {
                "id": name.upper(),
                "layout": "C",
                "image": f"C/{name}.png",
                "blocks": blocks,
                "expected": expected_rows,
            }
        )
    return cases


def main() -> None:
    for folder, drawer, rows in [
        ("A", draw_a, A_CASES),
        ("B", draw_b, B_CASES),
        ("C", draw_c, C_CASES),
    ]:
        (OUT / folder).mkdir(parents=True, exist_ok=True)
        for name, content in rows.items():
            drawer(OUT / folder / f"{name}.png", content)
    CASES_OUT.parent.mkdir(parents=True, exist_ok=True)
    cases = build_cases()
    CASES_OUT.write_text(json.dumps(cases, ensure_ascii=False, indent=2), encoding="utf-8")
    for case in cases:
        label_path = OUT / case["image"].replace(".png", ".json")
        label_path.write_text(
            json.dumps(
                {
                    "id": case["id"],
                    "layout": case["layout"],
                    "expected": case["expected"],
                    "note": "合成演示标注；不是真实患者报告。",
                },
                ensure_ascii=False,
                indent=2,
            ),
            encoding="utf-8",
        )
    print(f"wrote 9 images, 9 labels and {len(cases)} parser cases")


if __name__ == "__main__":
    main()
