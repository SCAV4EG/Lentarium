/**
 * Lentarium — Главный модуль инициализации клиентских скриптов (ПР 2 + ПР 3).
 */

import { initHeaderWidgets } from './api-widgets.js';
import { initAuth } from './auth.js';
import { loadFavorites, bindFavoriteButtons, renderFavoritesPage } from './favorites.js';
import { initNewsFilters } from './news-filter.js';
import { initFeedbackFormValidation } from './form-validation.js';

document.addEventListener('DOMContentLoaded', async () => {
    const topbar = document.querySelector('.site-topbar');
    if (topbar) initHeaderWidgets(topbar);

    setupMobileMenu();
    await initAuth();
    await loadFavorites();
    bindFavoriteButtons();

    const favList = document.querySelector('.favorites-list');
    if (favList) await renderFavoritesPage(favList);

    if (document.querySelector('.news-filters')) initNewsFilters();

    const feedbackForm = document.querySelector('.feedback-form');
    if (feedbackForm) initFeedbackFormValidation(feedbackForm);

    window.addEventListener('authChanged', async () => {
        await loadFavorites();
        bindFavoriteButtons();
        if (favList) await renderFavoritesPage(favList);
    });
});

function setupMobileMenu() {
    const header = document.querySelector('.header-inner');
    const nav = document.querySelector('.main-nav');
    if (!header || !nav) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mobile-menu-toggle';
    btn.setAttribute('aria-label', 'Открыть меню');
    btn.setAttribute('aria-expanded', 'false');
    btn.textContent = '☰';
    header.appendChild(btn);

    btn.onclick = () => {
        const open = nav.classList.toggle('main-nav--open');
        btn.setAttribute('aria-expanded', String(open));
        btn.textContent = open ? '✕' : '☰';
    };
}
