from __future__ import annotations

from app.ocr.blocks import ParsedRow, TextBlock
from app.ocr.parse_common import cluster_rows, parse_generic, parse_with_columns


def parse(blocks: list[TextBlock]) -> list[ParsedRow]:
    rows = cluster_rows(blocks)
    parsed = parse_with_columns(rows, section_aware=False)
    if parsed:
        return parsed
    return parse_generic(rows, section_aware=False)
