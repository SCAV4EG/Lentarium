/**
 * Lentarium — Валидация и отправка формы обратной связи на сервер (ПР 2 + ПР 3).
 */

import { apiRequest } from './auth.js';

const EMAIL_RE = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const NAME_RE = /^[a-zA-Zа-яА-ЯёЁ\s-]{2,50}$/;

function setFieldState(field, errorText) {
    field.classList.toggle('is-invalid', Boolean(errorText));
    field.classList.toggle('is-valid', !errorText);

    let errEl = field.parentNode.querySelector('.form-error-msg');
    if (!errEl && errorText) {
        errEl = document.createElement('div');
        errEl.className = 'form-error-msg';
        errEl.setAttribute('role', 'alert');
        field.parentNode.appendChild(errEl);
    }
    if (errEl) errEl.textContent = errorText || '';
}

function renderSuccessAlert(form, userName, ticketNumber, savedOnServer) {
    let box = form.parentNode.querySelector('.form-success-alert');
    if (!box) {
        box = document.createElement('div');
        box.className = 'form-success-alert';
        form.parentNode.insertBefore(box, form);
    }
    box.textContent = '';

    const icon = document.createElement('div');
    icon.className = 'success-alert-icon';
    icon.textContent = '✓';

    const content = document.createElement('div');
    content.className = 'success-alert-content';
    const title = document.createElement('h3');
    title.textContent = 'Обращение отправлено!';

    const p = document.createElement('p');
    const strong = document.createElement('strong');
    strong.textContent = userName;
    const code = document.createElement('code');
    code.textContent = `#${ticketNumber}`;

    p.append('Спасибо, ', strong, '. Номер заявки: ', code, savedOnServer ? ' (сохранено в SQLite).' : '.');
    content.append(title, p);
    box.append(icon, content);
}

export function initFeedbackFormValidation(form) {
    if (!form) return;
    form.setAttribute('novalidate', 'true');

    const nameEl = form.querySelector('#feedback-name');
    const emailEl = form.querySelector('#feedback-email');
    const topicEl = form.querySelector('#feedback-topic');
    const msgEl = form.querySelector('#feedback-message');
    const submitBtn = form.querySelector('button[type="submit"]');

    const validators = new Map([
        [nameEl, (v) => (!v ? 'Укажите имя' : !NAME_RE.test(v) ? 'Имя от 2 букв (без цифр)' : '')],
        [emailEl, (v) => (!EMAIL_RE.test(v) ? 'Введите корректный email' : '')],
        [topicEl, (v) => (!v ? 'Выберите тему обращения' : '')],
        [msgEl, (v) => (v.length < 10 ? `Минимум 10 символов (сейчас ${v.length})` : '')],
    ]);

    function check(field) {
        if (!field) return true;
        const err = validators.get(field)(field.value.trim());
        setFieldState(field, err);
        return !err;
    }

    validators.forEach((_, field) => {
        field?.addEventListener('blur', () => check(field));
        field?.addEventListener('input', () => {
            if (field.classList.contains('is-invalid')) check(field);
        });
    });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fields = [nameEl, emailEl, topicEl, msgEl];
        if (!fields.every(check)) {
            form.querySelector('.is-invalid')?.focus();
            return;
        }

        const payload = {
            name: nameEl.value.trim(),
            email: emailEl.value.trim(),
            topic: topicEl.value,
            message: msgEl.value.trim(),
        };

        submitBtn.disabled = true;
        submitBtn.textContent = 'Отправка...';

        let ticket = `LN-${Math.floor(100000 + Math.random() * 900000)}`;
        let saved = false;
        try {
            const res = await apiRequest('/api/feedback', { method: 'POST', body: JSON.stringify(payload) });
            ticket = res.ticket_number || ticket;
            saved = true;
        } catch {
            // Локальный режим без бэкенда
        }

        renderSuccessAlert(form, payload.name, ticket, saved);
        form.reset();
        fields.forEach((f) => f?.classList.remove('is-valid', 'is-invalid'));
        submitBtn.disabled = false;
        submitBtn.textContent = 'Отправить сообщение';
    });
}
