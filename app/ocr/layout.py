from __future__ import annotations

from app.ocr.blocks import TextBlock

HEADER_TOKENS = ("项目", "检查项目", "名称", "结果", "测定值", "单位", "参考范围", "参考值", "提示", "异常")
SECTION_TOKENS = (
    "血常规",
    "肝功能",
    "肾功能",
    "血脂",
    "血糖",
    "尿常规",
    "甲功",
    "甲状腺",
    "生化",
)


def classify(blocks: list[TextBlock], hint: str = "auto") -> tuple[str, float]:
    if hint in {"A", "B", "C"}:
        return hint, 1.0
    text = " ".join(block.text for block in blocks)
    header_hits = sum(1 for token in HEADER_TOKENS if token in text)
    section_hits = sum(1 for token in SECTION_TOKENS if token in text)
    by_page: dict[int, list[TextBlock]] = {}
    for block in blocks:
        by_page.setdefault(block.page, []).append(block)
    multi_cell_rows = 0
    for page_blocks in by_page.values():
        ys = sorted({round((block.bbox[1] + block.bbox[3]) / 2, 1) for block in page_blocks if block.bbox})
        for y in ys:
            row = [
                block
                for block in page_blocks
                if block.bbox and abs((block.bbox[1] + block.bbox[3]) / 2 - y) < 10
            ]
            if len(row) >= 3:
                multi_cell_rows += 1
    if header_hits >= 2 and multi_cell_rows >= 2:
        return "A", 0.92
    if section_hits >= 2:
        return "B", 0.86
    if header_hits >= 3:
        return "B", 0.78
    return "C", 0.7
