const EONET_BASE_URL = 'https://eonet.gsfc.nasa.gov/api/v3/events';
const USGS_EARTHQUAKES_URL = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson';

const EONET_CATEGORY_QUERIES = [
  { id: 'wildfires', query: 'status=open&category=wildfires&limit=200' },
  { id: 'volcanoes', query: 'status=open&category=volcanoes&limit=100' },
  { id: 'severeStorms', query: 'status=all&category=severeStorms&days=60&limit=100' },
  { id: 'seaLakeIce', query: 'status=open&category=seaLakeIce&limit=100' },
  { id: 'floods', query: 'status=all&category=floods&days=60&limit=100' }
];

const countryCache = new Map();
const pendingCountryRequests = new Map();
let restCountriesUnavailable = false;

/**
 * Extracts a valid { lat, lng } coordinate pair from an EONET event geometry.
 * Uses the latest geometry entry and computes a centroid for Polygon geometries (e.g. floods).
 */
export function extractEventCoords(event) {
  const geometries = event?.geometry;
  if (!Array.isArray(geometries) || geometries.length === 0) return null;

  const latest = geometries[geometries.length - 1];
  if (!latest?.coordinates) return null;

  let lng;
  let lat;

  if (latest.type === 'Point' && Array.isArray(latest.coordinates)) {
    [lng, lat] = latest.coordinates;
  } else if (latest.type === 'Polygon' && Array.isArray(latest.coordinates[0])) {
    const ring = latest.coordinates[0];
    if (ring.length === 0) return null;

    let sumLng = 0;
    let sumLat = 0;
    let count = 0;
    for (let i = 0; i < ring.length; i++) {
      const point = ring[i];
      if (Array.isArray(point) && Number.isFinite(point[0]) && Number.isFinite(point[1])) {
        sumLng += point[0];
        sumLat += point[1];
        count++;
      }
    }
    if (count === 0) return null;
    lng = sumLng / count;
    lat = sumLat / count;
  } else if (Array.isArray(latest.coordinates) && typeof latest.coordinates[0] === 'number') {
    [lng, lat] = latest.coordinates;
  }

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;

  return { lat, lng };
}

async function fetchJson(url) {
  // No Content-Type header on GET avoids unnecessary CORS preflight OPTIONS requests
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} - ${response.statusText}`);
  }
  return response.json();
}

/**
 * Fetches NASA EONET categories and USGS earthquakes in parallel.
 * Uses Promise.allSettled so one failing upstream feed does not break the entire globe.
 */
export async function fetchAllEvents() {
  const eonetPromises = EONET_CATEGORY_QUERIES.map(({ query }) =>
    fetchJson(`${EONET_BASE_URL}?${query}`)
  );
  const usgsPromise = fetchJson(USGS_EARTHQUAKES_URL);

  const results = await Promise.allSettled([...eonetPromises, usgsPromise]);
  const events = [];
  let succeededCount = 0;

  for (let i = 0; i < EONET_CATEGORY_QUERIES.length; i++) {
    const result = results[i];
    if (result.status === 'fulfilled' && Array.isArray(result.value?.events)) {
      succeededCount++;
      for (const ev of result.value.events) {
        events.push(ev);
      }
    } else if (result.status === 'rejected') {
      console.warn(`EONET (${EONET_CATEGORY_QUERIES[i].id}) indisponible :`, result.reason);
    }
  }

  const usgsResult = results[results.length - 1];
  if (usgsResult.status === 'fulfilled' && Array.isArray(usgsResult.value?.features)) {
    succeededCount++;
    for (const feature of usgsResult.value.features) {
      const coords = feature?.geometry?.coordinates;
      if (!Array.isArray(coords) || coords.length < 2) continue;

      events.push({
        id: feature.id,
        title: feature.properties?.title || 'Earthquake',
        url: feature.properties?.url || null,
        geometry: [{
          type: 'Point',
          coordinates: [coords[0], coords[1]]
        }],
        categories: [{ id: 'earthquakes', title: 'Earthquakes' }]
      });
    }
  } else if (usgsResult.status === 'rejected') {
    console.warn('USGS Earthquakes indisponible :', usgsResult.reason);
  }

  if (succeededCount === 0) {
    throw new Error('Toutes les sources de données sont indisponibles.');
  }

  return { events };
}

export async function fetchCountriesGeoJson() {
  return fetchJson(`${import.meta.env.BASE_URL}datasets/ne_110m_admin_0_countries.geojson`);
}

/**
 * Fetches country metadata from RestCountries with caching, in-flight deduplication,
 * and automatic circuit-breaker if the legacy v3.1 endpoint is deprecated/unavailable.
 */
export async function fetchCountryDetails(isoCode) {
  if (!isoCode || isoCode === '-99' || restCountriesUnavailable) return null;
  if (countryCache.has(isoCode)) return countryCache.get(isoCode);
  if (pendingCountryRequests.has(isoCode)) return pendingCountryRequests.get(isoCode);

  const request = fetchJson(
    `https://restcountries.com/v3.1/alpha/${encodeURIComponent(isoCode)}?fields=cca3,flags,capital,timezones,languages,population`
  )
    .then(data => {
      if (data && data.success === false) {
        restCountriesUnavailable = true;
        return null;
      }
      const country = Array.isArray(data) ? data[0] : data;
      if (country && (country.cca3 || country.population || country.flags)) {
        countryCache.set(isoCode, country);
        return country;
      }
      return null;
    })
    .catch(() => {
      restCountriesUnavailable = true;
      return null;
    })
    .finally(() => {
      pendingCountryRequests.delete(isoCode);
    });

  pendingCountryRequests.set(isoCode, request);
  return request;
}
