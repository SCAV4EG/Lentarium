/**
 * Lentarium — Избранное (SQLite API для вошедших пользователей + localStorage для гостей).
 */

import { apiRequest, getCurrentUser, openAuthModal } from './auth.js';

const STORAGE_KEY = 'lentarium_favorites';
const DEFAULT_FAVORITES = [
    {
        id: 'art-0002',
        url: 'articles/0002.html',
        title: 'Демографический прорыв: Минцифры запускает «Госуслуги.Знакомства»',
        category: 'Общество',
        date: '14 февраля 2030',
        image: 'images/GosuslugiZnakomstva14022030.webp',
        excerpt: 'В России заработал первый государственный сервис по подбору партнеров для создания семьи.',
    },
    {
        id: 'art-0001',
        url: 'articles/0001.html',
        title: 'Модернизация национальных ЛЭП продлится до 2047 года',
        category: 'Инфраструктура',
        date: '17 октября 2031',
        image: 'images/ModernizaciaLEP17102031.webp',
        excerpt: 'Минэнерго запускает масштабную программу перестройки электросетевого комплекса на сверхпроводники.',
    },
];

let cachedFavorites = [];

function sanitizePath(rawUrl, fallback = '#') {
    const val = String(rawUrl || '').trim();
    return !val || /^(javascript|data|vbscript):/i.test(val) ? fallback : val;
}

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function normalizeImagePath(rawPath) {
    return String(rawPath || '')
        .replace(/^\.\.\//, '')
        .replace('Hyperloop06072033peg.', 'Hyperloop06072033.')
        .replace(/\.(jpg|jpeg)$/i, '.webp');
}

function getLocalFavorites() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_FAVORITES));
            return [...DEFAULT_FAVORITES];
        }
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        let changed = false;
        const normalized = parsed.map((item) => {
            const img = normalizeImagePath(item.image);
            if (img !== item.image) changed = true;
            return { ...item, image: img };
        });
        if (changed) saveLocalFavorites(normalized);
        return normalized;
    } catch {
        return [];
    }
}

function saveLocalFavorites(list) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch {
        // Игнорируем переполнение хранилища
    }
}

export async function loadFavorites() {
    if (getCurrentUser()) {
        try {
            const data = await apiRequest('/api/favorites');
            cachedFavorites = Array.isArray(data.items) ? data.items : [];
            updateFavoritesBadge();
            return cachedFavorites;
        } catch {
            // При недоступности сервера работаем локально
        }
    }
    cachedFavorites = getLocalFavorites();
    updateFavoritesBadge();
    return cachedFavorites;
}

export function isFavorite(id) {
    return cachedFavorites.some((item) => item.id === id);
}

export async function toggleFavorite(item) {
    const exists = isFavorite(item.id);

    if (getCurrentUser()) {
        try {
            if (exists) {
                await apiRequest(`/api/favorites/${encodeURIComponent(item.id)}`, { method: 'DELETE' });
                cachedFavorites = cachedFavorites.filter((i) => i.id !== item.id);
            } else {
                await apiRequest('/api/favorites', { method: 'POST', body: JSON.stringify({ news_id: item.id }) });
                cachedFavorites.unshift(item);
            }
            updateFavoritesBadge();
            return !exists;
        } catch {
            showToast('Ошибка связи с сервером');
            return exists;
        }
    }

    const list = exists
        ? getLocalFavorites().filter((i) => i.id !== item.id)
        : [item, ...getLocalFavorites()];
    saveLocalFavorites(list);
    cachedFavorites = list;
    updateFavoritesBadge();
    return !exists;
}

export async function removeFavorite(id) {
    if (getCurrentUser()) {
        try {
            await apiRequest(`/api/favorites/${encodeURIComponent(id)}`, { method: 'DELETE' });
            cachedFavorites = cachedFavorites.filter((i) => i.id !== id);
            updateFavoritesBadge();
            return;
        } catch {
            // fallback
        }
    }
    cachedFavorites = getLocalFavorites().filter((i) => i.id !== id);
    saveLocalFavorites(cachedFavorites);
    updateFavoritesBadge();
}

export async function clearAllFavorites() {
    if (getCurrentUser()) {
        try {
            await apiRequest('/api/favorites', { method: 'DELETE' });
            cachedFavorites = [];
            updateFavoritesBadge();
            return;
        } catch {
            // fallback
        }
    }
    saveLocalFavorites([]);
    cachedFavorites = [];
    updateFavoritesBadge();
}

export function updateFavoritesBadge(count = cachedFavorites.length) {
    document.querySelectorAll('.nav-fav-badge').forEach((badge) => {
        badge.textContent = String(count);
        badge.classList.toggle('nav-fav-badge--empty', count === 0);
    });
}

