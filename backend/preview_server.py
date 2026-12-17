"""
Lentarium — Легкий Python-сервер на стандартной библиотеке для превью (без pip).
"""

import json
import os
import sys
from http import cookies
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from backend import services
from backend.database import init_db
from backend.security import (
    SESSION_COOKIE_NAME,
    build_session_cookie_header,
    create_session_token,
)

HOST = os.environ.get("API_HOST", "127.0.0.1")
PORT = int(os.environ.get("API_PORT", "8001"))


class PreviewAPIHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, format: str, *args) -> None:
        pass

    def _send_json(self, status: int, payload: dict, cookie_header: str | None = None) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        if cookie_header:
            self.send_header("Set-Cookie", cookie_header)
        self.end_headers()
        self.wfile.write(body)

    def _read_json(self) -> dict:
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length <= 0 or length > 1_000_000:
                return {}
            return json.loads(self.rfile.read(length).decode("utf-8"))
        except Exception:
            raise services.ServiceError(400, "Некорректный JSON")

    def _cookie_token(self) -> str | None:
        raw = self.headers.get("Cookie", "")
        if not raw:
            return None
        jar = cookies.SimpleCookie()
        try:
            jar.load(raw)
        except Exception:
            return None
        morsel = jar.get(SESSION_COOKIE_NAME)
        return morsel.value if morsel else None

    def _check_csrf(self) -> None:
        services.verify_csrf(
            self.headers.get("X-Requested-With"),
            self.headers.get("Origin"),
            self.headers.get("X-Forwarded-Host") or self.headers.get("Host"),
        )

    def _is_https(self) -> bool:
        return services.is_https(forwarded_proto=self.headers.get("X-Forwarded-Proto"))

    def _run_safe(self, handler) -> None:
        try:
            handler()
        except services.ServiceError as exc:
            self._send_json(exc.status, {"detail": exc.detail})

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        query = parse_qs(parsed.query)

        def handle() -> None:
            if parsed.path == "/api/health":
                self._send_json(200, services.get_health())
            elif parsed.path == "/api/news":
                cat = (query.get("category", ["all"])[0] or "all").lower()
                sort = query.get("sort", ["newest"])[0]
                self._send_json(200, services.list_news(cat, sort))
            elif parsed.path == "/api/auth/me":
                user = services.get_user_by_token(self._cookie_token())
                self._send_json(200, {"authenticated": user is not None, "user": user})
            elif parsed.path == "/api/favorites":
                user = services.require_user(self._cookie_token())
                self._send_json(200, services.list_favorites(user["id"]))
            else:
                self._send_json(404, {"detail": "Маршрут не найден"})

        self._run_safe(handle)

    def do_POST(self) -> None:
        path = urlparse(self.path).path

        def handle() -> None:
            if path == "/api/feedback":
                body = self._read_json()
                res = services.save_feedback(
                    str(body.get("name", "")),
                    str(body.get("email", "")),
                    str(body.get("topic", "")),
                    str(body.get("message", "")),
                )
                self._send_json(200, res)
                return

            self._check_csrf()

            if path == "/api/auth/register":
                body = self._read_json()
                user = services.register_user(
                    str(body.get("name", "")),
                    str(body.get("email", "")),
                    str(body.get("password", "")),
                )
                token = create_session_token(user["id"], user["email"])
                cookie = build_session_cookie_header(token, self._is_https())
                self._send_json(200, {"message": "Регистрация прошла успешно", "user": user}, cookie)
            elif path == "/api/auth/login":
                body = self._read_json()
                user = services.authenticate_user(str(body.get("email", "")), str(body.get("password", "")))
                token = create_session_token(user["id"], user["email"])
                cookie = build_session_cookie_header(token, self._is_https())
                self._send_json(200, {"message": "Вход выполнен успешно", "user": user}, cookie)
            elif path == "/api/auth/logout":
                cookie = build_session_cookie_header("", self._is_https(), max_age=0)
                self._send_json(200, {"message": "Вы вышли из аккаунта"}, cookie)
            elif path == "/api/favorites":
                user = services.require_user(self._cookie_token())
                body = self._read_json()
                self._send_json(200, services.add_favorite(user["id"], str(body.get("news_id", ""))))
            else:
                self._send_json(404, {"detail": "Маршрут не найден"})

        self._run_safe(handle)

    def do_DELETE(self) -> None:
        path = urlparse(self.path).path

        def handle() -> None:
            self._check_csrf()
            user = services.require_user(self._cookie_token())
            if path == "/api/favorites":
                self._send_json(200, services.clear_favorites(user["id"]))
            elif path.startswith("/api/favorites/"):
                news_id = path.split("/api/favorites/", 1)[1].strip("/")
                self._send_json(200, services.remove_favorite(user["id"], news_id))
            else:
                self._send_json(404, {"detail": "Маршрут не найден"})

        self._run_safe(handle)


class ReusableHTTPServer(ThreadingHTTPServer):
    allow_reuse_address = True


def main() -> None:
    init_db()
    server = ReusableHTTPServer((HOST, PORT), PreviewAPIHandler)
    print(f"[Lentarium SQLite API] http://{HOST}:{PORT}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
