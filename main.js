import * as THREE from 'three';
import Globe from 'globe.gl';
import i18next, { updateDOMTranslation } from './components/i18n.js';
import { loadCountries } from './components/countries.js';
import { loadData } from './components/events.js';
import { initSearch } from './components/search.js';
import { createPulsingRingsLayer } from './components/pulsingRings.js';
import { renderLocationInfoBox } from './components/locationInfoBox.js';

const earthDiv = document.getElementById('globe');
const locationInfoBoxElement = document.getElementById('location-info-box');
const loadingElement = document.getElementById('loading');
const movementButton = document.getElementById('movement');
const zoomOutButton = document.getElementById('zoomOut');

const ICON_PAUSE = `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-6">
  <path stroke-linecap="round" stroke-linejoin="round" d="M15.75 5.25v13.5m-7.5-13.5v13.5" />
</svg>`;

const ICON_PLAY = `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-6">
  <path stroke-linecap="round" stroke-linejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.347a1.125 1.125 0 0 1 0 1.972l-11.54 6.347a1.125 1.125 0 0 1-1.667-.986V5.653Z" />
</svg>`;

function getGlobeSize() {
  return {
    width: earthDiv.clientWidth || window.innerWidth,
    height: earthDiv.clientHeight || window.innerHeight
  };
}

function isMobileViewport() {
  return window.matchMedia('(max-width: 767px)').matches;
}

const initialSize = getGlobeSize();

// Pass config options to the Kapsule factory so animateIn and rendererConfig take effect
const earth = Globe({
  animateIn: false,
  rendererConfig: {
    antialias: true,
    powerPreference: 'high-performance'
  }
})(earthDiv)
  .globeImageUrl('assets/earth-blue-marble.jpg')
  .bumpImageUrl('assets/earth-topology.png')
  .backgroundImageUrl('assets/night-sky.png')
  .width(initialSize.width)
  .height(initialSize.height);

// Cap pixel ratio to prevent 4K/HiDPI fill-rate bottlenecks on integrated GPUs
earth.renderer().setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));

let resizeRafId = null;
window.addEventListener('resize', () => {
  if (resizeRafId !== null) return;
  resizeRafId = requestAnimationFrame(() => {
    resizeRafId = null;
    const { width, height } = getGlobeSize();
    earth.width(width);
    earth.height(height);
  });
});

let isAutoRotateEnabled = true;
const controls = earth.controls();
controls.autoRotate = isAutoRotateEnabled;
controls.autoRotateSpeed = 0.35;

requestAnimationFrame(() => {
  earth.pointOfView({ lat: 0, lng: 0, altitude: isMobileViewport() ? 3.9 : 2.8 }, 0);
});

// GPU-instanced pulsing rings (1 draw call for all active events)
const pulsingRings = createPulsingRingsLayer(earth);

// Lightweight cloud sphere (48x48 segments, MeshLambertMaterial, depthWrite off, raycast skipped)
let cloudsMesh = null;
new THREE.TextureLoader().load('assets/clouds.png', cloudsTexture => {
  cloudsMesh = new THREE.Mesh(
    new THREE.SphereGeometry(earth.getGlobeRadius() * 1.002, 48, 48),
    new THREE.MeshLambertMaterial({
      map: cloudsTexture,
      transparent: true,
      depthWrite: false
    })
  );
  cloudsMesh.raycast = () => {};
  earth.scene().add(cloudsMesh);
});

// Unified delta-time animation loop (auto-pauses when tab is hidden)
const CLOUD_ROTATION_RAD_PER_SEC = (-0.3 * Math.PI) / 180;
let animationRafId = null;
let lastFrameTime = performance.now();

function animate(now) {
  animationRafId = requestAnimationFrame(animate);
  const deltaSec = Math.min((now - lastFrameTime) / 1000, 0.1);
  lastFrameTime = now;

  if (cloudsMesh) {
    cloudsMesh.rotation.y += CLOUD_ROTATION_RAD_PER_SEC * deltaSec;
  }
  pulsingRings.update(deltaSec);
}

function startLoop() {
  if (animationRafId !== null) return;
  lastFrameTime = performance.now();
  animationRafId = requestAnimationFrame(animate);
}

function stopLoop() {
  if (animationRafId === null) return;
  cancelAnimationFrame(animationRafId);
  animationRafId = null;
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    stopLoop();
    earth.pauseAnimation();
  } else {
    earth.resumeAnimation();
    startLoop();
  }
});

startLoop();

// Pause auto-rotation only while dragging the globe, respecting user's manual toggle
earthDiv.addEventListener('pointerdown', () => {
  controls.autoRotate = false;
});

window.addEventListener('pointerup', () => {
  controls.autoRotate = isAutoRotateEnabled;
});

window.addEventListener('pointercancel', () => {
  controls.autoRotate = isAutoRotateEnabled;
});

function updateMovementButton() {
  const label = isAutoRotateEnabled ? i18next.t('stop') : i18next.t('start');
  movementButton.innerHTML = isAutoRotateEnabled ? ICON_PAUSE : ICON_PLAY;
  movementButton.setAttribute('aria-label', label);
  movementButton.setAttribute('title', label);
}

movementButton.addEventListener('click', () => {
  isAutoRotateEnabled = !isAutoRotateEnabled;
  controls.autoRotate = isAutoRotateEnabled;
  updateMovementButton();
});

zoomOutButton.addEventListener('click', () => {
  earth.pointOfView({ lat: 0, lng: 0, altitude: isMobileViewport() ? 3.9 : 2.5 }, 1000);
});

let justOpenedInfoBox = false;

function closeInfoBox() {
  locationInfoBoxElement.classList.remove('open');
}

window.addEventListener('click', e => {
  if (justOpenedInfoBox) {
    justOpenedInfoBox = false;
    return;
  }
  if (!locationInfoBoxElement.classList.contains('open')) return;
  if (!locationInfoBoxElement.contains(e.target)) {
    closeInfoBox();
  }
});

earth.onGlobeClick(({ lat, lng }) => {
  earth.pointOfView({ lat, lng, altitude: 0.5 }, 1000);
});

earth.onPointClick(point => {
  justOpenedInfoBox = true;
  renderLocationInfoBox(
    locationInfoBoxElement,
    {
      id: point.id,
      name: point.label,
      type: point.category,
      categoryId: point.categoryId,
      lat: point.lat,
      lng: point.lng,
      url: point.url
    },
    closeInfoBox
  );
  locationInfoBoxElement.classList.add('open');
  requestAnimationFrame(() => {
    justOpenedInfoBox = false;
  });
});

updateDOMTranslation();
updateMovementButton();

Promise.all([loadCountries(earth), loadData(earth, pulsingRings)])
  .then(([countriesData, eventsBundle]) => {
    initSearch(earth, countriesData, eventsBundle);

    loadingElement.classList.add('opacity-0');
    setTimeout(() => {
      loadingElement.classList.add('hidden');
    }, 600);
  })
  .catch(error => {
    console.error('Erreur lors du chargement des données :', error);
    const errorHeading = document.createElement('h1');
    errorHeading.className = 'text-white text-lg font-medium text-center';
    errorHeading.textContent = i18next.t('loadError');
    loadingElement.replaceChildren(errorHeading);
  });
