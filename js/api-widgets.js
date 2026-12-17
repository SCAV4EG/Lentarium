/** Инфо-строка в шапке: курсы валют ЦБ РФ и погода в СПб. */

const CBR_URL = 'https://www.cbr-xml-daily.ru/daily_json.js';
const WEATHER_URL = 'https://api.open-meteo.com/v1/forecast?latitude=59.9386&longitude=30.3141&current_weather=true';
const REFRESH_MS = 5 * 60 * 1000;
const SYMBOLS = { USD: '$', EUR: '€', CNY: '¥' };
const ERRORS = {
    offline: 'нет соединения с сервером',
    timeout: 'нет ответа',
    server: 'ошибка сервера',
};

function describeWeather(code) {
    if (code === 0) return { text: 'Ясно', icon: '☀️' };
    if (code <= 3) return { text: 'Облачно', icon: '⛅' };
    if (code === 45 || code === 48) return { text: 'Туман', icon: '🌫️' };
    if (code >= 71 && code <= 77) return { text: 'Снег', icon: '🌨️' };
    if (code >= 95) return { text: 'Гроза', icon: '⛈️' };
    return { text: 'Осадки', icon: '🌧️' };
}

function el(tag, className, content = []) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.append(...[].concat(content));
    return node;
}

async function getJson(url) {
    let res;
    try {
        res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    } catch (e) {
        throw new Error(e.name === 'TimeoutError' ? 'timeout' : 'offline');
    }
    if (!res.ok) throw new Error('server');
    return res.json();
}

async function loadRates() {
    const { Valute } = await getJson(CBR_URL);
    return ['USD', 'EUR', 'CNY'].map((code) => {
        const { Value, Previous } = Valute[code];
        return { code, value: Value, diff: Value - Previous };
    });
}

async function loadWeather() {
    const { current_weather: cur } = await getJson(WEATHER_URL);
    return { temp: Math.round(cur.temperature), ...describeWeather(cur.weathercode) };
}

function renderRates(rates) {
    return [
        el('span', 'topbar-label', 'ЦБ РФ:'),
        ...rates.map(({ code, value, diff }) =>
            el('span', 'rate-item', [
                el('span', 'rate-name', SYMBOLS[code]),
                el('span', '', value.toFixed(2)),
                el('span', diff >= 0 ? 'delta--up' : 'delta--down', [
                    diff >= 0 ? '▲' : '▼',
                    el('span', 'rate-diff-num', Math.abs(diff).toFixed(2)),
                ]),
            ])
        ),
    ];
}

function renderWeather({ temp, text, icon }) {
    return [
        el('span', '', icon),
        el('span', 'weather-city', 'СПб:'),
        el('span', 'weather-temp', `${temp > 0 ? '+' : ''}${temp}°C`),
        el('span', 'weather-desc', `(${text})`),
    ];
}

function section(result, className, title, render) {
    const box = el('div', `topbar-section ${className}`.trim());
    if (result.status === 'fulfilled') {
        box.append(...render(result.value));
    } else {
        const reason = ERRORS[result.reason.message] ?? 'не удалось обработать данные';
        box.append(el('span', 'topbar-error', `⚠️ ${title}: ${reason}`));
    }
    return box;
}

async function refresh(container) {
    const [rates, weather] = await Promise.allSettled([loadRates(), loadWeather()]);
    const bothFailed = rates.status === 'rejected' && weather.status === 'rejected';

    container.replaceChildren(
        el('div', 'topbar-inner', bothFailed
            ? [section(rates, '', 'Курсы и погода', renderRates)]
            : [
                section(rates, '', 'Курсы', renderRates),
                section(weather, 'topbar-weather', 'Погода', renderWeather),
            ])
    );
}

export async function initHeaderWidgets(container) {
    if (!container) return;

    container.replaceChildren(
        el('div', 'topbar-inner', [el('span', 'ticker-loading', 'Загрузка курсов ЦБ РФ и погоды...')])
    );

    const update = () => refresh(container);
    await update();

    setInterval(update, REFRESH_MS);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
}