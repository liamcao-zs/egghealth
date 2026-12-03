from __future__ import annotations

import re
import unicodedata

from app.domain.values import flag_for
from app.ocr.blocks import ParsedRow, TextBlock

UNIT_RE = re.compile(
    r"(?:10\s*\^?\s*(?:9|12)\s*/\s*L|mL/min/1\.73m²|mL/min/1\.73m2|"
    r"mmol/L|µmol/L|μmol/L|umol/L|nmol/L|pmol/L|mg/dL|g/dL|g/L|"
    r"U/L|IU/L|mIU/L|mmHg|kg/m²|kg/m2|%|fL|pg)",
    re.IGNORECASE,
)
RANGE_RE = re.compile(
    r"(?<![\d.])(\d+(?:\.\d+)?)\s*[-~—–]\s*(\d+(?:\.\d+)?)(?![\d.])"
)
UPPER_RE = re.compile(r"(?:<|≤|＜)\s*(\d+(?:\.\d+)?)")
LOWER_RE = re.compile(r"(?:>|≥|＞)\s*(\d+(?:\.\d+)?)")
NUMBER_RE = re.compile(r"-?\d+(?:\.\d+)?")
ARROW_RE = re.compile(r"↑|↓|偏高|偏低|异常|H(?![A-Za-z])|L(?![A-Za-z])")
NEGATIVE = {"阴性", "negative", "-", "正常", "未见异常"}
POSITIVE = {"阳性", "positive", "+", "++", "+++", "±", "异常"}

SECTION_MAP = {
    "血常规": "BLOOD",
    "肝功能": "LIVER",
    "肾功能": "RENAL",
    "血脂": "LIPID",
    "血糖": "GLUCOSE",
    "尿常规": "URINE",
    "甲功": "OTHER",
    "甲状腺": "OTHER",
    "生化": "OTHER",
}

HEADER_FIELDS = {
    "项目": "name",
    "检查项目": "name",
    "名称": "name",
    "结果": "result",
    "测定值": "result",
    "单位": "unit",
    "参考范围": "range",
    "参考值": "range",
    "提示": "flag",
    "异常": "flag",
    "标志": "flag",
}

SKIP_TOKENS = ("姓名", "性别", "年龄", "体检日期", "报告日期", "体检报告", "仅供参考", "页码")


def normalize_text(text: str) -> str:
    return unicodedata.normalize("NFKC", text).strip()


def _bbox_union(row: list[TextBlock]) -> list[float] | None:
    boxes = [block.bbox for block in row if block.bbox]
    if not boxes:
        return None
    return [
        min(box[0] for box in boxes),
        min(box[1] for box in boxes),
        max(box[2] for box in boxes),
        max(box[3] for box in boxes),
    ]


def cluster_rows(blocks: list[TextBlock]) -> list[list[TextBlock]]:
    ordered = sorted(
        [block for block in blocks if block.text.strip()],
        key=lambda block: (
            block.page,
            (block.bbox[1] + block.bbox[3]) / 2 if block.bbox else 0,
            block.bbox[0] if block.bbox else 0,
        ),
    )
    rows: list[list[TextBlock]] = []
    current: list[TextBlock] = []
    current_y: float | None = None
    current_page = 0
    for block in ordered:
        y = (block.bbox[1] + block.bbox[3]) / 2 if block.bbox else None
        height = (block.bbox[3] - block.bbox[1]) if block.bbox else 20
        tolerance = max(10.0, height * 0.65)
        if (
            current
            and block.page == current_page
            and y is not None
            and current_y is not None
            and abs(y - current_y) <= tolerance
        ):
            current.append(block)
            current_y = (current_y * (len(current) - 1) + y) / len(current)
        else:
            if current:
                rows.append(sorted(current, key=lambda item: item.bbox[0] if item.bbox else 0))
            current = [block]
            current_y = y
            current_page = block.page
    if current:
        rows.append(sorted(current, key=lambda item: item.bbox[0] if item.bbox else 0))
    return rows


