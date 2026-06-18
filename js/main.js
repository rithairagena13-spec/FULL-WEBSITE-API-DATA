/**
 * main.js — Wiring layer
 * State, events, search/filter/sort, pagination, favorites, modal.
 * Imports from api.js and render.js — no fetch or DOM-building here.
 */

import {
  fetchAllCountries,
  fetchCountryWithBorders,
  computeGlobalStats
} from './api.js';

import {
  renderGrid,
  renderPagination,
  renderModalContent,
  showToast,
  updateCardFavBtn,
  abbreviate
} from './render.js';

// ─── STATE ───────────────────────────────────────────────────────────────────

const state = {
  allCountries: [],       // raw full list (transformed)
  filtered: [],           // after search + filter + sort
  currentPage: 1,
  perPage: 24,
  searchQuery: '',
  regionFilter: '',
  sortKey: 'name-asc',
  favorites: new Set(),   // cca3 codes
  activeView: 'home',     // 'home' | 'favorites'
  modal: {
    open: false,
    cca3: null
  }
};

// ─── DOM REFS ─────────────────────────────────────────────────────────────────

const $grid         = document.getElementById('countries-grid');
const $favGrid      = document.getElementById('favorites-grid');
const $pagination   = document.getElementById('pagination');
const $search       = document.getElementById('search-input');
const $region       = document.getElementById('region-filter');
const $sort         = document.getElementById('sort-select');
const $resultsCount = document.getElementById('results-count');
const $favCount     = document.getElementById('fav-count');
const $stateLoading = document.getElementById('state-loading');
const $stateError   = document.getElementById('state-error');
const $stateEmpty   = document.getElementById('state-empty');
const $errorMsg     = document.getElementById('error-message');
const $emptyMsg     = document.getElementById('empty-message');
const $modalOverlay = document.getElementById('modal-overlay');
const $modal        = document.getElementById('modal');
const $modalLoading = document.getElementById('modal-loading');
const $modalContent = document.getElementById('modal-content');
const $modalClose   = document.getElementById('modal-close');
const $retryBtn     = document.getElementById('retry-btn');
const $clearFilters = document.getElementById('clear-filters-btn');
const $heroExplore  = document.getElementById('hero-explore-btn');
const $logoBtn      = document.getElementById('logo-btn');
const $navBtns      = document.querySelectorAll('.nav-btn');
const $viewExplore  = document.getElementById('view-explore');
const $viewFavs     = document.getElementById('view-favorites');
const $favEmpty     = document.getElementById('fav-empty');

// ─── DEBOUNCE ─────────────────────────────────────────────────────────────────

/**
 * Debounce — stretch goal. Prevents search firing on every keystroke.
 * @param {Function} fn
 * @param {number} delay  ms
 */
function debounce(fn, delay) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

// ─── FILTER + SORT ────────────────────────────────────────────────────────────

/**
 * Apply current search, region filter, and sort to allCountries.
 * Uses filter, map-derived values, and sort — array methods throughout.
 */
function applyFilters() {
  const q = state.searchQuery.toLowerCase().trim();
  const region = state.regionFilter;

  // filter
  let result = state.allCountries.filter(c => {
    const matchesSearch = !q ||
      c.name.toLowerCase().includes(q) ||
      c.capital.toLowerCase().includes(q) ||
      c.cca3.toLowerCase().includes(q);
    const matchesRegion = !region || c.region === region;
    return matchesSearch && matchesRegion;
  });

  // sort
  result = result.sort((a, b) => {
    switch (state.sortKey) {
      case 'name-asc':  return a.name.localeCompare(b.name);
      case 'name-desc': return b.name.localeCompare(a.name);
      case 'pop-desc':  return b.population - a.population;
      case 'pop-asc':   return a.population - b.population;
      case 'area-desc': return b.area - a.area;
      default:          return 0;
    }
  });

  state.filtered = result;
  state.currentPage = 1;
}

// ─── RENDER PAGE ─────────────────────────────────────────────────────────────

