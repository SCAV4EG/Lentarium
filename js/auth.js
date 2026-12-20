/**
 * Lentarium — Авторизация (HttpOnly cookie + сессия в памяти) и общий запрос к API (ПР 3).
 */

let currentUser = null;

export function getCurrentUser() {
    return currentUser;
}

/**
 * Общая обертка над fetch для запросов к нашему API.
 */
export async function apiRequest(url, options = {}) {
    const res = await fetch(url, {
        credentials: 'same-origin',
        ...options,
        headers: {
            'X-Requested-With': 'LentariumClient',
            ...(options.body ? { 'Content-Type': 'application/json' } : {}),
            ...(options.headers || {}),
        },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        throw new Error(data.detail || `Ошибка сервера (${res.status})`);
    }
    return data;
}

export async function initAuth() {
    ensureAuthModal();
    ensureNavAuthContainer();
    try {
        const data = await apiRequest('/api/auth/me');
        currentUser = data.authenticated ? data.user : null;
    } catch {
        currentUser = null;
    }
    renderNavAuthControl();
    return currentUser;
}

function ensureNavAuthContainer() {
    const nav = document.querySelector('.main-nav');
    if (!nav) return null;
    let box = document.getElementById('nav-auth-container');
    if (!box) {
        box = document.createElement('div');
        box.id = 'nav-auth-container';
        box.className = 'nav-auth-container';
        nav.appendChild(box);
    }
    return box;
}

export function openAuthModal(defaultTab = 'login') {
    ensureAuthModal();
    const backdrop = document.getElementById('auth-modal-backdrop');
    if (!backdrop) return;

    switchAuthTab(defaultTab);
    setAuthError('');
    backdrop.classList.add('auth-modal-backdrop--open');
    backdrop.setAttribute('aria-hidden', 'false');
    backdrop.querySelector('.auth-panel--active input')?.focus();
}

export function closeAuthModal() {
    const backdrop = document.getElementById('auth-modal-backdrop');
    if (!backdrop) return;
    backdrop.classList.remove('auth-modal-backdrop--open');
    backdrop.setAttribute('aria-hidden', 'true');
}

export function renderNavAuthControl() {
    const nav = document.querySelector('.main-nav');
    if (!nav) return;

    let box = document.getElementById('nav-auth-container');
    if (!box) {
        box = document.createElement('div');
        box.id = 'nav-auth-container';
        box.className = 'nav-auth-container';
        nav.appendChild(box);
    }
    box.textContent = '';

    if (currentUser) {
        const group = document.createElement('div');
        group.className = 'user-nav-group';

        const nameEl = document.createElement('span');
        nameEl.className = 'user-nav-name';
        nameEl.title = currentUser.email;
        nameEl.textContent = currentUser.name;

        const outBtn = document.createElement('button');
        outBtn.type = 'button';
        outBtn.className = 'btn-logout-nav';
        outBtn.textContent = 'Выйти';
        outBtn.onclick = handleLogout;

        group.append(nameEl, outBtn);
        box.appendChild(group);
    } else {
        const inBtn = document.createElement('button');
        inBtn.type = 'button';
        inBtn.className = 'btn-auth-nav';
        inBtn.textContent = 'Войти';
        inBtn.onclick = () => openAuthModal('login');
        box.appendChild(inBtn);
    }
}

async function handleLogout() {
    try {
        await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
        // Игнорируем сбой сети при выходе
    }
    currentUser = null;
    renderNavAuthControl();
    notifyAuthChanged();
}

function notifyAuthChanged() {
    window.dispatchEvent(new CustomEvent('authChanged', { detail: { user: currentUser } }));
}

function setAuthError(message) {
    const box = document.getElementById('auth-error-box');
    if (!box) return;
    box.textContent = message;
    box.classList.toggle('auth-error-box--visible', Boolean(message));
}

function switchAuthTab(tabName) {
    document.querySelectorAll('.auth-tab').forEach((tab) => {
        const active = tab.dataset.tab === tabName;
        tab.classList.toggle('auth-tab--active', active);
        tab.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('.auth-panel').forEach((panel) => {
        panel.classList.toggle('auth-panel--active', panel.dataset.panel === tabName);
    });
}

async function submitAuthForm(url, payload, form) {
    setAuthError('');
    const btn = form.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;

    try {
        const data = await apiRequest(url, { method: 'POST', body: JSON.stringify(payload) });
        currentUser = data.user;
        form.reset();
        closeAuthModal();
        renderNavAuthControl();
        notifyAuthChanged();
    } catch (err) {
        setAuthError(err.message || 'Сервер недоступен. Запустите проект через npm run dev или Docker.');
    } finally {
        if (btn) btn.disabled = false;
    }
}

function ensureAuthModal() {
    if (document.getElementById('auth-modal-backdrop')) return;

    const backdrop = document.createElement('div');
    backdrop.id = 'auth-modal-backdrop';
    backdrop.className = 'auth-modal-backdrop';
    backdrop.setAttribute('aria-hidden', 'true');
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');

    backdrop.innerHTML = `
        <div class="auth-modal">
            <div class="auth-modal__header">
                <h2>Личный кабинет Lentarium</h2>
                <button type="button" class="auth-modal__close" id="auth-modal-close" aria-label="Закрыть окно">✕</button>
            </div>
            <div class="auth-tabs" role="tablist">
                <button type="button" class="auth-tab auth-tab--active" data-tab="login" role="tab" aria-selected="true">Вход</button>
                <button type="button" class="auth-tab" data-tab="register" role="tab" aria-selected="false">Регистрация</button>
            </div>
            <div id="auth-error-box" class="auth-error-box" role="alert"></div>
            <form class="auth-form auth-panel auth-panel--active" id="login-form" data-panel="login">
                <div class="form-field">
                    <label for="login-email">Электронная почта</label>
                    <input type="email" id="login-email" required placeholder="user@example.com" autocomplete="email">
                </div>
                <div class="form-field">
                    <label for="login-password">Пароль</label>
                    <input type="password" id="login-password" required placeholder="Введите пароль" autocomplete="current-password">
                </div>
                <button type="submit" class="btn btn-primary auth-submit-btn">Войти в аккаунт</button>
            </form>
            <form class="auth-form auth-panel" id="register-form" data-panel="register">
                <div class="form-field">
                    <label for="reg-name">Ваше имя</label>
                    <input type="text" id="reg-name" required minlength="2" placeholder="Например: Глеб" autocomplete="name">
                </div>
                <div class="form-field">
                    <label for="reg-email">Электронная почта</label>
                    <input type="email" id="reg-email" required placeholder="user@example.com" autocomplete="email">
                </div>
                <div class="form-field">
                    <label for="reg-password">Пароль (от 6 символов)</label>
                    <input type="password" id="reg-password" required minlength="6" placeholder="Минимум 6 символов" autocomplete="new-password">
                </div>
                <button type="submit" class="btn btn-primary auth-submit-btn">Создать аккаунт</button>
            </form>
        </div>
    `;

    document.body.appendChild(backdrop);

    document.getElementById('auth-modal-close')?.addEventListener('click', closeAuthModal);
    backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeAuthModal();
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && backdrop.classList.contains('auth-modal-backdrop--open')) closeAuthModal();
    });

    backdrop.querySelectorAll('.auth-tab').forEach((tab) => {
        tab.addEventListener('click', () => {
            setAuthError('');
            switchAuthTab(tab.dataset.tab);
        });
    });

    document.getElementById('login-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        submitAuthForm('/api/auth/login', {
            email: document.getElementById('login-email').value.trim(),
            password: document.getElementById('login-password').value,
        }, e.target);
    });

    document.getElementById('register-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        submitAuthForm('/api/auth/register', {
            name: document.getElementById('reg-name').value.trim(),
            email: document.getElementById('reg-email').value.trim(),
            password: document.getElementById('reg-password').value,
        }, e.target);
    });
}
