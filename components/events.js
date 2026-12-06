import { fetchAllEvents, extractEventCoords } from './api.js';
import i18next from './i18n.js';

export const EVENT_CATEGORIES = {
  wildfires: { color: '#ff4500', defaultTitle: 'Wildfires' },
  seaLakeIce: { color: '#1e90ff', defaultTitle: 'Sea/Lake Ice' },
  volcanoes: { color: '#ff00ff', defaultTitle: 'Volcanoes' },
  severeStorms: { color: '#f0f0f0', defaultTitle: 'Severe Storms' },
  earthquakes: { color: '#ffd700', defaultTitle: 'Earthquakes' },
  floods: { color: '#00ffff', defaultTitle: 'Floods' }
};

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildMarkersByCategory(events) {
  const markersByCategory = {};
  for (const key of Object.keys(EVENT_CATEGORIES)) {
    markersByCategory[key] = [];
  }

  for (let i = 0; i < events.length; i++) {
    const event = events[i];
    const categoryId = event?.categories?.[0]?.id;
    const categoryConfig = EVENT_CATEGORIES[categoryId];
    if (!categoryConfig) continue;

    const coords = extractEventCoords(event);
    if (!coords) continue;

    const eventUrl = event.url || event.sources?.[0]?.url || event.link || null;

    markersByCategory[categoryId].push({
      id: event.id,
      lat: coords.lat,
      lng: coords.lng,
      color: categoryConfig.color,
      label: event.title || 'Unknown event',
      categoryId,
      category: event.categories?.[0]?.title || categoryConfig.defaultTitle,
      url: eventUrl,
      pulsePhase: Math.random(),
      pulsePeriodSec: 1.8 + Math.random() * 1.4
    });
  }

  return markersByCategory;
}

export async function loadData(earth, pulsingRings) {
  const data = await fetchAllEvents();
  const markersByCategory = buildMarkersByCategory(data.events);

  // Configure static point layer properties once (avoid triggering Kapsule updates on every filter toggle)
  earth
    .pointAltitude(0.012)
    .pointRadius(0.22)
    .pointResolution(8)
    .pointsTransitionDuration(0)
    .pointColor('color')
    .pointLabel(d => {
      const translatedCategory = i18next.t(d.categoryId, { defaultValue: d.category });
      return `
        <strong>${escapeHtml(d.label)}</strong><br/>
        <div style="font-size:11px;opacity:0.9;margin-top:4px;">
          ${escapeHtml(i18next.t('type'))}: ${escapeHtml(translatedCategory)}<br/>
          Lat: ${d.lat.toFixed(2)}°<br/>
          Lng: ${d.lng.toFixed(2)}°
        </div>
      `;
    });

  const checkboxes = Array.from(
    document.querySelectorAll('#filters-container input[type="checkbox"]')
  );

  function updateGlobeData() {
    const activeMarkers = [];
    for (let i = 0; i < checkboxes.length; i++) {
      const checkbox = checkboxes[i];
      if (!checkbox.checked) continue;
      const list = markersByCategory[checkbox.id];
      if (list) {
        for (let j = 0; j < list.length; j++) {
          activeMarkers.push(list[j]);
        }
      }
    }

    earth.pointsData(activeMarkers);
    if (pulsingRings) {
      pulsingRings.setMarkers(activeMarkers);
    }
  }

  for (const checkbox of checkboxes) {
    checkbox.addEventListener('change', updateGlobeData);
  }

  updateGlobeData();

  return {
    events: data.events,
    markersByCategory
  };
}
