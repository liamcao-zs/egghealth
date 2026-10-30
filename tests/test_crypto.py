import base64

import pytest

from app.core.config import Settings
from app.core.crypto import CryptoError, decrypt_text, encrypt_text


def test_encrypt_roundtrip():
    token = encrypt_text("空腹血糖 7.4")
    assert token.startswith("v1:")
    assert "7.4" not in token
    assert decrypt_text(token) == "空腹血糖 7.4"


def test_tampered_ciphertext_is_rejected():
    token = encrypt_text("7.4")
    prefix, body = token.split(":", 1)
    raw = bytearray(base64.urlsafe_b64decode(body))
    raw[-1] ^= 0x01
    broken = prefix + ":" + base64.urlsafe_b64encode(bytes(raw)).decode()
    with pytest.raises(CryptoError):
        decrypt_text(broken)


def test_missing_crypto_key_fails_fast():
    settings = Settings(app_crypto_key="", jwt_secret="x" * 48)
    with pytest.raises(ValueError, match="APP_CRYPTO_KEY"):
        settings.assert_ready()
