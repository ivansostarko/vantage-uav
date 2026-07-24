/** VANTAGE UAV · free flight — no objectives, pure exploration */
import { message } from '../hud.js';

export function startFree() {
  message('FREE FLIGHT — explore the city. C toggles FPV.', 'info', 3600);
}
export function tickFree() { /* nothing to score */ }
