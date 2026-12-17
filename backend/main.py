"""
Lentarium — Сервер FastAPI (API + раздача статики).
Запуск из корня проекта: python -m uvicorn backend.main:app --reload --port 8000
Или напрямую: python backend/main.py
"""

import sys
from pathlib import Path
from typing import Optional

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from fastapi import Depends, FastAPI, Request, Response
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from backend import services
from backend.database import init_db
from backend.security import (
    SESSION_COOKIE_NAME,
    build_session_cookie_header,
    create_session_token,
)

STATIC_DIR = ROOT_DIR / "dist" if (ROOT_DIR / "dist").exists() else ROOT_DIR

app = FastAPI(title="Lentarium API", version="3.0.0")


@app.on_event("startup")
def on_startup() -> None:
    init_db()


@app.exception_handler(services.ServiceError)
def handle_service_error(_request: Request, exc: services.ServiceError) -> JSONResponse:
    return JSONResponse(status_code=exc.status, content={"detail": exc.detail})


class RegisterInput(BaseModel):
    name: str
    email: str
    password: str


class LoginInput(BaseModel):
    email: str
    password: str


class FavoriteInput(BaseModel):
    news_id: str


class FeedbackInput(BaseModel):
    name: str
    email: str
    topic: str
    message: str


def _check_csrf(request: Request) -> None:
    services.verify_csrf(
        request.headers.get("x-requested-with"),
        request.headers.get("origin"),
        request.headers.get("x-forwarded-host") or request.headers.get("host"),
    )


def _https_flag(request: Request) -> bool:
    return services.is_https(request.url.scheme, request.headers.get("x-forwarded-proto"))


def get_current_user(request: Request) -> dict:
    return services.require_user(request.cookies.get(SESSION_COOKIE_NAME))


def get_optional_user(request: Request) -> Optional[dict]:
    return services.get_user_by_token(request.cookies.get(SESSION_COOKIE_NAME))


@app.get("/api/health")
def health_check() -> dict:
    return services.get_health()


@app.get("/api/news")
def list_news(category: str = "all", sort: str = "newest") -> dict:
    return services.list_news(category, sort)


@app.post("/api/auth/register")
def register(data: RegisterInput, request: Request, response: Response) -> dict:
    _check_csrf(request)
    user = services.register_user(data.name, data.email, data.password)
    token = create_session_token(user["id"], user["email"])
    response.headers.append("Set-Cookie", build_session_cookie_header(token, _https_flag(request)))
    return {"message": "Регистрация прошла успешно", "user": user}


@app.post("/api/auth/login")
def login(data: LoginInput, request: Request, response: Response) -> dict:
    _check_csrf(request)
    user = services.authenticate_user(data.email, data.password)
    token = create_session_token(user["id"], user["email"])
    response.headers.append("Set-Cookie", build_session_cookie_header(token, _https_flag(request)))
    return {"message": "Вход выполнен успешно", "user": user}


@app.post("/api/auth/logout")
def logout(request: Request, response: Response) -> dict:
    _check_csrf(request)
    response.headers.append("Set-Cookie", build_session_cookie_header("", _https_flag(request), max_age=0))
    return {"message": "Вы вышли из аккаунта"}


@app.get("/api/auth/me")
def me(user: Optional[dict] = Depends(get_optional_user)) -> dict:
    return {"authenticated": user is not None, "user": user}


@app.get("/api/favorites")
def get_favorites(user: dict = Depends(get_current_user)) -> dict:
    return services.list_favorites(user["id"])


@app.post("/api/favorites")
def add_favorite(data: FavoriteInput, request: Request, user: dict = Depends(get_current_user)) -> dict:
    _check_csrf(request)
    return services.add_favorite(user["id"], data.news_id)


@app.delete("/api/favorites/{news_id}")
def delete_favorite(news_id: str, request: Request, user: dict = Depends(get_current_user)) -> dict:
    _check_csrf(request)
    return services.remove_favorite(user["id"], news_id)


@app.delete("/api/favorites")
def clear_favorites(request: Request, user: dict = Depends(get_current_user)) -> dict:
    _check_csrf(request)
    return services.clear_favorites(user["id"])


@app.post("/api/feedback")
def submit_feedback(data: FeedbackInput) -> dict:
    return services.save_feedback(data.name, data.email, data.topic, data.message)


@app.get("/")
def serve_index():
    return FileResponse(STATIC_DIR / "index.html")


app.mount("/", StaticFiles(directory=str(STATIC_DIR), html=True), name="static")

if __name__ == "__main__":
    import uvicorn

    uvicorn.run("backend.main:app", host="0.0.0.0", port=8000, reload=True)
