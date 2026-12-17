"""
Lentarium — Общая бизнес-логика и SQL-запросы для FastAPI и сервера превью (ПР 3).
"""

import secrets
import sqlite3
from typing import Optional
from urllib.parse import urlparse

from backend.database import get_connection
from backend.security import (
    hash_password,
    is_valid_email,
    verify_password,
    verify_session_token,
)


class ServiceError(Exception):
    """Обычная ошибка бизнес-логики с HTTP-кодом для ответа клиенту."""

    def __init__(self, status: int, detail: str) -> None:
        self.status = status
        self.detail = detail
        super().__init__(detail)


def is_https(scheme: str = "", forwarded_proto: Optional[str] = None) -> bool:
    proto = forwarded_proto or ""
    return scheme == "https" or "https" in proto.lower()


def verify_csrf(x_requested_with: Optional[str], origin: Optional[str], host: Optional[str]) -> None:
    """Проверяет, что запрос пришел с нашего фронтенда (заголовок или Origin == Host)."""
    if x_requested_with == "LentariumClient":
        return
    if origin and host and urlparse(origin).netloc.lower() == host.lower():
        return
    raise ServiceError(403, "Запрос отклонен проверкой безопасности (CSRF)")


def get_health() -> dict:
    with get_connection() as conn:
        count = conn.execute("SELECT COUNT(*) FROM news;").fetchone()[0]
    return {"status": "ok", "database": "sqlite", "news_count": count}


def list_news(category: str = "all", sort: str = "newest") -> dict:
    order = "ASC" if sort == "oldest" else "DESC"
    with get_connection() as conn:
        if category and category != "all":
            rows = conn.execute(
                f"SELECT * FROM news WHERE category_slug = ? ORDER BY date_iso {order};",
                (category.lower(),),
            ).fetchall()
        else:
            rows = conn.execute(f"SELECT * FROM news ORDER BY date_iso {order};").fetchall()
    return {"items": [dict(r) for r in rows]}


def get_user_by_token(token: Optional[str]) -> Optional[dict]:
    payload = verify_session_token(token)
    if not payload:
        return None
    with get_connection() as conn:
        row = conn.execute(
            "SELECT id, name, email, created_at FROM users WHERE id = ?;",
            (payload["uid"],),
        ).fetchone()
    return dict(row) if row else None


def require_user(token: Optional[str]) -> dict:
    user = get_user_by_token(token)
    if not user:
        raise ServiceError(401, "Требуется авторизация")
    return user


def register_user(name: str, email: str, password: str) -> dict:
    clean_name = name.strip()
    clean_email = email.strip().lower()

    if len(clean_name) < 2 or len(clean_name) > 60:
        raise ServiceError(400, "Имя должно содержать от 2 до 60 символов")
    if not is_valid_email(clean_email):
        raise ServiceError(400, "Некорректный формат электронной почты")
    if len(password) < 6:
        raise ServiceError(400, "Пароль должен быть не короче 6 символов")

    pw_hash = hash_password(password)
    try:
        with get_connection() as conn:
            cur = conn.execute(
                "INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?);",
                (clean_name, clean_email, pw_hash),
            )
            conn.commit()
            user_id = cur.lastrowid
    except sqlite3.IntegrityError:
        raise ServiceError(409, "Пользователь с таким email уже зарегистрирован")

    return {"id": user_id, "name": clean_name, "email": clean_email}


def authenticate_user(email: str, password: str) -> dict:
    clean_email = email.strip().lower()
    with get_connection() as conn:
        user = conn.execute(
            "SELECT id, name, email, password_hash FROM users WHERE email = ?;",
            (clean_email,),
        ).fetchone()

    if not user or not verify_password(password, user["password_hash"]):
        raise ServiceError(401, "Неверный email или пароль")

    return {"id": user["id"], "name": user["name"], "email": user["email"]}


def list_favorites(user_id: int) -> dict:
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT n.id, n.url, n.title, n.category, n.date_display AS date,
                   n.image, n.excerpt, f.created_at AS saved_at
            FROM favorites f
            JOIN news n ON n.id = f.news_id
            WHERE f.user_id = ?
            ORDER BY f.id DESC;
            """,
            (user_id,),
        ).fetchall()
    return {"items": [dict(r) for r in rows]}


def add_favorite(user_id: int, news_id: str) -> dict:
    clean_id = news_id.strip()
    with get_connection() as conn:
        if not conn.execute("SELECT id FROM news WHERE id = ?;", (clean_id,)).fetchone():
            raise ServiceError(404, "Новость не найдена в базе")
        conn.execute(
            "INSERT OR IGNORE INTO favorites (user_id, news_id) VALUES (?, ?);",
            (user_id, clean_id),
        )
        conn.commit()
    return {"message": "Добавлено в избранное", "news_id": clean_id}


def remove_favorite(user_id: int, news_id: str) -> dict:
    clean_id = news_id.strip()
    with get_connection() as conn:
        conn.execute(
            "DELETE FROM favorites WHERE user_id = ? AND news_id = ?;",
            (user_id, clean_id),
        )
        conn.commit()
    return {"message": "Удалено из избранного", "news_id": clean_id}


def clear_favorites(user_id: int) -> dict:
    with get_connection() as conn:
        conn.execute("DELETE FROM favorites WHERE user_id = ?;", (user_id,))
        conn.commit()
    return {"message": "Список избранного очищен"}


def save_feedback(name: str, email: str, topic: str, message: str) -> dict:
    clean_name = name.strip()
    clean_email = email.strip().lower()
    clean_topic = topic.strip()
    clean_message = message.strip()

    if len(clean_name) < 2 or not is_valid_email(clean_email) or not clean_topic or len(clean_message) < 10:
        raise ServiceError(400, "Проверьте корректность заполнения всех полей")

    ticket_number = f"LN-{100000 + secrets.randbelow(900000)}"
    with get_connection() as conn:
        conn.execute(
            "INSERT INTO feedback (name, email, topic, message, ticket_number) VALUES (?, ?, ?, ?, ?);",
            (clean_name, clean_email, clean_topic, clean_message, ticket_number),
        )
        conn.commit()
    return {"message": "Обращение сохранено в базе данных", "ticket_number": ticket_number}
