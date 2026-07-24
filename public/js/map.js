/**
 * VANTAGE UAV · map engine
 * ────────────────────────
 * MapLibre GL basemap (OpenFreeMap vector tiles) + fill-extrusion 3D
 * buildings + sky/light presets + deck.gl overlay layers (trail,
 * mission beacons, race gates, hostiles, multiplayer peers) + 2D
 * canvas weather particles.
 */
/* global maplibregl, deck */
import { S, G, CONTENT, $ } from './state.js';
import { CITIES, MAP_STYLES, WEATHER_FX } from './config.js';

export const MAP = { map: null, ready: false, overlay: null, buildingsOn: false };

const SKY_PRESET = {
  day:   { skyColor: '#8fc4ff', horizonColor: '#eaf4ff', fogColor: '#e8eef5', light: { anchor: 'viewport', color: '#ffffff', intensity: 0.42, position: [1.3, 90, 55] }, bld: '#cdd6e0' },
  dawn:  { skyColor: '#ffc4a3', horizonColor: '#ffe6cf', fogColor: '#f6e0d2', light: { anchor: 'viewport', color: '#ffd9b0', intensity: 0.36, position: [1.3, 110, 20] }, bld: '#d9c4b8' },
  dusk:  { skyColor: '#8f9fd0', horizonColor: '#f0b8a0', fogColor: '#d8cfd8', light: { anchor: 'viewport', color: '#ffb894', intensity: 0.3,  position: [1.3, 250, 15] }, bld: '#a9a4b8' },
  night: { skyColor: '#0b1224', horizonColor: '#20304f', fogColor: '#131a2a', light: { anchor: 'viewport', color: '#9fb6ff', intensity: 0.16, position: [1.3, 180, 60] }, bld: '#3c465a' },
};

export function styleUrl() {
  if (S.mapStyle === 'custom' && S.customStyleUrl) return S.customStyleUrl;
  return (MAP_STYLES[S.mapStyle] || MAP_STYLES.liberty).url;
}

export function initMap() {
  const city = CITIES[S.city];
  MAP.map = new maplibregl.Map({
    container: 'map',
    style: styleUrl(),
    center: city.c, zoom: city.zoom, pitch: 60, bearing: 20,
    maxPitch: 85, antialias: S.quality !== 'low', attributionControl: false,
  });
  MAP.map.addControl(new maplibregl.AttributionControl({ compact: true }));
  MAP.map.on('load', onStyleLoad);
  MAP.map.on('error', () => setLink('DEGRADED', 'warn'));
}

function onStyleLoad() {
  MAP.ready = true;
  addBuildings();
  applySky();
  applyLabels();
  initDeck();
  setLink('ONLINE', 'ok');
}

function setLink(text, cls) {
  const el = $('net-state');
  if (el) { el.textContent = text; el.dataset.state = cls; }
}

/** Locate the vector source that carries a `building` source-layer and add extrusions. */
function addBuildings() {
  MAP.buildingsOn = false;
  const style = MAP.map.getStyle();
  if (!style || !S.buildings) return;
  let src = null;
  for (const [id, s] of Object.entries(style.sources || {})) {
    if (s.type === 'vector') { src = id; if (/openmaptiles|openfreemap|planet/i.test(id)) break; }
  }
  if (!src) return;
  if (MAP.map.getLayer('vantage-3d-buildings')) MAP.map.removeLayer('vantage-3d-buildings');
  try {
    MAP.map.addLayer({
      id: 'vantage-3d-buildings', type: 'fill-extrusion', source: src, 'source-layer': 'building',
      minzoom: 13,
      paint: {
        'fill-extrusion-color': SKY_PRESET[S.sky].bld,
        'fill-extrusion-height': ['coalesce', ['get', 'render_height'], ['get', 'height'], 12],
        'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], ['get', 'min_height'], 0],
        'fill-extrusion-opacity': 0.92,
      },
    });
    MAP.buildingsOn = true;
  } catch { /* style without building layer */ }
}

