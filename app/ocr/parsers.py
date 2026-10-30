from __future__ import annotations

from app.ocr.blocks import ParsedRow, TextBlock
from app.ocr.parse_a import parse as parse_a
from app.ocr.parse_b import parse as parse_b
from app.ocr.parse_c import parse as parse_c


def parse_blocks(blocks: list[TextBlock], layout: str) -> list[ParsedRow]:
    if layout == "A":
        rows = parse_a(blocks)
    elif layout == "B":
        rows = parse_b(blocks)
    else:
        rows = parse_c(blocks)
    for index, row in enumerate(rows, start=1):
        row.line_no = index
    return rows
