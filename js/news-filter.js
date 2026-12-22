export function initNewsFilters() {
    const form = document.querySelector('.news-filters');
    const grid = document.querySelector('.news-grid');
    if (!form || !grid) return;

    const categoryEl = form.querySelector('#filter-category');
    const sortEl = form.querySelector('#filter-sort');
    const dateEl = form.querySelector('#filter-date');
    const applyBtn = form.querySelector('.filter-group--btn button');

    let statsBar = document.getElementById('filter-stats-bar');
    if (!statsBar) {
        statsBar = document.createElement('div');
        statsBar.id = 'filter-stats-bar';
        statsBar.className = 'filter-stats-bar';
        form.parentNode.insertBefore(statsBar, grid);
    }

    const allCards = Array.from(grid.querySelectorAll('.news-card'));

    function balanceWideCards(cards) {
        allCards.forEach((card) => card.classList.remove('news-card--wide', 'news-card--tablet-wide'));
        const n = cards.length;
        if (n === 1) {
            cards[0].classList.add('news-card--wide');
        } else if (n === 2) {
            cards[0].classList.add('news-card--wide');
            cards[1].classList.add('news-card--wide');
        } else if (n % 3 === 1) {
            cards[0].classList.add('news-card--wide');
        } else if (n % 3 === 2 && n >= 5) {
            // 1 + 3k + 1 + 3m
            const secondWideIndex = n === 14 ? 7 : Math.floor(n / 2);
            cards[0].classList.add('news-card--wide');
            cards[secondWideIndex].classList.add('news-card--wide');
        } else if (n > 0 && n % 2 === 1) {
            // На планшете (2 колонки) делаем первую карточку широкой, чтобы 15 = 1 + 7×2
            cards[0].classList.add('news-card--tablet-wide');
        }
    }

    function applyFilters() {
        const category = categoryEl ? categoryEl.value : 'all';
        const sort = sortEl ? sortEl.value : 'newest';
        const date = dateEl ? dateEl.value.trim() : '';
        const matched = [];
        allCards.forEach((card) => {
            const okCategory = category === 'all' || (card.dataset.category || '').toLowerCase() === category;
            const okDate = !date || card.dataset.dateIso === date;
            const visible = okCategory && okDate;

            card.classList.toggle('is-hidden', !visible);
            if (visible) matched.push(card);
        });

        matched.sort((a, b) => {
            const tA = new Date(a.dataset.dateIso || '2000-01-01').getTime();
            const tB = new Date(b.dataset.dateIso || '2000-01-01').getTime();
            return sort === 'oldest' ? tA - tB : tB - tA;
        });
        matched.forEach((card) => grid.appendChild(card));
        balanceWideCards(matched);

        renderStats(matched.length, allCards.length, category, date);
        toggleEmptyState(matched.length === 0);
    }

    function renderStats(visible, total, category, date) {
        statsBar.textContent = '';

        const counter = document.createElement('span');
        counter.className = 'stats-counter';
        const catLabel = category !== 'all' && categoryEl
            ? `рубрики «${categoryEl.options[categoryEl.selectedIndex].text}»`
            : 'всех рубрик';
        const dateLabel = date ? `, дата: ${date}` : '';
        counter.textContent = `Найдено материалов: ${visible} из ${total} (${catLabel}${dateLabel})`;

        const resetBtn = document.createElement('button');
        resetBtn.type = 'button';
        resetBtn.className = 'btn-reset-filters';
        resetBtn.textContent = 'Сбросить фильтры ✕';
        resetBtn.onclick = () => {
            if (categoryEl) categoryEl.value = 'all';
            if (sortEl) sortEl.value = 'newest';
            if (dateEl) dateEl.value = '';
            applyFilters();
        };

        statsBar.append(counter, resetBtn);
    }

    function toggleEmptyState(isEmpty) {
        let box = document.getElementById('news-empty-state');
        if (!box) {
            box = document.createElement('div');
            box.id = 'news-empty-state';
            box.className = 'news-empty-state is-hidden';

            const h3 = document.createElement('h3');
            h3.textContent = 'По выбранным критериям публикаций не найдено';
            const p = document.createElement('p');
            p.textContent = 'Попробуйте выбрать другую рубрику или сбросить дату архива.';
            box.append(h3, p);
            grid.parentNode.insertBefore(box, grid.nextSibling);
        }
        box.classList.toggle('is-hidden', !isEmpty);
    }

    applyBtn?.addEventListener('click', applyFilters);
    categoryEl?.addEventListener('change', applyFilters);
    sortEl?.addEventListener('change', applyFilters);
    dateEl?.addEventListener('change', applyFilters);
    applyFilters();
}