def _section_for(text: str) -> str | None:
    for token, category in SECTION_MAP.items():
        if token in text:
            return category
    return None


def _range_from_text(text: str) -> tuple[float | None, float | None, str]:
    match = RANGE_RE.search(text)
    if match:
        lower = float(match.group(1))
        upper = float(match.group(2))
        if lower > upper:
            lower, upper = upper, lower
        return lower, upper, f"{match.group(1)}-{match.group(2)}"
    match = UPPER_RE.search(text)
    if match:
        return None, float(match.group(1)), f"≤{match.group(1)}"
    match = LOWER_RE.search(text)
    if match:
        return float(match.group(1)), None, f"≥{match.group(1)}"
    return None, None, ""


def _parse_result(text: str) -> tuple[float | None, str | None, bool]:
    text = text.strip()
    if not text:
        return None, None, False
    if text in NEGATIVE or text in POSITIVE or text.lower() in NEGATIVE:
        return None, text, True
    if text.startswith("<") or text.startswith(">") or text.startswith("≤") or text.startswith("≥"):
        return None, text, True
    match = NUMBER_RE.search(text)
    if not match:
        return None, text, True
    return float(match.group(0)), None, False


def _name_from_text(text: str) -> str:
    cleaned = re.sub(r"^\s*\d+[.、]\s*", "", normalize_text(text))
    tokens = cleaned.split()
    name_tokens: list[str] = []
    for token in tokens:
        if UNIT_RE.fullmatch(token) or RANGE_RE.fullmatch(token):
            break
        if NUMBER_RE.fullmatch(token) or ARROW_RE.fullmatch(token):
            break
        if token in NEGATIVE or token in POSITIVE:
            break
        if token in HEADER_FIELDS or any(skip in token for skip in SKIP_TOKENS):
            continue
        name_tokens.append(token)
    name = " ".join(name_tokens).strip(" :：")
    if name:
        # why: 部分版式（如 B/C）PaddleOCR 会把「名称 数值 单位 区间」合并成
        # 一个无空格文本块；这里在第一个数字或箭头处截断，保留指标名。
        cut = re.search(r"\d|↑|↓|<|>|≤|≥", name)
        if cut and cut.start() >= 2:
            name = name[: cut.start()].strip(" :：")
        return name
    prefix = NUMBER_RE.split(cleaned, maxsplit=1)[0]
    return prefix.strip(" :：")


def _flag_from_hint(hint: str) -> str | None:
    tokens = [token.strip().upper() for token in re.split(r"[\s,，;；|]+", hint) if token.strip()]
    if any("↑" in token or "偏高" in token or "异常" in token for token in tokens) or "H" in tokens:
        return "H"
    if any("↓" in token or "偏低" in token for token in tokens) or "L" in tokens:
        return "L"
    return None


def build_row(
    *,
    line_no: int,
    name: str,
    result: str,
    unit: str,
    ref: str,
    flag_hint: str,
    evidence: str,
    blocks: list[TextBlock],
    section: str | None,
) -> ParsedRow | None:
    name = normalize_text(name).strip(" :：")
    if not name or len(name) < 2:
        return None
    if any(skip in name for skip in SKIP_TOKENS):
        return None
    if name in HEADER_FIELDS:
        return None
    lower, upper, parsed_ref = _range_from_text(ref or evidence)
    if unit:
        unit_match = UNIT_RE.search(unit)
        unit = unit_match.group(0) if unit_match else unit.strip()
    else:
        unit_match = UNIT_RE.search(evidence)
        unit = unit_match.group(0) if unit_match else ""
    number, value_text, _ = _parse_result(result or evidence)
    if number is None and not value_text:
        return None
    flag = flag_for(number, value_text, lower, upper)
    hinted = _flag_from_hint(flag_hint)
    if flag == "UNKNOWN" and hinted:
        flag = hinted
    confidence = min([block.confidence for block in blocks] or [0.5])
    return ParsedRow(
        line_no=line_no,
        raw_name=name,
        value=number,
        value_text=value_text,
        unit=unit.replace("umol", "µmol") if unit else "",
        ref_lower=lower,
        ref_upper=upper,
        ref_text=parsed_ref or ref.strip(),
        flag=flag,
        page=blocks[0].page if blocks else 1,
        bbox=_bbox_union(blocks),
        evidence=evidence.strip() or " ".join(block.text for block in blocks),
        confidence=round(confidence, 4),
        name_confidence=round(confidence, 4),
        field_confidence={
            "name": round(confidence, 4),
            "value": round(confidence, 4),
            "unit": round(confidence, 4),
            "range": round(confidence, 4),
        },
        section=section,
    )