function renderPage() {
  const { filtered, currentPage, perPage } = state;
  const totalPages = Math.ceil(filtered.length / perPage);
  const start = (currentPage - 1) * perPage;
  const slice = filtered.slice(start, start + perPage);

  // Update results count
  $resultsCount.textContent = filtered.length === state.allCountries.length
    ? `Showing all ${filtered.length} countries`
    : `${filtered.length} countr${filtered.length === 1 ? 'y' : 'ies'} found`;

  // Show / hide states
  showState(slice.length === 0 ? 'empty' : 'results');

  if (slice.length > 0) {
    renderGrid($grid, slice, state.favorites,
      cca3 => openModal(cca3),
      cca3 => toggleFavorite(cca3)
    );
    renderPagination($pagination, currentPage, totalPages, page => {
      state.currentPage = page;
      renderPage();
      window.scrollTo({ top: document.getElementById('controls-bar').offsetTop - 80, behavior: 'smooth' });
    });
  }

  // Empty state message
  if (slice.length === 0) {
    const q = state.searchQuery;
    const r = state.regionFilter;
    if (q && r) $emptyMsg.textContent = `No countries match "${q}" in ${r}.`;
    else if (q) $emptyMsg.textContent = `No countries match "${q}".`;
    else if (r) $emptyMsg.textContent = `No countries found in ${r}.`;
    else $emptyMsg.textContent = 'Try adjusting your filters.';
  }
}

// ─── STATE HELPERS ────────────────────────────────────────────────────────────

function showState(which) {
  $stateLoading.classList.add('hidden');
  $stateError.classList.add('hidden');
  $stateEmpty.classList.add('hidden');
  $grid.style.display = '';
  $pagination.style.display = '';

  if (which === 'loading') {
    $stateLoading.classList.remove('hidden');
    $grid.style.display = 'none';
    $pagination.style.display = 'none';
  } else if (which === 'error') {
    $stateError.classList.remove('hidden');
    $grid.style.display = 'none';
    $pagination.style.display = 'none';
  } else if (which === 'empty') {
    $stateEmpty.classList.remove('hidden');
    $grid.style.display = 'none';
    $pagination.style.display = 'none';
  }
}

// ─── LOAD DATA ────────────────────────────────────────────────────────────────

async function loadCountries() {
  showState('loading');
  try {
    state.allCountries = await fetchAllCountries();
    applyFilters();
    renderPage();
    renderHeroStats();
  } catch (err) {
    showState('error');
    $errorMsg.textContent = err.message || 'Failed to load country data.';
  }
}

function renderHeroStats() {
  const stats = computeGlobalStats(state.allCountries);
  animateNumber('stat-countries',  stats.countryCount);
  animateNumber('stat-languages',  stats.languageCount);
  document.getElementById('stat-population').textContent = abbreviate(stats.totalPopulation);
  document.getElementById('stat-regions').textContent = stats.regionCount;
}

function animateNumber(id, target) {
  const el = document.getElementById(id);
  if (!el) return;
  let current = 0;
  const step = Math.ceil(target / 40);
  const timer = setInterval(() => {
    current = Math.min(current + step, target);
    el.textContent = current;
    if (current >= target) clearInterval(timer);
  }, 30);
}

// ─── MODAL ────────────────────────────────────────────────────────────────────

async function openModal(cca3) {
  state.modal = { open: true, cca3 };
  $modalOverlay.classList.remove('hidden');
  $modalLoading.classList.remove('hidden');
  $modalContent.classList.add('hidden');
  $modalContent.innerHTML = '';
  document.body.style.overflow = 'hidden';
  $modalClose.focus();

  try {
    // fetchCountryWithBorders uses Promise.all internally
    const { country, borders } = await fetchCountryWithBorders(cca3);

    $modalLoading.classList.add('hidden');

    const contentEl = renderModalContent(
      country,
      borders,
      state.favorites.has(cca3),
      () => {
        toggleFavorite(cca3);
        // update the modal fav button
        const btn = $modalContent.querySelector('[data-action="fav"]');
        if (btn) {
          const isFav = state.favorites.has(cca3);
          btn.textContent = isFav ? '★ Saved' : '☆ Save';
          btn.classList.toggle('active', isFav);
        }
      },
      (borderCca3) => {
        closeModal();
        setTimeout(() => openModal(borderCca3), 200);
      }
    );

    $modalContent.appendChild(contentEl);
    $modalContent.classList.remove('hidden');

    // Animate stat bars after render
    requestAnimationFrame(() => {
      $modalContent.querySelectorAll('.modal-bar-fill').forEach(bar => {
        const target = parseFloat(bar.dataset.target) || 0;
        const display = Math.max(target, target < 0.01 && target > 0 ? 0.3 : 0);
        bar.style.width = display + '%';
      });
    });

  } catch (err) {
    $modalLoading.innerHTML = `
      <span style="font-size:2rem">⚠️</span>
      <p style="color:var(--text-muted)">${err.message}</p>
      <button class="retry-btn" onclick="document.getElementById('modal-overlay').classList.add('hidden')">Close</button>
    `;
  }
}

