from __future__ import annotations

from dataclasses import asdict, dataclass, field


@dataclass
class TextBlock:
    text: str
    bbox: tuple[float, float, float, float] | None
    confidence: float = 1.0
    page: int = 1

    def as_dict(self) -> dict:
        return asdict(self)


@dataclass
class ParsedRow:
    line_no: int
    raw_name: str
    value: float | None
    value_text: str | None
    unit: str
    ref_lower: float | None
    ref_upper: float | None
    ref_text: str
    flag: str
    page: int
    bbox: list[float] | None
    evidence: str
    confidence: float
    name_confidence: float
    field_confidence: dict[str, float] = field(default_factory=dict)
    section: str | None = None

    def as_dict(self) -> dict:
        return asdict(self)


@dataclass
class OcrExtraction:
    layout_type: str
    layout_confidence: float
    page_count: int
    blocks: list[TextBlock]
    engine_version: str
    warnings: list[str] = field(default_factory=list)
