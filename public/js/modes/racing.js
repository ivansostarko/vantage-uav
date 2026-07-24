/** VANTAGE UAV · racing — timed gate circuits with laps + D1 leaderboards */
import { S, G } from '../state.js';
import { offsetToLngLat } from '../map.js';
import { message } from '../hud.js';
import { sfx } from '../audio.js';
import { submitRace } from '../api.js';
import { raceSend } from './multiplayer.js';

const dist2D = (a, b) => {
  const dx = (a[0] - b[0]) * 111320 * Math.cos(a[1] * Math.PI / 180);
  const dy = (a[1] - b[1]) * 111320;
  return Math.hypot(dx, dy);
};

export function startRace(track) {
  G.race = track; G.gateIdx = 0; G.lap = 0; G.laps = []; G.raceT = 0; G.lapT = 0;
  S.city = track.city;                    // race tracks pin their city
  message(`${track.name} — ${track.laps} laps · ${track.gates.length} gates. GO!`, 'info', 3800);
}

export function tickRace(dt) {
  if (!G.race) return;
  G.raceT += dt; G.lapT += dt;
  const gate = G.race.gates[G.gateIdx];
  const target = offsetToLngLat(G.race.city, gate[0], gate[1]);
  const d = dist2D([G.lng, G.lat], target);
  const dAlt = Math.abs(G.alt - gate[2]);

  if (d < 32 && dAlt < 26) {
    G.gateIdx++;
    sfx.gate();
    raceSend({ phase: 'gate', gate: G.gateIdx, lap: G.lap, time: G.raceT });
    if (G.gateIdx >= G.race.gates.length) {
      G.gateIdx = 0; G.lap++;
      G.laps.push(G.lapT);
      sfx.lap();
      raceSend({ phase: 'lap', lap: G.lap, time: G.lapT });
      message(`LAP ${G.lap}/${G.race.laps} — ${G.lapT.toFixed(2)} s`, 'ok');
      G.lapT = 0;
      if (G.lap >= G.race.laps) {
        const total = Math.round(G.raceT * 100) / 100;
        const best = Math.round(Math.min(...G.laps) * 100) / 100;
        G.raceDone = { total, best };
        G.endReason = `RACE COMPLETE — ${total.toFixed(2)} s (best lap ${best.toFixed(2)} s)`;
        submitRace({ track: G.race.id, total, bestLap: best });
        raceSend({ phase: 'finish', time: total });
        G.crashed = true; // end flight loop
      }
    } else {
      message(`GATE ${G.gateIdx}/${G.race.gates.length}`, 'info', 1200);
    }
  }
}