export function applySky() {
  if (!MAP.ready) return;
  const p = SKY_PRESET[S.sky] || SKY_PRESET.day;
  const vis = WEATHER_FX[S.weather]?.vis ?? 1;
  try {
    MAP.map.setSky({
      'sky-color': p.skyColor, 'horizon-color': p.horizonColor, 'fog-color': p.fogColor,
      'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.75,
      'fog-ground-blend': Math.min(0.95, 0.5 + (1 - vis) * 0.5),
    });
    MAP.map.setLight(p.light);
    if (MAP.map.getLayer('vantage-3d-buildings')) {
      MAP.map.setPaintProperty('vantage-3d-buildings', 'fill-extrusion-color', p.bld);
    }
  } catch { /* older style spec */ }
}

export function applyLabels() {
  if (!MAP.ready) return;
  const style = MAP.map.getStyle();
  for (const layer of style.layers || []) {
    if (layer.type === 'symbol') {
      try { MAP.map.setLayoutProperty(layer.id, 'visibility', S.labels ? 'visible' : 'none'); } catch { /* locked */ }
    }
  }
}

export function switchStyle() {
  if (!MAP.map) return;
  MAP.ready = false;
  MAP.map.setStyle(styleUrl());
  MAP.map.once('styledata', () => setTimeout(onStyleLoad, 250));
}

export function flyToCity() {
  const c = CITIES[S.city];
  if (MAP.map) MAP.map.jumpTo({ center: c.c, zoom: c.zoom, pitch: 60, bearing: 20 });
}

/** Sample the tallest rendered building height under a screen point. */
export function buildingHeightAt(px, py) {
  if (!MAP.ready || !MAP.buildingsOn) return 0;
  try {
    const feats = MAP.map.queryRenderedFeatures([px, py], { layers: ['vantage-3d-buildings'] });
    let h = 0;
    for (const f of feats) h = Math.max(h, f.properties.render_height || f.properties.height || 12);
    return h;
  } catch { return 0; }
}

/* ── metric offsets helper (shared by missions / racing) ──────── */
export function offsetToLngLat(cityKey, dx, dy) {
  const c = CITIES[cityKey].c;
  const lat = c[1] + dy / 111320;
  const lng = c[0] + dx / (111320 * Math.cos(c[1] * Math.PI / 180));
  return [lng, lat];
}

/* ── deck.gl overlay ──────────────────────────────────────────── */
function initDeck() {
  if (typeof deck === 'undefined' || MAP.overlay) return;
  try {
    MAP.overlay = new deck.MapboxOverlay({ interleaved: false, layers: [] });
    MAP.map.addControl(MAP.overlay);
  } catch { MAP.overlay = null; }
}

let lastDeck = 0;
export function tickDeck(now) {
  if (!MAP.overlay || now - lastDeck < 100) return;
  lastDeck = now;
  const layers = [];
  const L = deck;

  if (G.trail.length > 1) {
    layers.push(new L.PathLayer({
      id: 'trail', data: [{ path: G.trail }],
      getPath: d => d.path, getColor: [23, 92, 229, 160], getWidth: 2.5,
      widthUnits: 'pixels', parameters: { depthTest: false },
    }));
  }

  if (G.mode === 'missions' && G.msn) {
    const pts = G.msn.wps.map((w, i) => ({
      pos: offsetToLngLat(S.city, w[0], w[1]), alt: w[2], i,
      active: i === G.wpIdx, done: i < G.wpIdx,
    }));
    layers.push(new L.ColumnLayer({
      id: 'beacons', data: pts, diskResolution: 20, radius: 26, extruded: true,
      getPosition: d => d.pos, getElevation: d => d.alt + 25,
      getFillColor: d => d.done ? [120, 200, 140, 70] : d.active ? [232, 89, 12, 190] : [23, 92, 229, 110],
    }));
    const act = pts.find(p => p.active);
    if (act) layers.push(new L.ScatterplotLayer({
      id: 'wp-ring', data: [act], getPosition: d => d.pos,
      getRadius: G.msn.radius, stroked: true, filled: false,
      getLineColor: [232, 89, 12, 230], getLineWidth: 4, lineWidthUnits: 'pixels',
    }));
  }

  if (G.mode === 'racing' && G.race) {
    const pts = G.race.gates.map((w, i) => ({
      pos: offsetToLngLat(G.race.city, w[0], w[1]), alt: w[2], i,
      active: i === G.gateIdx,
    }));
    layers.push(new L.ColumnLayer({
      id: 'gates', data: pts, diskResolution: 16, radius: 20, extruded: true,
      getPosition: d => d.pos, getElevation: d => d.alt + 30,
      getFillColor: d => d.active ? [232, 89, 12, 210] : [23, 92, 229, 90],
      updateTriggers: { getFillColor: G.gateIdx },
    }));
    const act = pts[G.gateIdx];
    if (act) layers.push(new L.ScatterplotLayer({
      id: 'gate-ring', data: [act], getPosition: d => d.pos,
      getRadius: 30, stroked: true, filled: false,
      getLineColor: [232, 89, 12, 240], getLineWidth: 5, lineWidthUnits: 'pixels',
    }));
  }

  if (G.mode === 'dogfight' && G.enemies.length) {
    layers.push(new L.ColumnLayer({
      id: 'enemy-beams', data: G.enemies, diskResolution: 10, radius: 6, extruded: true,
      getPosition: d => [d.lng, d.lat], getElevation: d => d.alt,
      getFillColor: [224, 49, 49, 90],
    }));
    layers.push(new L.ScatterplotLayer({
      id: 'enemies', data: G.enemies, getPosition: d => [d.lng, d.lat, d.alt],
      getRadius: 8, radiusMinPixels: 5, getFillColor: [224, 49, 49, 240],
      billboard: true, parameters: { depthTest: false },
    }));
  }

  if (G.peers.length) {
    layers.push(new L.ScatterplotLayer({
      id: 'peers', data: G.peers, getPosition: d => [d.p[0], d.p[1], d.alt || 0],
      getRadius: 7, radiusMinPixels: 5, getFillColor: [18, 130, 92, 240],
      parameters: { depthTest: false },
    }));
    if (L.TextLayer) layers.push(new L.TextLayer({
      id: 'peer-tags', data: G.peers,
      getPosition: d => [d.p[0], d.p[1], (d.alt || 0) + 14],
      getText: d => d.callsign || '?', getSize: 13, getColor: [12, 60, 40, 255],
      background: true, getBackgroundColor: [255, 255, 255, 200],
      parameters: { depthTest: false },
    }));
  }

  MAP.overlay.setProps({ layers });
}