function closeModal() {
  $modalOverlay.classList.add('hidden');
  $modalContent.innerHTML = '';
  document.body.style.overflow = '';
  state.modal = { open: false, cca3: null };
}

// ─── FAVORITES ────────────────────────────────────────────────────────────────

function toggleFavorite(cca3) {
  const wasFav = state.favorites.has(cca3);
  if (wasFav) {
    state.favorites.delete(cca3);
  } else {
    state.favorites.add(cca3);
  }

  updateCardFavBtn(cca3, !wasFav);
  updateFavCount();

  const country = state.allCountries.find(c => c.cca3 === cca3);
  const name = country?.name ?? cca3;
  showToast(wasFav ? `Removed ${name} from favorites` : `★ Saved ${name}`, wasFav ? '' : 'star');

  // If favorites view is active, re-render it
  if (state.activeView === 'favorites') renderFavoritesView();
}

function updateFavCount() {
  const count = state.favorites.size;
  $favCount.textContent = count;
  $favCount.dataset.zero = count === 0 ? 'true' : 'false';
}

function renderFavoritesView() {
  const favCountries = state.allCountries.filter(c => state.favorites.has(c.cca3));
  if (favCountries.length === 0) {
    $favEmpty.style.display = 'flex';
    $favGrid.style.display = 'none';
  } else {
    $favEmpty.style.display = 'none';
    $favGrid.style.display = '';
    renderGrid($favGrid, favCountries, state.favorites,
      cca3 => openModal(cca3),
      cca3 => toggleFavorite(cca3)
    );
  }
}

// ─── VIEW SWITCHING ───────────────────────────────────────────────────────────

function switchView(view) {
  state.activeView = view;

  $navBtns.forEach(btn => btn.classList.toggle('active', btn.dataset.view === view));

  if (view === 'home') {
    $viewExplore.classList.remove('hidden');
    $viewFavs.classList.add('hidden');
  } else {
    $viewExplore.classList.add('hidden');
    $viewFavs.classList.remove('hidden');
    renderFavoritesView();
  }
}

// ─── EVENTS ───────────────────────────────────────────────────────────────────

// Debounced search
const handleSearch = debounce((value) => {
  state.searchQuery = value;
  applyFilters();
  renderPage();
}, 280);

$search.addEventListener('input', e => handleSearch(e.target.value));

$region.addEventListener('change', e => {
  state.regionFilter = e.target.value;
  applyFilters();
  renderPage();
});

$sort.addEventListener('change', e => {
  state.sortKey = e.target.value;
  applyFilters();
  renderPage();
});

$retryBtn.addEventListener('click', loadCountries);

$clearFilters.addEventListener('click', () => {
  state.searchQuery = '';
  state.regionFilter = '';
  $search.value = '';
  $region.value = '';
  applyFilters();
  renderPage();
});

$modalClose.addEventListener('click', closeModal);
$modalOverlay.addEventListener('click', e => {
  if (e.target === $modalOverlay) closeModal();
});

// Keyboard: Escape closes modal
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && state.modal.open) closeModal();
});

// Hero CTA scrolls down to the controls
$heroExplore.addEventListener('click', () => {
  document.getElementById('controls-bar').scrollIntoView({ behavior: 'smooth', block: 'start' });
});

// Logo resets to home explore view
$logoBtn.addEventListener('click', e => {
  e.preventDefault();
  switchView('home');
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

// Nav buttons
$navBtns.forEach(btn => {
  btn.addEventListener('click', () => switchView(btn.dataset.view));
});

// ─── INIT ─────────────────────────────────────────────────────────────────────

loadCountries();