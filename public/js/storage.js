/** VANTAGE UAV · local persistence (guest mode + offline cache).
 *  Logged-in players sync through the D1-backed API instead. */
const K = { settings: 'vantage_settings', progress: 'vantage_progress' };

export function loadLocalSettings() {
  try { return JSON.parse(localStorage.getItem(K.settings)) || null; } catch { return null; }
}
export function saveLocalSettings(s) {
  try { localStorage.setItem(K.settings, JSON.stringify(s)); } catch { /* private mode */ }
}
export function loadLocalProgress() {
  try {
    return JSON.parse(localStorage.getItem(K.progress)) ||
      { bestTimes: {}, highScore: 0, flights: 0, flightSec: 0, distM: 0, kills: 0, crashes: 0, raceBests: {} };
  } catch {
    return { bestTimes: {}, highScore: 0, flights: 0, flightSec: 0, distM: 0, kills: 0, crashes: 0, raceBests: {} };
  }
}
export function saveLocalProgress(p) {
  try { localStorage.setItem(K.progress, JSON.stringify(p)); } catch { /* ignore */ }
}