def header_columns(rows: list[list[TextBlock]]) -> tuple[int, dict[str, float]] | None:
    for index, row in enumerate(rows):
        fields: dict[str, float] = {}
        for block in row:
            text = normalize_text(block.text)
            for token, field in HEADER_FIELDS.items():
                if token in text and block.bbox:
                    fields.setdefault(field, (block.bbox[0] + block.bbox[2]) / 2)
        if "name" in fields and "result" in fields:
            return index, fields
    return None


def parse_with_columns(
    rows: list[list[TextBlock]], *, section_aware: bool
) -> list[ParsedRow]:
    header = header_columns(rows)
    parsed: list[ParsedRow] = []
    section: str | None = None
    line_no = 0
    if header is None:
        return parsed
    header_index, columns = header
    for row in rows[header_index + 1 :]:
        joined = " ".join(block.text for block in row)
        row_section = _section_for(joined)
        if row_section and len(row) <= 2 and not NUMBER_RE.search(joined):
            section = row_section
            continue
        if any(skip in joined for skip in SKIP_TOKENS):
            continue
        cells: dict[str, list[TextBlock]] = {}
        for block in row:
            if not block.bbox:
                continue
            center = (block.bbox[0] + block.bbox[2]) / 2
            field = min(columns, key=lambda key: abs(columns[key] - center))
            cells.setdefault(field, []).append(block)
        name_text = " ".join(block.text for block in cells.get("name", []))
        result_text = " ".join(block.text for block in cells.get("result", []))
        if not name_text or not result_text:
            continue
        line_no += 1
        parsed_row = build_row(
            line_no=line_no,
            name=name_text,
            result=result_text,
            unit=" ".join(block.text for block in cells.get("unit", [])),
            ref=" ".join(block.text for block in cells.get("range", [])),
            flag_hint=" ".join(block.text for block in cells.get("flag", [])),
            evidence=joined,
            blocks=row,
            section=section if section_aware else (row_section or section),
        )
        if parsed_row:
            parsed.append(parsed_row)
    return parsed


def parse_generic(rows: list[list[TextBlock]], *, section_aware: bool) -> list[ParsedRow]:
    parsed: list[ParsedRow] = []
    section: str | None = None
    line_no = 0
    for row in rows:
        joined = " ".join(block.text for block in row)
        if any(skip in joined for skip in SKIP_TOKENS):
            continue
        row_section = _section_for(joined)
        if row_section and len(row) <= 2 and not NUMBER_RE.search(joined):
            section = row_section
            continue
        if any(token in joined for token in HEADER_FIELDS):
            continue
        name = _name_from_text(joined)
        if not name:
            continue
        normalized = normalize_text(joined)
        name_index = normalized.find(name)
        result_text = (
            normalized[name_index + len(name) :]
            if name_index >= 0
            else normalized
        ).strip()
        line_no += 1
        parsed_row = build_row(
            line_no=line_no,
            name=name,
            result=result_text,
            unit="",
            ref=joined,
            flag_hint=joined,
            evidence=joined,
            blocks=row,
            section=section if section_aware else (row_section or section),
        )
        if parsed_row:
            parsed.append(parsed_row)
    return parsed
