from __future__ import annotations

import json
import re
import unicodedata
from dataclasses import dataclass
from difflib import SequenceMatcher

from app.domain.models import Indicator
from app.ocr.blocks import ParsedRow


def normalize_name(value: str) -> str:
    text = unicodedata.normalize("NFKC", value or "").strip().lower()
    text = re.sub(r"\s+", "", text)
    text = re.sub(r"[（(].*?[)）]", "", text)
    text = re.sub(r"(测定|定量|检查|计数)$", "", text)
    text = re.sub(r"[↑↓:：*]", "", text)
    return text


@dataclass
class MatchResult:
    indicator: Indicator | None
    score: float
    candidates: list[dict]


def _lookup(indicator: Indicator) -> list[str]:
    names = [indicator.code, indicator.name]
    try:
        aliases = json.loads(indicator.aliases_json) if indicator.aliases_json else []
    except ValueError:
        aliases = []
    return [normalize_name(item) for item in names + list(aliases) if item]


def match_indicator(
    raw_name: str, unit: str, indicators: list[Indicator]
) -> MatchResult:
    name = normalize_name(raw_name)
    if not name:
        return MatchResult(None, 0.0, [])
    scored: list[tuple[float, Indicator]] = []
    for indicator in indicators:
        best = 0.0
        for candidate in _lookup(indicator):
            if not candidate:
                continue
            if name == candidate:
                best = max(best, 1.0 if candidate == normalize_name(indicator.code) else 0.98)
            elif len(name) >= 3 and len(candidate) >= 3:
                ratio = SequenceMatcher(None, name, candidate).ratio()
                if ratio >= 0.88:
                    best = max(best, ratio * 0.9)
        if best > 0:
            if unit and indicator.default_unit and unit.lower() == indicator.default_unit.lower():
                best = min(1.0, best + 0.02)
            scored.append((best, indicator))
    scored.sort(key=lambda item: (-item[0], item[1].code))
    candidates = [
        {"code": indicator.code, "name": indicator.name, "score": round(score, 3)}
        for score, indicator in scored[:5]
    ]
    if not scored or scored[0][0] < 0.85:
        return MatchResult(None, scored[0][0] if scored else 0.0, candidates)
    if len(scored) > 1 and scored[0][0] - scored[1][0] < 0.03:
        return MatchResult(None, scored[0][0], candidates)
    return MatchResult(scored[0][1], scored[0][0], candidates)


def match_rows(rows: list[ParsedRow], indicators: list[Indicator]) -> list[dict]:
    output = []
    for row in rows:
        match = match_indicator(row.raw_name, row.unit, indicators)
        item = row.as_dict()
        item["indicator_code"] = match.indicator.code if match.indicator else None
        item["indicator_name"] = match.indicator.name if match.indicator else None
        item["match_score"] = round(match.score, 4)
        item["match_candidates"] = match.candidates
        item["needs_review"] = (
            row.confidence < 0.75
            or match.indicator is None
            or (row.unit == "" and row.value is not None)
        )
        output.append(item)
    return output
