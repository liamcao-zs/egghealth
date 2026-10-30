from __future__ import annotations

import base64
import binascii
import os

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from sqlalchemy import Text
from sqlalchemy.types import TypeDecorator

from app.core.config import get_settings

PREFIX = "v1:"
AAD = b"healthtrace-lite-v1"


class CryptoError(ValueError):
    pass


def _key() -> bytes:
    return get_settings().crypto_key_bytes


def encrypt_bytes(plain: bytes) -> str:
    nonce = os.urandom(12)
    ciphertext = AESGCM(_key()).encrypt(nonce, plain, AAD)
    return PREFIX + base64.urlsafe_b64encode(nonce + ciphertext).decode("ascii")


def decrypt_bytes(token: str) -> bytes:
    if not token.startswith(PREFIX):
        raise CryptoError("unsupported ciphertext format")
    try:
        raw = base64.urlsafe_b64decode(token[len(PREFIX) :].encode("ascii"))
    except (binascii.Error, ValueError) as exc:
        raise CryptoError("invalid ciphertext encoding") from exc
    if len(raw) < 12 + 16:
        raise CryptoError("invalid ciphertext length")
    nonce, ciphertext = raw[:12], raw[12:]
    try:
        return AESGCM(_key()).decrypt(nonce, ciphertext, AAD)
    except InvalidTag as exc:
        raise CryptoError("ciphertext authentication failed") from exc


def encrypt_text(value: str) -> str:
    return encrypt_bytes(value.encode("utf-8"))


def decrypt_text(token: str) -> str:
    return decrypt_bytes(token).decode("utf-8")


class EncryptedText(TypeDecorator):
    """AES-GCM at rest for PII and health values; transparent to services."""

    impl = Text
    cache_ok = True

    def process_bind_param(self, value, dialect):
        if value is None:
            return None
        return encrypt_text(str(value))

    def process_result_value(self, value, dialect):
        if value is None:
            return None
        return decrypt_text(value)
