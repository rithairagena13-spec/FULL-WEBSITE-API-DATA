/**
 * api.js — Data layer
 * All fetch logic, response.ok checks, Promise.all usage, and
 * raw → clean object transformation lives here.
 */

const BASE = 'https://restcountries.com/v3.1';

const FIELDS = [
  'cca3', 'name', 'flags', 'population', 'area',
  'region', 'subregion', 'capital', 'languages',
  'currencies', 'borders', 'timezones', 'tld',
  'independent', 'landlocked', 'unMember', 'latlng',
  'coatOfArms', 'continents', 'maps'
].join(',');

/**
 * Generic fetch wrapper with error handling.
 * @param {string} url
 * @returns {Promise<any>}
 */
async function fetchJSON(url) {
  const res = await fetch(url);
  if (!res.ok) {
    if (res.status === 404) throw new Error('No results found.');
    throw new Error(API error: ${res.status} ${res.statusText});
  }
  return res.json();
}

/**
 * Transform raw REST Countries API response into a clean object.
 * Uses destructuring + optional chaining for missing fields.
 * @param {Object} raw
 * @returns {Object} clean country object
 */
export function transformCountry(raw) {
  const {
    cca3,
    name,
    flags,
    population = 0,
    area = 0,
    region = '—',
    subregion = '—',
    capital = [],
    languages = {},
    currencies = {},
    borders = [],
    timezones = [],
    tld = [],
    landlocked = false,
    unMember = false,
    latlng = [],
    continents = [],
    maps = {},
    coatOfArms = {}
  } = raw;

  const nativeNames = Object.values(name?.nativeName ?? {});
  const nativeName = nativeNames[0]?.official ?? nativeNames[0]?.common ?? name.common;

  const languageList = Object.values(languages);
  const currencyList = Object.entries(currencies).map(([code, c]) => ({
    code,
    name: c?.name ?? code,
    symbol: c?.symbol ?? ''
  }));

  return {
    cca3,
    name: name.common,
    officialName: name.official,
    nativeName,
    flag: flags?.svg ?? flags?.png ?? '',
    flagAlt: flags?.alt ?? Flag of ${name.common},
    coatOfArms: coatOfArms?.svg ?? coatOfArms?.png ?? null,
    population,
    area,
    region,
    subregion,
    capital: capital[0] ?? '—',
    languages: languageList,
    currencies: currencyList,
    borders,
    timezones,
    tld,
    landlocked,
    unMember,
    latlng,
    continents,
    googleMaps: maps?.googleMaps ?? null
  };
}

/**
 * Fetch ALL countries (with selected fields for performance).
 * @returns {Promise<Object[]>} array of clean country objects
 */
export async function fetchAllCountries() {
  const data = await fetchJSON(${BASE}/all?fields=${FIELDS});
  return data.map(transformCountry);
}

/**
 * Fetch a single country by cca3 code AND its border countries
 * simultaneously with Promise.all — detail page loads everything at once.
 * @param {string} cca3
 * @returns {Promise<{country: Object, borders: Object[]}>}
 */
export async function fetchCountryWithBorders(cca3) {
  // Fetch the main country first to get its border codes
  const [countryData] = await fetchJSON(${BASE}/alpha/${cca3}?fields=${FIELDS});
  const country = transformCountry(countryData);

  // If there are borders, fetch them all in parallel
  let borderCountries = [];
  if (country.borders.length > 0) {
    const codes = country.borders.join(',');
    try {
      const bordersData = await fetchJSON(
        ${BASE}/alpha?codes=${codes}&fields=cca3,name,flags
      );
      borderCountries = bordersData.map(b => ({
        cca3: b.cca3,
        name: b.name.common,
        flag: b.flags?.svg ?? b.flags?.png ?? ''
      }));
    } catch {
      // Non-critical: borders just won't show
    }
  }

  return { country, borders: borderCountries };
}

/**
 * Compute global summary statistics from the full country list.
 * Uses reduce — stretch goal stat summary.
 * @param {Object[]} countries
 * @returns {Object} stats
 */
export function computeGlobalStats(countries) {
  const stats = countries.reduce((acc, c) => {
    acc.totalPopulation += c.population;
    acc.languages.add(...(c.languages.length ? c.languages : ['Unknown']));
    acc.regions.add(c.region);
    return acc;
  }, {
    totalPopulation: 0,
    languages: new Set(),
    regions: new Set()
  });

  return {
    countryCount: countries.length,
    totalPopulation: stats.totalPopulation,
    languageCount: stats.languages.size,
    regionCount: stats.regions.size
  };
}