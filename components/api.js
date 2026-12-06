const EONET_BASE_URL = 'https://eonet.gsfc.nasa.gov/api/v3/events';
const USGS_EARTHQUAKES_URL = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson';

const EONET_CATEGORY_QUERIES = [
  { id: 'wildfires', query: 'status=open&category=wildfires&limit=200' },
  { id: 'volcanoes', query: 'status=open&category=volcanoes&limit=100' },
  { id: 'severeStorms', query: 'status=all&category=severeStorms&days=60&limit=100' },
  { id: 'seaLakeIce', query: 'status=open&category=seaLakeIce&limit=100' },
  { id: 'floods', query: 'status=all&category=floods&days=60&limit=100' }
];

export async function fetchCountryDetails() {
  return null;
}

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
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} - ${response.statusText}`);
  }
  return response.json();
}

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
