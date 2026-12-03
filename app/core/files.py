from __future__ import annotations

import hashlib
import uuid
from pathlib import Path

from app.core.config import get_settings
from app.core.crypto import decrypt_bytes, encrypt_bytes
from app.core.errors import DomainError


def _root() -> Path:
    return Path(get_settings().upload_dir).resolve()


def _safe_path(relative: str) -> Path:
    root = _root()
    path = (Path(get_settings().database_path).parent / relative).resolve()
    try:
        path.relative_to(root)
    except ValueError as exc:
        raise DomainError("FILE_NOT_FOUND", "原文件不存在。", 404) from exc
    return path


def save_encrypted(
    data: bytes, suffix: str = ".bin", original_name: str | None = None
) -> tuple[str, str, int]:
    """Returns (relative_path, sha256, size). Original name is never used on disk."""
    root = _root()
    root.mkdir(parents=True, exist_ok=True)
    safe_suffix = "".join(ch for ch in suffix if ch.isalnum() or ch == ".")[:10] or ".bin"
    filename = f"{uuid.uuid4().hex}{safe_suffix}.enc"
    path = root / filename
    path.write_text(encrypt_bytes(data), encoding="ascii")
    # The stored path is relative to the data dir. Resolve that base first:
    # DATABASE_PATH is relative locally but the upload root resolves to an
    # absolute path (e.g. /app/data/uploads in Docker), so mixing the two
    # raises ValueError under relative_to().
    base = Path(get_settings().database_path).parent.resolve()
    relative = path.relative_to(base).as_posix()
    return relative, hashlib.sha256(data).hexdigest(), len(data)


def read_encrypted(relative: str) -> bytes:
    path = _safe_path(relative)
    if not path.is_file():
        raise DomainError("FILE_NOT_FOUND", "原文件不存在。", 404)
    return decrypt_bytes(path.read_text(encoding="ascii"))


def delete_encrypted(relative: str | None) -> None:
    if not relative:
        return
    try:
        path = _safe_path(relative)
    except DomainError:
        return
    path.unlink(missing_ok=True)