/* ── weather particle canvas + lightning ──────────────────────── */
let fxCtx = null, drops = [], lightningT = 0;

export function initFX() {
  const cv = $('fx');
  const fit = () => { cv.width = innerWidth; cv.height = innerHeight; };
  fit(); addEventListener('resize', fit);
  fxCtx = cv.getContext('2d');
}

export function resetFX() {
  drops = [];
  const fx = WEATHER_FX[S.weather];
  if (!fx?.particles) return;
  const n = fx.particles === 'rain' ? 170 : 130;
  for (let i = 0; i < n; i++) {
    drops.push({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, s: 0.6 + Math.random() * 0.9, drift: Math.random() * 2 - 1 });
  }
}

export function tickFX(dt) {
  if (!fxCtx) return;
  fxCtx.clearRect(0, 0, innerWidth, innerHeight);
  const fx = WEATHER_FX[S.weather];
  if (!fx) return;

  if (fx.particles === 'rain') {
    fxCtx.strokeStyle = 'rgba(90,120,170,0.5)'; fxCtx.lineWidth = 1;
    fxCtx.beginPath();
    for (const d of drops) {
      d.y += 900 * d.s * dt; d.x += 120 * d.drift * dt;
      if (d.y > innerHeight) { d.y = -12; d.x = Math.random() * innerWidth; }
      fxCtx.moveTo(d.x, d.y); fxCtx.lineTo(d.x + 2 * d.drift, d.y + 12 * d.s);
    }
    fxCtx.stroke();
  } else if (fx.particles === 'snow') {
    fxCtx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const d of drops) {
      d.y += 90 * d.s * dt; d.x += Math.sin(d.y * 0.01 + d.drift * 5) * 30 * dt;
      if (d.y > innerHeight) { d.y = -6; d.x = Math.random() * innerWidth; }
      fxCtx.beginPath(); fxCtx.arc(d.x, d.y, 1.6 * d.s, 0, 7); fxCtx.fill();
    }
  }

  if (fx.lightning) {
    lightningT -= dt;
    if (lightningT <= 0) {
      lightningT = 4 + Math.random() * 9;
      const flash = $('flash');
      if (flash) { flash.style.opacity = 0.7; setTimeout(() => flash.style.opacity = 0, 120); }
      import('./audio.js').then(a => a.sfx.thunder());
    }
  }
}
