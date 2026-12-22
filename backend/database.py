"""
Lentarium — Подключение к SQLite, создание таблиц и начальные данные.
"""

import os
import sqlite3
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DB_PATH = Path(os.environ.get("DB_PATH", str(BASE_DIR / "data" / "lentarium.db")))

# Каталог из 15 новостей (соответствует карточкам на news.html)
SEED_NEWS = [
    ("art-0001", "Модернизация национальных ЛЭП продлится до 2047 года", "Инфраструктура", "infrastructure", "2031-10-17", "17 октября 2031", "images/ModernizaciaLEP17102031.webp", "Минэнерго запускает масштабную 16-летнюю программу перестройки электросетевого комплекса страны на сверхпроводящие кабели.", "articles/0001.html", 0, 1),
    ("art-0002", "Демографический прорыв: Минцифры запускает платформу «Госуслуги.Знакомства»", "Общество", "society", "2030-02-14", "14 февраля 2030", "images/GosuslugiZnakomstva14022030.webp", "В России заработал первый государственный сервис подбора партнеров для создания семьи, интегрированный с системой здравоохранения.", "articles/0002.html", 0, 0),
    ("art-0003", "Магистраль «Квантовый Пояс» связала дата-центры Сибири и Урала", "Инфраструктура", "infrastructure", "2031-03-14", "14 марта 2031", "images/ITMainline14032031.webp", "Корпорация «РосИнфоСеть» отчиталась о завершении прокладки первой коммерческой квантовой линии связи.", "articles/0003.html", 0, 0),
    ("art-0004", "Водный кризис в Южной Азии: Нью-Дели и Исламабад садятся за стол переговоров", "В мире", "world", "2031-04-22", "22 апреля 2031", "images/IndiaPakistan22042031.webp", "Резкое обмеление трансграничных рек из-за аномальной засухи вынудило страны начать экстренный саммит.", "articles/0004.html", 1, 0),
    ("art-0005", "Эксперимент по безусловному базовому доходу в Казани признан успешным", "Общество", "society", "2031-05-03", "3 мая 2031", "images/Kazan03052031.webp", "Министерство труда опубликовало итоговый отчет по трехлетнему пилотному проекту автоматических выплат гражданам.", "articles/0005.html", 0, 0),
    ("art-0006", "Эра «редкоземельного стандарта»: Андская группа вводит новую единицу", "Экономика", "economics", "2031-06-19", "19 июня 2031", "images/VirtualCurrency19062031.webp", "Чили, Перу и Боливия объявили о создании единой цифровой валюты, привязанной к запасам лития и меди.", "articles/0006.html", 0, 0),
    ("art-0007", "Закат классического автопрома: почему конвейеры Европы останавливаются", "Аналитика", "analytics", "2031-08-08", "8 августа 2031", "images/AutomotiveIndustry08082031.webp", "Аналитический центр «Лентариум» разбирается в причинах кризиса европейских автогигантов и взлета автономных капсул.", "articles/0007.html", 0, 0),
    ("art-0008", "Орбитальный интернет-щит «Гелиос» запущен в штатном режиме", "Инфраструктура", "infrastructure", "2032-09-12", "12 сентября 2032", "images/Gelios12092032.webp", "Группировка из трехсот спутников связи полностью покрыла слепые зоны в арктических широтах.", "404.html", 0, 0),
    ("art-0009", "Берлинский протокол: Центральная Европа перекраивает карту", "В мире", "world", "2032-11-05", "5 ноября 2032", "images/BerlinProtocol05112032.webp", "Пять государств ЕС подписали соглашение о строительстве кольца модульных атомных реакторов малой мощности.", "404.html", 0, 0),
    ("art-0010", "Марш «Настоящих людей»: в Лионе применили нейтрализаторы", "Общество", "society", "2032-11-29", "29 ноября 2032", "images/GendermeriaLion29112032.webp", "Многотысячная демонстрация противников коммерческих андроидов переросла в столкновения в центре города.", "404.html", 0, 0),
    ("art-0011", "«Цифровое завещание» стало обязательным пунктом госуслуг", "Общество", "society", "2033-01-17", "17 января 2033", "images/KyberNasledstvo17012033.webp", "Госдума приняла закон, регулирующий права родственников на цифровые аватары и аккаунты умерших.", "404.html", 0, 0),
    ("art-0012", "Запретный кремний: эмбарго на чипы старых поколений", "Экономика", "economics", "2033-03-12", "12 марта 2033", "images/TaiwanEmbargo12032033.webp", "Тайбэй объявил о прекращении поставок полупроводников литографии выше 28 нм в страны вне списка.", "404.html", 0, 0),
    ("art-0013", "Африканский экспресс: запущена вакуумная магистраль Hyperloop", "Инфраструктура", "infrastructure", "2033-07-06", "6 июля 2033", "images/Hyperloop06072033.webp", "Сверхскоростная транспортная артерия на магнитной подушке связала Танжер и Лагос за 5 часов.", "404.html", 0, 0),
    ("art-0014", "Милитаризация Арктики: подписан пакт о разделе Шпицбергена", "В мире", "world", "2035-06-21", "21 июня 2035", "images/Arktika21062035.webp", "На фоне таяния летнего ледового покрова заполярные державы зафиксировали новые зоны контроля.", "404.html", 1, 0),
    ("art-0015", "Эпоха автономных мегаполисов: итоги пятилетия умной логистики", "Аналитика", "analytics", "2034-04-14", "14 апреля 2034", "images/SmartLogistics14042034.webp", "Аналитический центр «Лентариум» оценивает, как беспилотные грузовые коридоры и дроны-курьеры сократили городские пробки на 40%.", "404.html", 0, 0),
]


def get_connection() -> sqlite3.Connection:
    """Возвращает соединение с SQLite со строками-словарями."""
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def init_db() -> None:
    """Создает таблицы базы данных и заполняет начальный список новостей."""
    with get_connection() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS news (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                category TEXT NOT NULL,
                category_slug TEXT NOT NULL,
                date_iso TEXT NOT NULL,
                date_display TEXT NOT NULL,
                image TEXT NOT NULL,
                excerpt TEXT NOT NULL,
                url TEXT NOT NULL,
                is_important INTEGER NOT NULL DEFAULT 0,
                is_featured INTEGER NOT NULL DEFAULT 0
            );
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS favorites (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                news_id TEXT NOT NULL,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(user_id, news_id),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (news_id) REFERENCES news(id) ON DELETE CASCADE
            );
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS feedback (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT NOT NULL,
                topic TEXT NOT NULL,
                message TEXT NOT NULL,
                ticket_number TEXT NOT NULL,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );
            """
        )

        conn.executemany(
            """
            INSERT INTO news (
                id, title, category, category_slug, date_iso,
                date_display, image, excerpt, url, is_important, is_featured
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                image = excluded.image,
                url = excluded.url;
            """,
            SEED_NEWS,
        )
        conn.commit()
