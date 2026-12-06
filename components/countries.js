import { fetchCountriesGeoJson, fetchCountryDetails } from './api.js';

const LOCAL_COUNTRY_METADATA = {
  FRA: { capital: 'Paris', tz: 'UTC+01:00', lang: 'Français' },
  ESP: { capital: 'Madrid', tz: 'UTC+01:00', lang: 'Español' },
  DEU: { capital: 'Berlin', tz: 'UTC+01:00', lang: 'Deutsch' },
  ITA: { capital: 'Rome', tz: 'UTC+01:00', lang: 'Italiano' },
  GBR: { capital: 'London', tz: 'UTC+00:00', lang: 'English' },
  PRT: { capital: 'Lisbon', tz: 'UTC+00:00', lang: 'Português' },
  BEL: { capital: 'Brussels', tz: 'UTC+01:00', lang: 'Français, Nederlands' },
  CHE: { capital: 'Bern', tz: 'UTC+01:00', lang: 'Deutsch, Français, Italiano' },
  NLD: { capital: 'Amsterdam', tz: 'UTC+01:00', lang: 'Nederlands' },
  POL: { capital: 'Warsaw', tz: 'UTC+01:00', lang: 'Polski' },
  SWE: { capital: 'Stockholm', tz: 'UTC+01:00', lang: 'Svenska' },
  NOR: { capital: 'Oslo', tz: 'UTC+01:00', lang: 'Norsk' },
  USA: { capital: 'Washington, D.C.', tz: 'UTC-05:00', lang: 'English' },
  CAN: { capital: 'Ottawa', tz: 'UTC-05:00', lang: 'English, Français' },
  MEX: { capital: 'Mexico City', tz: 'UTC-06:00', lang: 'Español' },
  BRA: { capital: 'Brasília', tz: 'UTC-03:00', lang: 'Português' },
  ARG: { capital: 'Buenos Aires', tz: 'UTC-03:00', lang: 'Español' },
  CHL: { capital: 'Santiago', tz: 'UTC-04:00', lang: 'Español' },
  COL: { capital: 'Bogotá', tz: 'UTC-05:00', lang: 'Español' },
  PER: { capital: 'Lima', tz: 'UTC-05:00', lang: 'Español' },
  JPN: { capital: 'Tokyo', tz: 'UTC+09:00', lang: '日本語' },
  CHN: { capital: 'Beijing', tz: 'UTC+08:00', lang: '中文' },
  IND: { capital: 'New Delhi', tz: 'UTC+05:30', lang: 'हिन्दी, English' },
  KOR: { capital: 'Seoul', tz: 'UTC+09:00', lang: '한국어' },
  IDN: { capital: 'Jakarta', tz: 'UTC+07:00', lang: 'Bahasa Indonesia' },
  AUS: { capital: 'Canberra', tz: 'UTC+10:00', lang: 'English' },
  NZL: { capital: 'Wellington', tz: 'UTC+12:00', lang: 'English, Māori' },
  RUS: { capital: 'Moscow', tz: 'UTC+03:00', lang: 'Русский' },
  TUR: { capital: 'Ankara', tz: 'UTC+03:00', lang: 'Türkçe' },
  MAR: { capital: 'Rabat', tz: 'UTC+01:00', lang: 'العربية, Amazigh' },
  DZA: { capital: 'Algiers', tz: 'UTC+01:00', lang: 'العربية, Amazigh' },
  EGY: { capital: 'Cairo', tz: 'UTC+02:00', lang: 'العربية' },
  ZAF: { capital: 'Pretoria', tz: 'UTC+02:00', lang: 'English, Zulu, Afrikaans' },
  NGA: { capital: 'Abuja', tz: 'UTC+01:00', lang: 'English' },
  COD: { capital: 'Kinshasa', tz: 'UTC+01:00', lang: 'Français' },
  SAU: { capital: 'Riyadh', tz: 'UTC+03:00', lang: 'العربية' },
  UKR: { capital: 'Kyiv', tz: 'UTC+02:00', lang: 'Українська' }
};

const ISO2_OVERRIDES = {
  FRA: 'fr',
  NOR: 'no'
};

const HOVER_FETCH_DELAY_MS = 120;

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
    const preset = LOCAL_COUNTRY_METADATA[iso3];

    if (iso2) {
      countryFlagEl.src = `https://flagcdn.com/w80/${iso2}.png`;
      countryFlagEl.classList.remove('hidden');
    } else {
      countryFlagEl.classList.add('hidden');
    }

    const tz = preset?.tz || estimateUtcOffset(feature.__centroid?.lng ?? 0);
    countryTimeEl.textContent = preset?.capital ? `${preset.capital} (${tz})` : tz;
    countryLangEl.textContent = preset?.lang || props.SUBREGION || props.CONTINENT || 'N/A';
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

    const capital = data.capital?.[0] || LOCAL_COUNTRY_METADATA[data.cca3]?.capital || null;
    const firstTZ = LOCAL_COUNTRY_METADATA[data.cca3]?.tz || data.timezones?.[0] || 'N/A';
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
