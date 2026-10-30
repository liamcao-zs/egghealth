from __future__ import annotations

import base64
import binascii
from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_env: str = "dev"
    app_port: int = 8080
    demo_data: bool = True
    log_level: str = "INFO"

    app_crypto_key: str = ""
    jwt_secret: str = ""
    jwt_ttl_seconds: int = 28800

    database_path: str = "data/healthtrace.db"
    upload_dir: str = "data/uploads"

    ocr_timeout_seconds: int = 60
    max_upload_mb: int = 15
    ocr_max_pages: int = 10
    cors_origin: str = "http://localhost:5173"

    @property
    def crypto_key_bytes(self) -> bytes:
        if not self.app_crypto_key:
            raise ValueError("APP_CRYPTO_KEY is required")
        try:
            key = base64.b64decode(self.app_crypto_key, validate=True)
        except (binascii.Error, ValueError) as exc:
            raise ValueError("APP_CRYPTO_KEY must be valid base64") from exc
        if len(key) != 32:
            raise ValueError("APP_CRYPTO_KEY must decode to exactly 32 bytes")
        return key

    def assert_ready(self) -> None:
        """Fail fast at startup instead of when the first record is written."""
        self.crypto_key_bytes
        if len(self.jwt_secret) < 32:
            raise ValueError("JWT_SECRET must be at least 32 characters")
        Path(self.database_path).parent.mkdir(parents=True, exist_ok=True)
        Path(self.upload_dir).mkdir(parents=True, exist_ok=True)


@lru_cache
def get_settings() -> Settings:
    return Settings()
