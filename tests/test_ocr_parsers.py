from app.ocr.blocks import TextBlock
from app.ocr.layout import classify
from app.ocr.parse_a import parse as parse_a
from app.ocr.parse_b import parse as parse_b
from app.ocr.parse_c import parse as parse_c


def block(text, x, y, w=60, h=20, conf=0.95, page=1):
    return TextBlock(text=text, bbox=(x, y, x + w, y + h), confidence=conf, page=page)


def test_layout_a_parses_grid_table():
    blocks = [
        block("项目", 10, 100),
        block("结果", 200, 100),
        block("单位", 300, 100),
        block("参考范围", 380, 100),
        block("提示", 500, 100),
        block("空腹血糖", 10, 140),
        block("7.4", 200, 140),
        block("mmol/L", 300, 140),
        block("3.9-6.1", 380, 140),
        block("↑", 500, 140),
        block("总胆固醇", 10, 180),
        block("5.6", 200, 180),
        block("mmol/L", 300, 180),
        block("<5.2", 380, 180),
        block("丙氨酸氨基转移酶", 10, 220),
        block("52", 200, 220),
        block("U/L", 300, 220),
        block("9-50", 380, 220),
    ]
    assert classify(blocks)[0] == "A"
    rows = parse_a(blocks)
    assert len(rows) == 3
    glucose = rows[0]
    assert glucose.raw_name == "空腹血糖"
    assert glucose.value == 7.4
    assert glucose.unit == "mmol/L"
    assert glucose.ref_lower == 3.9
    assert glucose.ref_upper == 6.1
    assert glucose.flag == "H"
    assert rows[1].ref_upper == 5.2
    assert rows[2].value == 52


def test_layout_b_parses_sectioned_table():
    blocks = [
        block("血常规", 10, 80, 100),
        block("白细胞计数 6.2 10^9/L 3.5-9.5", 10, 120, 500),
        block("血红蛋白 148 g/L 130-175", 10, 160, 500),
        block("肝功能", 10, 210, 100),
        block("丙氨酸氨基转移酶 52 U/L 9-50 ↑", 10, 250, 500),
    ]
    assert classify(blocks)[0] == "B"
    rows = parse_b(blocks)
    assert [row.raw_name for row in rows] == ["白细胞计数", "血红蛋白", "丙氨酸氨基转移酶"]
    assert rows[0].value == 6.2
    assert rows[0].unit == "10^9/L"
    assert rows[1].ref_lower == 130
    assert rows[2].flag == "H"


def test_layout_c_parses_unframed_photo_text():
    blocks = [
        block("空腹血糖 7.4 mmol/L 3.9-6.1 ↑", 20, 120, 500),
        block("甘油三酯 2.6 mmol/L <1.7 ↑", 20, 160, 500),
        block("尿蛋白 阴性", 20, 200, 500),
    ]
    assert classify(blocks)[0] == "C"
    rows = parse_c(blocks)
    assert len(rows) == 3
    assert rows[0].raw_name == "空腹血糖"
    assert rows[0].value == 7.4
    assert rows[1].ref_upper == 1.7
    assert rows[2].value_text == "阴性"
