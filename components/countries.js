import { fetchCountriesGeoJson, fetchCountryDetails } from './api.js';

const TIMEZONE_OVERRIDES = {
  FRA: 'UTC+01:00',
  GBR: 'UTC+00:00',
  USA: 'UTC-05:00',
  RUS: 'UTC+03:00',
  AUS: 'UTC+10:00',
  CHN: 'UTC+08:00',
  IND: 'UTC+05:30'
};

const ISO2_OVERRIDES = {
  FRA: 'fr',
  NOR: 'no'
};

const HOVER_FETCH_DELAY_MS = 120;

/**
 * Computes an approximate geographic center from a GeoJSON Polygon/MultiPolygon
 * using the largest ring's bounding box (avoids jumping to overseas territories or edge vertices).
 */
export function computeCountryCentroid(feature) {
  const geom = feature?.geometry;
  if (!geom?.coordinates) return { lat: 0, lng: 0 };

  let targetRing = null;
  if (geom.type === 'Polygon') {
    targetRing = geom.coordinates[0];
  } else if (geom.type === 'MultiPolygon') {
    let maxLen = -1;
    for (const poly of geom.coordinates) {
      const ring = poly[0];
      if (ring && ring.length > maxLen) {
        maxLen = ring.length;
        targetRing = ring;
      }
    }
  }

  if (!targetRing || targetRing.length === 0) return { lat: 0, lng: 0 };

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;

  for (let i = 0; i < targetRing.length; i++) {
    const [lng, lat] = targetRing[i];
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
  }

  return {
    lat: (minLat + maxLat) / 2,
    lng: (minLng + maxLng) / 2
  };
}

function estimateUtcOffset(lng) {
  const hours = Math.round(lng / 15);
  const sign = hours >= 0 ? '+' : '-';
  return `UTC${sign}${String(Math.abs(hours)).padStart(2, '0')}:00`;
}

function resolveIso2(props, iso3) {
  if (ISO2_OVERRIDES[iso3]) return ISO2_OVERRIDES[iso3];
  const candidate = props.ISO_A2 !== '-99' ? props.ISO_A2 : props.WB_A2;
  return candidate && candidate !== '-99' ? candidate.toLowerCase() : null;
}

export async function loadCountries(earth) {
  const countriesData = await fetchCountriesGeoJson();

  for (const feature of countriesData.features) {
    feature.__centroid = computeCountryCentroid(feature);
  }

  const infoCard = document.getElementById('countryInfoCard');
  const countryNameEl = document.getElementById('countryName');
  const countryFlagEl = document.getElementById('countryFlag');
  const countryTimeEl = document.getElementById('countryTime');
  const countryLangEl = document.getElementById('countryLang');
  const countryPopEl = document.getElementById('countryPop');

  let hoveredCountry = null;
  let hoverTimerId = null;
  let activeRequestToken = 0;

  const capColorAccessor = d => (d === hoveredCountry ? 'rgba(255, 255, 255, 0.28)' : 'rgba(0, 0, 0, 0)');

  function renderLocalFallback(feature, iso3) {
    const props = feature.properties || {};
    const iso2 = resolveIso2(props, iso3);

    if (iso2) {
      countryFlagEl.src = `https://flagcdn.com/w80/${iso2}.png`;
      countryFlagEl.classList.remove('hidden');
    } else {
      countryFlagEl.classList.add('hidden');
    }

    const tz = TIMEZONE_OVERRIDES[iso3] || estimateUtcOffset(feature.__centroid?.lng ?? 0);
    countryTimeEl.textContent = tz;
    countryLangEl.textContent = props.SUBREGION || props.CONTINENT || 'N/A';
    countryPopEl.textContent =
      typeof props.POP_EST === 'number' && props.POP_EST > 0
        ? props.POP_EST.toLocaleString()
        : 'N/A';
  }

  function renderCountryMetadata(data) {
    if (data.flags?.png) {
      countryFlagEl.src = data.flags.png;
      countryFlagEl.classList.remove('hidden');
    }

    const capital = data.capital?.[0] || null;
    const firstTZ = TIMEZONE_OVERRIDES[data.cca3] || data.timezones?.[0] || 'N/A';
    countryTimeEl.textContent = capital ? `${capital} (${firstTZ})` : firstTZ;

    if (data.languages) {
      countryLangEl.textContent = Object.values(data.languages).join(', ');
    }

    if (data.population) {
      countryPopEl.textContent = data.population.toLocaleString();
    }
  }

  earth
    .polygonsData(countriesData.features)
    .polygonAltitude(0.006)
    .polygonCapColor(capColorAccessor)
    // Passing null skips generating thousands of invisible side-wall triangles in three-globe
    .polygonSideColor(() => null)
    .polygonStrokeColor(() => 'rgba(255, 255, 255, 0.12)')
    .polygonCapCurvatureResolution(8)
    .polygonsTransitionDuration(0)
    .onPolygonHover(d => {
      if (d === hoveredCountry) return;

      hoveredCountry = d;
      earth.polygonCapColor(capColorAccessor);

      clearTimeout(hoverTimerId);
      const token = ++activeRequestToken;

      if (!d) {
        infoCard.classList.remove('opacity-100');
        infoCard.classList.add('opacity-0');
        return;
      }

      infoCard.classList.remove('opacity-0');
      infoCard.classList.add('opacity-100');
      countryNameEl.textContent = d.properties.NAME || d.properties.ADMIN || '';

      let isoCode = d.properties.ISO_A3;
      if (isoCode === '-99') {
        isoCode = d.properties.ADM0_A3;
      }

      // Render instant local GeoJSON metadata immediately (0ms latency)
      renderLocalFallback(d, isoCode);

      if (!isoCode || isoCode === '-99') return;

      hoverTimerId = setTimeout(async () => {
        const details = await fetchCountryDetails(isoCode);
        if (!details || token !== activeRequestToken) return;
        renderCountryMetadata(details);
      }, HOVER_FETCH_DELAY_MS);
    })
    .onPolygonClick((_d, _e, { lat, lng }) => {
      earth.pointOfView({ lat, lng, altitude: 0.5 }, 1000);
    });

  return countriesData;
}
