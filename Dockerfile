# ==============================================================================
# Практическая работа № 4 — Многоэтапная сборка Docker (Node.js + Python FastAPI)
# Вариант 20, гр. ЗН251 | Борненко Глеб Петрович
# ==============================================================================

# Этап 1: Сборка фронтенда через Vite
FROM node:22-alpine AS frontend-builder
WORKDIR /build

COPY package.json ./
RUN npm install

COPY index.html news.html favorites.html contacts.html about.html 404.html vite.config.ts ./
COPY articles ./articles
COPY css ./css
COPY js ./js
COPY fonts ./fonts
COPY images ./images

RUN npm run build

# Этап 2: Финальный легкий контейнер с Python FastAPI и SQLite
FROM python:3.11-slim
WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    DB_PATH=/app/data/lentarium.db

# Устанавливаем зависимости FastAPI и Uvicorn
COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt

# Копируем серверный код и собранный фронтенд
COPY backend ./backend
COPY --from=frontend-builder /build/dist ./dist

# Папка для постоянного хранения файла SQLite
RUN mkdir -p /app/data

EXPOSE 8000

CMD ["python", "-m", "uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000"]
