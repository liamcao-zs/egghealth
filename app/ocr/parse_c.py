from __future__ import annotations

from app.ocr.blocks import ParsedRow, TextBlock
from app.ocr.parse_common import cluster_rows, parse_generic


def parse(blocks: list[TextBlock]) -> list[ParsedRow]:
    return parse_generic(cluster_rows(blocks), section_aware=True)