function setButtonState(btn, inFav) {
    btn.classList.toggle('btn-fav-active', inFav);
    btn.setAttribute('aria-pressed', String(inFav));
    btn.textContent = inFav ? '★ В избранном' : '☆ В избранное';
}

export function bindFavoriteButtons() {
    document.querySelectorAll('[data-fav-btn]').forEach((btn) => {
        const card = btn.closest('[data-article-id]');
        if (!card) return;

        const id = card.dataset.articleId;
        setButtonState(btn, isFavorite(id));

        btn.onclick = async (e) => {
            e.preventDefault();
            e.stopPropagation();
            const item = {
                id,
                url: card.dataset.articleUrl || 'articles/0001.html',
                title: card.dataset.articleTitle || card.querySelector('h2, h3, h1')?.innerText || 'Без названия',
                category: card.dataset.articleCategory || card.querySelector('.tag')?.innerText || 'Общее',
                date: card.dataset.articleDate || card.querySelector('time')?.innerText || '',
                image: card.dataset.articleImage || card.querySelector('img')?.getAttribute('src') || '',
                excerpt: card.dataset.articleExcerpt || card.querySelector('.news-card__text, p')?.innerText || '',
            };
            const added = await toggleFavorite(item);
            setButtonState(btn, added);
            showToast(added ? 'Добавлено в избранное' : 'Удалено из избранного');
        };
    });
}

function renderAuthBanner(container) {
    let banner = document.getElementById('favorites-auth-banner');
    if (!banner) {
        banner = el('div', 'favorites-auth-banner');
        banner.id = 'favorites-auth-banner';
        container.parentNode.insertBefore(banner, container);
    }
    banner.textContent = '';

    const user = getCurrentUser();
    if (user) {
        banner.appendChild(el('span', '', `Аккаунт: ${user.name} (${user.email}) — закладки сохраняются в SQLite.`));
    } else {
        banner.appendChild(el('span', '', 'Гостевой режим (localStorage). Войдите, чтобы сохранять избранное на сервере.'));
        const btn = el('button', 'btn btn-primary', 'Войти');
        btn.type = 'button';
        btn.onclick = () => openAuthModal('login');
        banner.appendChild(btn);
    }
}

export async function renderFavoritesPage(container) {
    if (!container) return;

    renderAuthBanner(container);
    const items = await loadFavorites();
    container.textContent = '';

    if (items.length === 0) {
        const empty = el('div', 'favorites-empty-state');
        const link = el('a', 'btn btn-primary', 'Перейти в ленту новостей');
        link.href = 'news.html';
        empty.append(
            el('h2', '', 'Список избранного пуст'),
            el('p', '', 'Сохраняйте интересные статьи из ленты, чтобы вернуться к ним позже.'),
            link
        );
        container.appendChild(empty);
        return;
    }

    items.forEach((item) => {
        const article = el('article', 'favorite-item');
        const img = el('img');
        img.src = sanitizePath(item.image, 'images/logo.svg');
        img.alt = item.title || 'Иллюстрация';
        img.loading = 'lazy';

        const info = el('div', 'favorite-item__info');
        const meta = el('div', 'favorite-item__meta');
        meta.append(el('span', 'tag', item.category || 'Общее'), el('time', 'favorite-item__time', item.date || ''));

        const h3 = el('h3', 'favorite-item__title');
        const titleLink = el('a', '', item.title || 'Без названия');
        titleLink.href = sanitizePath(item.url, 'news.html');
        h3.appendChild(titleLink);

        info.append(meta, h3, el('p', 'favorite-item__excerpt', item.excerpt || ''));

        const actions = el('div', 'favorite-item__actions');
        const readBtn = el('a', 'btn btn-primary favorite-item__btn-read', 'Читать');
        readBtn.href = sanitizePath(item.url, 'news.html');

        const removeBtn = el('button', 'btn btn-danger', 'Убрать ✕');
        removeBtn.type = 'button';
        removeBtn.onclick = async () => {
            await removeFavorite(item.id);
            await renderFavoritesPage(container);
            showToast('Материал удален из избранного');
        };

        actions.append(readBtn, removeBtn);
        article.append(img, info, actions);
        container.appendChild(article);
    });

    const clearBtn = document.querySelector('.btn-clear-favorites');
    if (clearBtn) {
        clearBtn.onclick = async () => {
            if (confirm('Очистить весь список избранного?')) {
                await clearAllFavorites();
                await renderFavoritesPage(container);
                showToast('Список избранного очищен');
            }
        };
    }
}

export function showToast(message) {
    let toast = document.getElementById('lentarium-toast');
    if (!toast) {
        toast = el('div', 'lentarium-toast');
        toast.id = 'lentarium-toast';
        toast.setAttribute('role', 'status');
        document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add('toast--visible');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => toast.classList.remove('toast--visible'), 2200);
}
