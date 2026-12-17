"""
Lentarium — Хэширование паролей (scrypt), токены сессии (HMAC) и cookie (ПР 3).
"""

import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import time
from typing import Optional

# Секретный ключ подписи берется из env SECRET_KEY (или генерируется в памяти)
_RUNTIME_SECRET = os.environ.get("SECRET_KEY") or secrets.token_hex(32)

SESSION_COOKIE_NAME = "lentarium_session"
SESSION_TTL_SECONDS = 60 * 60 * 24 * 7  # 7 дней
EMAIL_REGEX = re.compile(r"^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$")


def hash_password(password: str) -> str:
    """Хэширует пароль алгоритмом scrypt со случайной солью."""
    salt = secrets.token_bytes(16)
    derived = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=16384, r=8, p=1, dklen=32)
    return f"{base64.b64encode(salt).decode('ascii')}:{base64.b64encode(derived).decode('ascii')}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Сравнивает пароль с сохраненным хэшем."""
    try:
        salt_b64, hash_b64 = stored_hash.split(":", 1)
        actual = hashlib.scrypt(
            password.encode("utf-8"),
            salt=base64.b64decode(salt_b64),
            n=16384,
            r=8,
            p=1,
            dklen=32,
        )
        return hmac.compare_digest(actual, base64.b64decode(hash_b64))
    except Exception:
        return False


def _sign(payload_b64: str) -> str:
    return hmac.new(_RUNTIME_SECRET.encode("utf-8"), payload_b64.encode("ascii"), hashlib.sha256).hexdigest()


def create_session_token(user_id: int, email: str) -> str:
    """Создает подписанный токен сессии (payload.signature)."""
    payload = {"uid": user_id, "email": email, "exp": int(time.time()) + SESSION_TTL_SECONDS}
    raw = json.dumps(payload, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    payload_b64 = base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")
    return f"{payload_b64}.{_sign(payload_b64)}"


def verify_session_token(token: Optional[str]) -> Optional[dict]:
    """Проверяет подпись и срок действия токена сессии."""
    if not token or "." not in token:
        return None
    try:
        payload_b64, sig = token.split(".", 1)
        if not hmac.compare_digest(sig, _sign(payload_b64)):
            return None
        padding = "=" * (-len(payload_b64) % 4)
        payload = json.loads(base64.urlsafe_b64decode(payload_b64 + padding).decode("utf-8"))
        return payload if int(payload.get("exp", 0)) >= int(time.time()) else None
    except Exception:
        return None


def is_valid_email(email: str) -> bool:
    return bool(EMAIL_REGEX.match(email.strip()))


def build_session_cookie_header(token: str, is_https: bool, max_age: int = SESSION_TTL_SECONDS) -> str:
    """Формирует заголовок Set-Cookie с флагом HttpOnly."""
    parts = [f"{SESSION_COOKIE_NAME}={token}", "Path=/", f"Max-Age={max_age}", "HttpOnly"]
    if is_https:
        parts.extend(["Secure", "SameSite=None", "Partitioned"])
    else:
        parts.append("SameSite=Lax")
    return "; ".join(parts)
