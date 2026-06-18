/**
 * render.js — Display layer
 * Builds DOM elements from clean data objects.
 * No fetch logic here — receives pre-transformed data only.
 */

/**
 * Format a number with locale separators.
 */
export const fmtNum = n =>
  typeof n === 'number'
    ? n.toLocaleString('en-US')
    : '—';

/**
 * Format area in km².
 */
export const fmtArea = n =>
  typeof n === 'number' && n > 0
    ? `${n.toLocaleString('en-US')} km²`
    : '—';

/**
 * Abbreviate large numbers for stats bar (e.g. 8.1B, 195).
 */
export function abbreviate(n) {
  if (n >= 1_000_000_000) return (n / 1_000_000_000).toFixed(1) + 'B';
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
  if (n >= 1_000) return (n / 1_000).toFixed(1) + 'K';
  return String(n);
}

/**
 * Render a single country card.
 * @param {Object} country - clean country object
 * @param {boolean} isFav
 * @param {Function} onCardClick
 * @param {Function} onFavToggle
 * @returns {HTMLElement}
 */
export function renderCard(country, isFav, onCardClick, onFavToggle) {
  const card = document.createElement('article');
  card.className = 'country-card';
  card.setAttribute('tabindex', '0');
  card.setAttribute('role', 'button');
  card.setAttribute('aria-label', `${country.name}. Click for details.`);
  card.dataset.cca3 = country.cca3;

  card.innerHTML = `
    <div class="card-flag-wrap">
      <img
        class="card-flag"
        src="${country.flag}"
        alt="${country.flagAlt}"
        loading="lazy"
        width="260"
        height="150"
      />
      <button
        class="card-fav-btn ${isFav ? 'active' : ''}"
        aria-label="${isFav ? 'Remove from favorites' : 'Add to favorites'}: ${country.name}"
        aria-pressed="${isFav}"
        data-cca3="${country.cca3}"
      >${isFav ? '★' : '☆'}</button>
    </div>
    <div class="card-body">
      <h2 class="card-name">${country.name}</h2>
      <div class="card-meta">
        <div class="card-row">
          <span class="card-row-label">Population:</span>
          <span class="card-row-val">${fmtNum(country.population)}</span>
        </div>
        <div class="card-row">
          <span class="card-row-label">Capital:</span>
          <span class="card-row-val">${country.capital}</span>
        </div>
        <div class="card-row">
          <span class="card-row-label">Area:</span>
          <span class="card-row-val">${fmtArea(country.area)}</span>
        </div>
      </div>
      <span class="card-region">${country.region}</span>
    </div>
  `;

  // Clicks: card body → detail, fav button → toggle
  card.addEventListener('click', e => {
    const favBtn = e.target.closest('.card-fav-btn');
    if (favBtn) {
      e.stopPropagation();
      onFavToggle(country.cca3);
      return;
    }
    onCardClick(country.cca3);
  });
  card.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onCardClick(country.cca3);
    }
  });

  return card;
}

/**
 * Render the cards grid into a container element.
 * @param {HTMLElement} container
 * @param {Object[]} countries
 * @param {Set<string>} favorites
 * @param {Function} onCardClick
 * @param {Function} onFavToggle
 */
export function renderGrid(container, countries, favorites, onCardClick, onFavToggle) {
  container.innerHTML = '';
  const fragment = document.createDocumentFragment();
  countries.forEach(c => {
    fragment.appendChild(renderCard(c, favorites.has(c.cca3), onCardClick, onFavToggle));
  });
  container.appendChild(fragment);
}

/**
 * Render pagination controls.
 * @param {HTMLElement} container
 * @param {number} currentPage
 * @param {number} totalPages
 * @param {Function} onPage  callback(pageNum)
 */
export function renderPagination(container, currentPage, totalPages, onPage) {
  container.innerHTML = '';
  if (totalPages <= 1) return;

  const makeBtn = (label, page, disabled = false, active = false, isEllipsis = false) => {
    const btn = document.createElement('button');
    btn.className = `page-btn${active ? ' active' : ''}${isEllipsis ? ' ellipsis' : ''}`;
    btn.textContent = label;
    btn.disabled = disabled;
    btn.setAttribute('aria-label', isEllipsis ? 'More pages' : `Page ${page}`);
    if (active) btn.setAttribute('aria-current', 'page');
    if (!disabled && !isEllipsis) btn.addEventListener('click', () => onPage(page));
    return btn;
  };

  // Prev
  container.appendChild(makeBtn('←', currentPage - 1, currentPage === 1));

  // Page numbers with ellipsis
  const pages = getPageRange(currentPage, totalPages);
  pages.forEach(p => {
    if (p === '…') {
      container.appendChild(makeBtn('…', null, true, false, true));
    } else {
      container.appendChild(makeBtn(p, p, false, p === currentPage));
    }
  });

  // Next
  container.appendChild(makeBtn('→', currentPage + 1, currentPage === totalPages));
}

