/** VANTAGE UAV · shared runtime state + tiny event bus */
import { DEFAULT_SETTINGS } from './config.js';

export const S = structuredClone(DEFAULT_SETTINGS);   // settings (cloud- or locally-persisted)

export const CONTENT = { drones: [], missions: [], tracks: [] };  // from D1 via /api/content

export const AUTH = { user: null, guest: false };

/** Live game state — reset by startFlight() */
export const G = {
  active: false, paused: false, mode: 'free',
  t: 0, lng: 0, lat: 0, alt: 0, hdg: 0,
  u: 0, v: 0, w: 0, pitch: 0, roll: 0, throttle: 0,
  battery: 100, hp: 100, ammo: 0, dist: 0,
  cam: 'chase', fpv: false,
  msn: null, wpIdx: 0, hoverT: 0, msnT: 0,
  enemies: [], wave: 0, score: 0, lastFire: 0,
  race: null, gateIdx: 0, lap: 0, lapT: 0, laps: [], raceT: 0,
  peers: [], trail: [],
  crashed: false, endReason: '',
};

const listeners = {};
export const on = (ev, fn) => ((listeners[ev] ||= []).push(fn), fn);
export const emit = (ev, data) => (listeners[ev] || []).forEach(fn => fn(data));

export const $ = (id) => document.getElementById(id);

export function spec() {
  return CONTENT.drones.find(d => d.id === S.drone) || CONTENT.drones[0];
}
