/** VANTAGE UAV · in-flight HUD (telemetry, alerts, damage) */
import { S, G, $, spec } from './state.js';
import { sfx } from './audio.js';

let msgTimer = null;

export function message(text, cls = 'info', ms = 2600) {
  const el = $('hud-msg');
  if (!el) return;
  el.textContent = text;
  el.dataset.cls = cls;
  el.style.opacity = 1;
  clearTimeout(msgTimer);
  msgTimer = setTimeout(() => { el.style.opacity = 0; }, ms);
}

export function damage(amount, why) {
  G.hp = Math.max(0, G.hp - amount);
  sfx.damage();
  message(`${why} — HP ${Math.round(G.hp)}`, 'warn');
  const fl = $('flash');
  if (fl) { fl.style.background = 'rgba(224,49,49,.28)'; fl.style.opacity = 1; setTimeout(() => { fl.style.opacity = 0; fl.style.background = 'rgba(255,255,255,.8)'; }, 130); }
}

const fmtT = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const fmtLap = (s) => s == null ? '--.--' : s.toFixed(2) + ' s';

export function updateHUD() {
  const sp = spec();
  const spd = Math.hypot(G.u, G.v);
  $('h-alt').textContent = Math.round(G.alt);
  $('h-spd').textContent = Math.round(spd * 3.6);
  $('h-hdg').textContent = String(Math.round(G.hdg)).padStart(3, '0') + '°';
  $('h-bat').style.width = G.battery + '%';
  $('h-bat').dataset.low = G.battery < 20;
  $('h-hp').style.width = (G.hp / sp.hp * 100) + '%';
  $('h-time').textContent = fmtT(G.t);
  $('h-mode').textContent = G.mode.toUpperCase();
  $('h-cam').textContent = G.fpv ? 'FPV' : 'CHASE';

  const ammoRow = $('h-ammo-row');
  if (sp.armed) { ammoRow.style.display = ''; $('h-ammo').textContent = G.ammo; }
  else ammoRow.style.display = 'none';

  // compass strip
  const strip = $('h-compass');
  if (strip) strip.style.backgroundPositionX = `${-G.hdg * 2}px`;

  // mode panels
  const mp = $('h-objective');
  if (G.mode === 'missions' && G.msn) {
    mp.style.display = '';
    const total = G.msn.wps.length;
    let txt = `${G.msn.name} · WP ${Math.min(G.wpIdx + 1, total)}/${total} · ${fmtT(G.msnT)}`;
    if (G.msn.timeLimit) txt += ` / ${fmtT(G.msn.timeLimit)}`;
    mp.textContent = txt;
  } else if (G.mode === 'dogfight') {
    mp.style.display = '';
    mp.textContent = `WAVE ${G.wave} · HOSTILES ${G.enemies.length} · SCORE ${G.score}`;
  } else if (G.mode === 'racing' && G.race) {
    mp.style.display = '';
    mp.textContent = `${G.race.name} · LAP ${Math.min(G.lap + 1, G.race.laps)}/${G.race.laps} · GATE ${G.gateIdx + 1}/${G.race.gates.length} · ${fmtT(G.raceT)} · BEST ${fmtLap(G.laps.length ? Math.min(...G.laps) : null)}`;
  } else if (G.mode === 'multiplayer') {
    mp.style.display = '';
    mp.textContent = `ARENA ${S.city.toUpperCase()} · PILOTS ${G.peers.length + 1}`;
  } else mp.style.display = 'none';
}
