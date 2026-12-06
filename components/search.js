import i18next from './i18n.js';

const SEARCH_DEBOUNCE_MS = 250;
const MAX_RESULTS_PER_GROUP = 5;

export function initSearch(earth, countriesData, eventsBundle) {
  const searchInput = document.getElementById('search');
  const searchResults = document.getElementById('searchResults');
  if (!searchInput || !searchResults) return;

  const allMarkers = Object.values(eventsBundle?.markersByCategory || {}).flat();
  const countries = countriesData?.features || [];
  let debounceTimerId = null;

  function hideResults() {
    searchResults.classList.add('hidden');
  }

  function renderResults(query) {
    if (!query) {
      hideResults();
      searchResults.replaceChildren();
      return;
    }

    const matchedCountries = [];
    for (let i = 0; i < countries.length && matchedCountries.length < MAX_RESULTS_PER_GROUP; i++) {
      const country = countries[i];
      const name = country.properties.NAME || country.properties.ADMIN || '';
      if (name.toLowerCase().startsWith(query)) {
        matchedCountries.push(country);
      }
    }

    const matchedMarkers = [];
    for (let i = 0; i < allMarkers.length && matchedMarkers.length < MAX_RESULTS_PER_GROUP; i++) {
      const marker = allMarkers[i];
      if (marker.label.toLowerCase().includes(query)) {
        matchedMarkers.push(marker);
      }
    }

    const fragment = document.createDocumentFragment();

    if (matchedCountries.length === 0 && matchedMarkers.length === 0) {
      const li = document.createElement('li');
      li.className = 'p-3 text-zinc-400';
      li.textContent = i18next.t('noResults');
      fragment.appendChild(li);
    } else {
      for (const country of matchedCountries) {
        const li = document.createElement('li');
        li.className =
          'p-3 hover:bg-zinc-700 cursor-pointer border-b border-zinc-700/50 flex justify-between items-center';

        const span = document.createElement('span');
        span.textContent = `🌍 ${country.properties.NAME || country.properties.ADMIN}`;
        li.appendChild(span);

        li.addEventListener('click', () => {
          searchInput.value = '';
          hideResults();
          const center = country.__centroid;
          if (center) {
            earth.pointOfView({ lat: center.lat, lng: center.lng, altitude: 1.5 }, 1000);
          }
        });
        fragment.appendChild(li);
      }

      for (const marker of matchedMarkers) {
        const li = document.createElement('li');
        li.className =
          'p-3 hover:bg-zinc-700 cursor-pointer border-b border-zinc-700/50 flex flex-col';

        const titleSpan = document.createElement('span');
        titleSpan.textContent = `⚠️ ${marker.label}`;

        const categorySpan = document.createElement('span');
        categorySpan.className = 'text-xs text-zinc-400';
        categorySpan.textContent = i18next.t(marker.categoryId, { defaultValue: marker.category });

        li.append(titleSpan, categorySpan);
        li.addEventListener('click', () => {
          searchInput.value = '';
          hideResults();
          earth.pointOfView({ lat: marker.lat, lng: marker.lng, altitude: 0.5 }, 1000);
        });
        fragment.appendChild(li);
      }
    }

    searchResults.replaceChildren(fragment);
    searchResults.classList.remove('hidden');
  }

  searchInput.addEventListener('input', e => {
    clearTimeout(debounceTimerId);
    const query = e.target.value.toLowerCase().trim();
    debounceTimerId = setTimeout(() => renderResults(query), SEARCH_DEBOUNCE_MS);
  });

  // Prevent form submission from reloading the page
  searchInput.form?.addEventListener('submit', e => e.preventDefault());

  document.addEventListener('click', e => {
    if (!searchInput.contains(e.target) && !searchResults.contains(e.target)) {
      hideResults();
    }
  });
}
