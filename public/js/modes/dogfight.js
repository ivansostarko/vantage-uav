/** VANTAGE UAV · dogfight — hostile waves over the city */
import { S, G, spec } from '../state.js';
import { message, damage } from '../hud.js';
import { sfx } from '../audio.js';
import { submitScore } from '../api.js';

const M2DEG = 1 / 111320;

export function startDogfight() {
  G.wave = 0; G.score = 0; G.enemies = [];
  const sp = spec();
  if (!sp.armed) message('UNARMED AIRFRAME — evade to survive. Pick TALON or CONDOR to fight back.', 'warn', 5200);
  nextWave();
}

function nextWave() {
  G.wave++;
  const n = 2 + G.wave;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, r = 500 + Math.random() * 600;
    G.enemies.push({
      lng: G.lng + Math.cos(a) * r * M2DEG / Math.cos(G.lat * Math.PI / 180),
      lat: G.lat + Math.sin(a) * r * M2DEG,
      alt: 60 + Math.random() * 120,
      hp: 20 + G.wave * 6, cd: Math.random() * 3,
    });
  }
  message(`WAVE ${G.wave} — ${n} hostiles inbound`, 'warn');
}

export function tickDogfight(dt, fireHeld) {
  const sp = spec();

  // player fire
  if (fireHeld && sp.armed && G.ammo > 0 && G.t - G.lastFire > 0.12) {
    G.lastFire = G.t; G.ammo--;
    sfx.gun();
    // hitscan: nearest enemy within cone ahead
    const h = G.hdg * Math.PI / 180;
    let best = null, bestD = 1e9;
    for (const e of G.enemies) {
      const dx = (e.lng - G.lng) * 111320 * Math.cos(G.lat * Math.PI / 180);
      const dy = (e.lat - G.lat) * 111320;
      const d = Math.hypot(dx, dy);
      if (d > 420) continue;
      const ang = Math.atan2(dx, dy);
      let da = Math.abs(ang - h); if (da > Math.PI) da = 2 * Math.PI - da;
      if (da < 0.22 && Math.abs(e.alt - G.alt) < 60 && d < bestD) { best = e; bestD = d; }
    }
    if (best) {
      best.hp -= sp.dmg * 10;
      sfx.hit();
      if (best.hp <= 0) {
        G.enemies.splice(G.enemies.indexOf(best), 1);
        G.score += 100 * G.wave;
        sfx.kill();
        message(`HOSTILE DOWN +${100 * G.wave}`, 'ok');
      }
    }
  }

  // enemies chase + shoot
  for (const e of G.enemies) {
    const dx = (G.lng - e.lng) * 111320 * Math.cos(G.lat * Math.PI / 180);
    const dy = (G.lat - e.lat) * 111320;
    const d = Math.hypot(dx, dy);
    const v = (8 + G.wave) * dt;
    if (d > 30) {
      e.lng += dx / d * v * M2DEG / Math.cos(e.lat * Math.PI / 180);
      e.lat += dy / d * v * M2DEG;
      e.alt += (G.alt - e.alt) * 0.35 * dt;
    }
    e.cd -= dt;
    if (e.cd <= 0 && d < 260 && Math.abs(e.alt - G.alt) < 50) {
      e.cd = 2.4 - Math.min(1.4, G.wave * 0.12);
      if (Math.random() < 0.55) damage(4 + G.wave, 'TAKING FIRE');
      if (G.hp <= 0) { G.crashed = true; G.endReason = `SHOT DOWN — wave ${G.wave}, score ${G.score}`; finish(); return; }
    }
  }

  if (!G.enemies.length) nextWave();
}

export function finish() {
  if (G.score > 0) submitScore({ mode: 'dogfight', value: G.score });
}
