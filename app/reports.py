from __future__ import annotations

from pathlib import Path


def mime_from_path(path: str) -> str:
    name = Path(path).name.lower()
    if name.endswith(".pdf.enc") or name.endswith(".pdf"):
        return "application/pdf"
    if name.endswith(".png.enc") or name.endswith(".png"):
        return "image/png"
    return "image/jpeg"
