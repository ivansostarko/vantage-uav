/** VANTAGE UAV · static configuration */

export const APP = {
  name: 'VANTAGE UAV',
  tagline: 'Real-world UAV operations platform',
  version: '2.0.0',
  repo: 'https://github.com/ivansostarko/vantage-uav',
  site: 'https://uav.sostarko.me',
};

export const CITIES = {
  zagreb:  { name: 'Zagreb',   c: [15.9772, 45.8131], zoom: 15.6 },
  newyork: { name: 'New York', c: [-74.0080, 40.7128], zoom: 15.4 },
  london:  { name: 'London',   c: [-0.1246, 51.5007], zoom: 15.5 },
  dubai:   { name: 'Dubai',    c: [55.2744, 25.1972], zoom: 14.8 },
  tokyo:   { name: 'Tokyo',    c: [139.7671, 35.6812], zoom: 15.4 },
  paris:   { name: 'Paris',    c: [2.2945, 48.8584], zoom: 15.5 },
};

export const MAP_STYLES = {
  liberty:  { name: 'Liberty (default)', url: 'https://tiles.openfreemap.org/styles/liberty' },
  bright:   { name: 'Bright',            url: 'https://tiles.openfreemap.org/styles/bright' },
  positron: { name: 'Positron (light)',  url: 'https://tiles.openfreemap.org/styles/positron' },
};

export const SKIES = ['day', 'dawn', 'dusk', 'night'];
export const WEATHERS = ['clear', 'cloudy', 'rain', 'storm', 'fog', 'snow'];

export const WEATHER_FX = {
  clear:  { wind: 1,  gust: 0.5, vis: 1,    particles: null },
  cloudy: { wind: 3,  gust: 1.5, vis: 0.9,  particles: null },
  rain:   { wind: 5,  gust: 3,   vis: 0.7,  particles: 'rain' },
  storm:  { wind: 10, gust: 7,   vis: 0.55, particles: 'rain', lightning: true },
  fog:    { wind: 1,  gust: 0.5, vis: 0.35, particles: null },
  snow:   { wind: 4,  gust: 2,   vis: 0.6,  particles: 'snow' },
};

/** Remappable actions → default keyboard binding (KeyboardEvent.code). */
export const DEFAULT_BINDS = {
  forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD',
  up: 'ArrowUp', down: 'ArrowDown', yawL: 'ArrowLeft', yawR: 'ArrowRight',
  boost: 'ShiftLeft', fire: 'Space', camera: 'KeyC', pause: 'Escape',
};

export const BIND_LABELS = {
  forward: 'Pitch forward', back: 'Pitch back', left: 'Roll / strafe left', right: 'Roll / strafe right',
  up: 'Throttle up / climb', down: 'Throttle down / descend', yawL: 'Yaw left', yawR: 'Yaw right',
  boost: 'Boost', fire: 'Fire cannon', camera: 'Camera FPV ⇄ chase', pause: 'Pause',
};

export const DEFAULT_SETTINGS = {
  sky: 'day', weather: 'clear', control: 'keyboard', sound: true,
  city: 'zagreb', drone: 'colibri', mode: 'free',
  mapStyle: 'liberty', buildings: true, labels: true, quality: 'high',
  customStyleUrl: '', vr: false, binds: { ...DEFAULT_BINDS },
};

export const CDN = {
  // Pinned, verified CDN builds — see docs/ARCHITECTURE.md
  maplibre: 'https://cdnjs.cloudflare.com/ajax/libs/maplibre-gl/5.6.0/maplibre-gl.js',
  maplibreCss: 'https://cdnjs.cloudflare.com/ajax/libs/maplibre-gl/5.6.0/maplibre-gl.css',
  three: 'https://cdnjs.cloudflare.com/ajax/libs/three.js/0.158.0/three.min.js',
  deck: 'https://cdn.jsdelivr.net/npm/deck.gl@9.0.36/dist.min.js',
};