function getPageRange(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = [];
  if (current <= 4) {
    for (let i = 1; i <= 5; i++) pages.push(i);
    pages.push('…', total);
  } else if (current >= total - 3) {
    pages.push(1, '…');
    for (let i = total - 4; i <= total; i++) pages.push(i);
  } else {
    pages.push(1, '…', current - 1, current, current + 1, '…', total);
  }
  return pages;
}

/**
 * Render the modal detail view content.
 * @param {Object} country
 * @param {Object[]} borders  array of {cca3, name, flag}
 * @param {boolean} isFav
 * @param {Function} onFavToggle
 * @param {Function} onBorderClick
 * @returns {string} HTML string
 */
export function renderModalContent(country, borders, isFav, onFavToggle, onBorderClick) {
  const container = document.createElement('div');
  container.className = 'modal-content';

  // Compare country stats vs world for bars
  const worldPop = 8_200_000_000;
  const worldArea = 510_072_000;
  const popPct = Math.min(Math.round((country.population / worldPop) * 100 * 100) / 100, 100);
  const areaPct = Math.min(Math.round((country.area / worldArea) * 100 * 100) / 100, 100);

  const bordersHTML = borders.length
    ? borders.map(b => `
        <button class="modal-border-tag" data-cca3="${b.cca3}" aria-label="View ${b.name}">
          ${b.flag ? `<img src="${b.flag}" alt="" width="16" height="12" style="border-radius:2px;vertical-align:middle;margin-right:4px;">` : ''}
          ${b.name}
        </button>`
      ).join('')
    : '<span style="color:var(--text-faint);font-size:0.875rem;">No bordering countries (island or enclave)</span>';

  const currenciesHTML = country.currencies.length
    ? country.currencies.map(c => `<span class="modal-tag">${c.symbol ? c.symbol + ' ' : ''}${c.name} (${c.code})</span>`).join('')
    : '<span class="modal-tag">—</span>';

  const languagesHTML = country.languages.length
    ? country.languages.map(l => `<span class="modal-tag">${l}</span>`).join('')
    : '<span class="modal-tag">—</span>';

  const timezonesHTML = country.timezones.slice(0, 4).map(t => `<span class="modal-tag">${t}</span>`).join('');

  container.innerHTML = `
    <div class="modal-flag-wrap">
      <img class="modal-flag" src="${country.flag}" alt="${country.flagAlt}" />
      <div class="modal-flag-overlay"></div>
    </div>
    <div class="modal-body">
      <div class="modal-top">
        <div>
          <h2 class="modal-country-name" id="modal-country-name">${country.name}</h2>
          ${country.nativeName && country.nativeName !== country.name
            ? `<p class="modal-native-name">${country.nativeName}</p>` : ''}
        </div>
        <button class="modal-fav-btn ${isFav ? 'active' : ''}" data-action="fav">
          ${isFav ? '★ Saved' : '☆ Save'}
        </button>
      </div>

      <div class="modal-region-badge">
        ${country.continents[0] ?? country.region} · ${country.subregion || country.region}
      </div>

      <div class="modal-grid">
        <div>
          <p class="modal-section-title">Geography & Population</p>
          <ul class="modal-stat-list">
            <li class="modal-stat-item">
              <span class="modal-stat-label">Capital</span>
              <span class="modal-stat-val">${country.capital}</span>
            </li>
            <li class="modal-stat-item">
              <span class="modal-stat-label">Population</span>
              <span class="modal-stat-val">${fmtNum(country.population)}</span>
            </li>
            <li class="modal-stat-item">
              <span class="modal-stat-label">Area</span>
              <span class="modal-stat-val">${fmtArea(country.area)}</span>
            </li>
            <li class="modal-stat-item">
              <span class="modal-stat-label">Landlocked</span>
              <span class="modal-stat-val">${country.landlocked ? 'Yes' : 'No'}</span>
            </li>
            <li class="modal-stat-item">
              <span class="modal-stat-label">UN Member</span>
              <span class="modal-stat-val">${country.unMember ? 'Yes' : 'No'}</span>
            </li>
          </ul>
        </div>
        <div>
          <p class="modal-section-title">Identity</p>
          <ul class="modal-stat-list">
            <li class="modal-stat-item">
              <span class="modal-stat-label">Official name</span>
              <span class="modal-stat-val" style="font-size:0.8rem">${country.officialName}</span>
            </li>
            <li class="modal-stat-item">
              <span class="modal-stat-label">ISO code</span>
              <span class="modal-stat-val">${country.cca3}</span>
            </li>
            <li class="modal-stat-item">
              <span class="modal-stat-label">TLD</span>
              <span class="modal-stat-val">${country.tld.join(', ') || '—'}</span>
            </li>
            <li class="modal-stat-item">
              <span class="modal-stat-label">Region</span>
              <span class="modal-stat-val">${country.region}</span>
            </li>
            ${country.googleMaps ? `
            <li class="modal-stat-item">
              <span class="modal-stat-label">Map</span>
              <span class="modal-stat-val"><a href="${country.googleMaps}" target="_blank" rel="noopener" style="color:var(--accent)">Google Maps ↗</a></span>
            </li>` : ''}
          </ul>
        </div>
      </div>

      <!-- Visual stat bars (reduce-powered) -->
      <div class="modal-chart-section">
        <p class="modal-section-title">Global Share</p>
        <div class="modal-bar">
          <span class="modal-bar-label">Population</span>
          <div class="modal-bar-track">
            <div class="modal-bar-fill" style="width:0%" data-target="${popPct}"></div>
          </div>
          <span class="modal-bar-val">${popPct < 0.01 ? '<0.01' : popPct}%</span>
        </div>
        <div class="modal-bar">
          <span class="modal-bar-label">Land area</span>
          <div class="modal-bar-track">
            <div class="modal-bar-fill" style="width:0%" data-target="${areaPct}"></div>
          </div>
          <span class="modal-bar-val">${areaPct < 0.01 ? '<0.01' : areaPct}%</span>
        </div>
      </div>

      <!-- Languages -->
      <div style="margin-top:24px">
        <p class="modal-section-title">Languages</p>
        <div class="modal-tags">${languagesHTML}</div>
      </div>

      <!-- Currencies -->
      <div style="margin-top:20px">
        <p class="modal-section-title">Currencies</p>
        <div class="modal-tags">${currenciesHTML}</div>
      </div>

      <!-- Timezones -->
      ${country.timezones.length ? `
      <div style="margin-top:20px">
        <p class="modal-section-title">Timezones</p>
        <div class="modal-tags">${timezonesHTML}${country.timezones.length > 4 ? `<span class="modal-tag">+${country.timezones.length - 4} more</span>` : ''}</div>
      </div>` : ''}

      <!-- Borders -->
      <div class="modal-borders-section" style="margin-top:24px">
        <p class="modal-section-title">Bordering Countries</p>
        <div class="modal-tags" style="gap:8px">${bordersHTML}</div>
      </div>
    </div>
  `;

  // Wire up favorite button
  container.querySelector('[data-action="fav"]')?.addEventListener('click', () => onFavToggle(country.cca3));

  // Wire up border buttons
  container.querySelectorAll('.modal-border-tag[data-cca3]').forEach(btn => {
    btn.addEventListener('click', () => onBorderClick(btn.dataset.cca3));
  });

  return container;
}

/**
 * Show a toast notification.
 * @param {string} message
 * @param {'star'|''} type
 */
export function showToast(message, type = '') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast${type ? ' ' + type : ''}`;
  toast.textContent = message;
  toast.setAttribute('role', 'status');
  container.appendChild(toast);
  setTimeout(() => {
    toast.classList.add('exit');
    setTimeout(() => toast.remove(), 250);
  }, 2500);
}

/**
 * Update the favorite button state on a card (without re-rendering the whole grid).
 * @param {string} cca3
 * @param {boolean} isFav
 */
export function updateCardFavBtn(cca3, isFav) {
  document.querySelectorAll(`.card-fav-btn[data-cca3="${cca3}"]`).forEach(btn => {
    btn.textContent = isFav ? '★' : '☆';
    btn.classList.toggle('active', isFav);
    btn.setAttribute('aria-pressed', String(isFav));
    btn.setAttribute('aria-label', `${isFav ? 'Remove from favorites' : 'Add to favorites'}: ${btn.closest('.country-card')?.querySelector('.card-name')?.textContent ?? ''}`);
  });
}