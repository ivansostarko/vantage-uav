/** VANTAGE UAV · mission mode — waypoint objectives with rules */
import { S, G } from '../state.js';
import { offsetToLngLat } from '../map.js';
import { message } from '../hud.js';
import { sfx } from '../audio.js';
import { submitScore } from '../api.js';

const dist2D = (a, b) => {
  const dx = (a[0] - b[0]) * 111320 * Math.cos(a[1] * Math.PI / 180);
  const dy = (a[1] - b[1]) * 111320;
  return Math.hypot(dx, dy);
};

export function startMission(msn) {
  G.msn = msn; G.wpIdx = 0; G.hoverT = 0; G.msnT = 0;
  if (msn.forceSky) S.sky = msn.forceSky;
  message(`${msn.name} — ${msn.brief}`, 'info', 4200);
}

export function tickMission(dt) {
  if (!G.msn || G.wpIdx >= G.msn.wps.length) return;
  G.msnT += dt;
  const m = G.msn;

  if (m.timeLimit && G.msnT > m.timeLimit) {
    G.crashed = true; G.endReason = 'TIME EXPIRED — mission failed'; return;
  }
  if (m.minAlt && G.alt < m.minAlt - 10 && G.msnT > 5) {
    G.crashed = true; G.endReason = `ALTITUDE BREACH — stay above ${m.minAlt} m`; return;
  }

  const wp = m.wps[G.wpIdx];
  const target = offsetToLngLat(S.city, wp[0], wp[1]);
  const d = dist2D([G.lng, G.lat], target);
  const dAlt = Math.abs(G.alt - wp[2]);

  if (d < m.radius && dAlt < m.radius) {
    if (m.hover) {
      G.hoverT += dt;
      if (G.hoverT < m.hover) return;
      G.hoverT = 0;
    }
    G.wpIdx++;
    sfx.waypoint();
    if (G.wpIdx >= m.wps.length) {
      G.msnDone = true;
      G.endReason = `MISSION COMPLETE — ${G.msnT.toFixed(1)} s`;
      submitScore({ mode: 'mission', ref: m.id, value: Math.round(G.msnT * 100) / 100 });
      G.crashed = true; // ends flight loop; after-action reads msnDone
    } else {
      message(`WAYPOINT ${G.wpIdx}/${m.wps.length} ✓`, 'ok');
    }
  } else G.hoverT = 0;
}
