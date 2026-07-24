/** VANTAGE UAV · API client (Cloudflare Worker + D1). Guest mode falls back to localStorage. */
import { S, CONTENT, AUTH, emit } from './state.js';
import { FALLBACK_FLEET, FALLBACK_MISSIONS, FALLBACK_TRACKS } from './drones/catalog.js';
import { loadLocalSettings, saveLocalSettings, loadLocalProgress, saveLocalProgress } from './storage.js';

async function req(path, opts = {}) {
  const r = await fetch(path, {
    headers: { 'content-type': 'application/json' },
    credentials: 'same-origin',
    ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || `HTTP ${r.status}`);
  return data;
}

/* ── auth ─────────────────────────────────────────────────────── */
export const register = (username, password) => req('/api/auth/register', { method: 'POST', body: { username, password } });
export const login    = (username, password) => req('/api/auth/login',    { method: 'POST', body: { username, password } });
export const logout   = () => req('/api/auth/logout', { method: 'POST' });

export async function whoami() {
  try {
    const { user } = await req('/api/auth/me');
    AUTH.user = user; AUTH.guest = !user;
    return user;
  } catch { AUTH.user = null; AUTH.guest = true; return null; }
}

/* ── reference content (fleet / missions / tracks) ────────────── */
export async function loadContent() {
  try {
    const c = await req('/api/content');
    CONTENT.drones = c.drones?.length ? c.drones : FALLBACK_FLEET;
    CONTENT.missions = c.missions?.length ? c.missions : FALLBACK_MISSIONS;
    CONTENT.tracks = c.tracks?.length ? c.tracks : FALLBACK_TRACKS;
  } catch {
    CONTENT.drones = FALLBACK_FLEET;
    CONTENT.missions = FALLBACK_MISSIONS;
    CONTENT.tracks = FALLBACK_TRACKS;
  }
  emit('content');
}

/* ── settings sync (D1 for pilots, localStorage for guests) ───── */
export async function pullSettings() {
  if (AUTH.user) {
    try {
      const { settings } = await req('/api/settings');
      if (settings) Object.assign(S, settings);
      return;
    } catch { /* fall through */ }
  }
  const local = loadLocalSettings();
  if (local) Object.assign(S, local);
}

let saveTimer = null;
export function pushSettings() {
  saveLocalSettings(S); // always cache locally too
  if (!AUTH.user) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    req('/api/settings', { method: 'PUT', body: { settings: S } }).catch(() => {});
  }, 600);
}

/* ── stats / scores / races ───────────────────────────────────── */
export function postStatsDelta(delta) {
  if (AUTH.user) { req('/api/stats', { method: 'POST', body: delta }).catch(() => {}); }
  const p = loadLocalProgress();
  p.flights += delta.flights || 0; p.flightSec += delta.flight_sec || 0;
  p.distM += delta.distance_m || 0; p.kills += delta.kills || 0; p.crashes += delta.crashes || 0;
  saveLocalProgress(p);
}

export async function getStats() {
  if (AUTH.user) {
    try { return (await req('/api/stats')).stats; } catch { /* fall back */ }
  }
  const p = loadLocalProgress();
  return { flights: p.flights, flight_sec: p.flightSec, distance_m: p.distM, kills: p.kills, crashes: p.crashes };
}

export function submitScore({ mode, ref, value }) {
  if (AUTH.user) {
    req('/api/scores', { method: 'POST', body: { mode, ref, value, city: S.city, drone: S.drone } }).catch(() => {});
  }
  const p = loadLocalProgress();
  if (mode === 'dogfight') p.highScore = Math.max(p.highScore, value);
  if (mode === 'mission' && ref) p.bestTimes[ref] = Math.min(p.bestTimes[ref] || 1e9, value);
  saveLocalProgress(p);
}

export function submitRace({ track, total, bestLap }) {
  if (AUTH.user) {
    req('/api/races', { method: 'POST', body: { track, total_sec: total, best_lap: bestLap, drone: S.drone } }).catch(() => {});
  }
  const p = loadLocalProgress();
  p.raceBests[track] = Math.min(p.raceBests[track] || 1e9, total);
  saveLocalProgress(p);
}

export async function raceBoard(track) {
  try { return (await req(`/api/races/board?track=${encodeURIComponent(track)}`)).board; } catch { return []; }
}
export async function scoreBoard(mode, ref) {
  try {
    const q = ref ? `&ref=${encodeURIComponent(ref)}` : '';
    return (await req(`/api/scores/board?mode=${mode}${q}`)).board;
  } catch { return []; }
}
export async function myBests() {
  if (AUTH.user) { try { return await req('/api/scores/mine'); } catch { /* fall back */ } }
  const p = loadLocalProgress();
  return { missions: Object.entries(p.bestTimes).map(([mission_id, best_sec]) => ({ mission_id, best_sec })), highScore: p.highScore };
}
