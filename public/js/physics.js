/**
 * VANTAGE UAV · flight dynamics
 * ─────────────────────────────
 * Body-frame model (u fwd, v right, w up) with four airframe types:
 *   multirotor — hover, strafe, tilt-proportional acceleration
 *   heli       — like multirotor, softer lateral authority, cruise trim
 *   fixedwing  — needs airspeed (stall!), bank-to-turn, no hover/strafe
 *   vtol       — blends multirotor↔fixedwing with forward speed
 * Wind + gusts from weather, battery drain, ground/building collisions.
 */
import { S, G, spec } from './state.js';
import { WEATHER_FX } from './config.js';
import { MAP, buildingHeightAt } from './map.js';
import { input } from './controls.js';
import { sfx } from './audio.js';
import { damage, message } from './hud.js';

const M2DEG_LAT = 1 / 111320;
let windPhase = Math.random() * 100;

export function stepPhysics(dt) {
  const sp = spec();
  const IN = input();               // {pitch,-1..1  roll, yaw, thr, boost, fire}
  const type = sp.type || 'multirotor';

  const boost = IN.boost ? 1.5 : 1;
  const agi = sp.agility * Math.PI / 180;

  // ── wind ──
  const wx = WEATHER_FX[S.weather] || WEATHER_FX.clear;
  windPhase += dt * 0.4;
  const wind = wx.wind + Math.sin(windPhase) * wx.gust + Math.sin(windPhase * 2.7) * wx.gust * 0.5;
  const windDir = windPhase * 0.05;
  const wR = 1 - (sp.windResist ?? 0.5) * 0.8;

  if (type === 'fixedwing') {
    stepFixedWing(sp, IN, dt, agi, boost);
  } else if (type === 'vtol') {
    // blend factor: 0 = hover, 1 = aeroplane, by forward speed
    const k = Math.min(1, Math.max(0, G.u / (sp.maxSpeed * 0.45)));
    stepMultirotor(sp, IN, dt, agi * (1 - k * 0.5), boost, 1 - k * 0.6);
    if (k > 0.25) { // wings generate lift → cheaper altitude hold, wider turns
      G.w += k * 2.0 * dt * (G.u / sp.maxSpeed);
    }
  } else {
    stepMultirotor(sp, IN, dt, agi, boost, type === 'heli' ? 0.55 : 1);
  }

  // ── integrate position (world frame) ──
  const h = G.hdg * Math.PI / 180;
  const vE = (G.u * Math.sin(h) + G.v * Math.cos(h)) + Math.cos(windDir) * wind * wR * 0.25;
  const vN = (G.u * Math.cos(h) - G.v * Math.sin(h)) + Math.sin(windDir) * wind * wR * 0.25;
  G.lat += vN * dt * M2DEG_LAT;
  G.lng += vE * dt * M2DEG_LAT / Math.cos(G.lat * Math.PI / 180);
  G.alt = Math.min(800, G.alt + G.w * dt);
  G.dist += Math.hypot(vE, vN) * dt;

  // ── battery ──
  const load = 0.35 + Math.abs(G.throttle) * 0.5 + (IN.boost ? 0.4 : 0);
  G.battery = Math.max(0, G.battery - (100 / sp.battery) * load * dt * 60);
  if (G.battery <= 0 && G.w > -2) G.w -= 3 * dt; // dead battery sinks

  // ── ground ──
  if (G.alt <= 0.4) {
    const vDown = -G.w, vLat = Math.hypot(G.u, G.v);
    G.alt = 0.4;
    if (vDown > 6 || vLat > 12) return crash('IMPACT — airframe destroyed');
    G.w = Math.max(0, G.w); G.u *= 0.6; G.v *= 0.6;
  }

  // ── building strike (sample screen centre) ──
  if (MAP.ready && Math.random() < 0.35) {
    const bh = buildingHeightAt(innerWidth / 2, innerHeight / 2);
    if (bh > 0 && G.alt < bh - 2 && Math.hypot(G.u, G.v) > 3) {
      const spd = Math.hypot(G.u, G.v);
      G.u *= -0.25; G.v *= -0.25;
      damage(Math.min(45, spd * 2.2), 'BUILDING STRIKE');
      if (G.hp <= 0) return crash('STRUCTURAL FAILURE — hit a building');
    }
  }
}

function stepMultirotor(sp, IN, dt, agi, boost, lateral = 1) {
  G.hdg = (G.hdg + IN.yaw * agi * 57.3 * dt + 360) % 360;

  const targetPitch = IN.pitch * sp.tiltMax;
  const targetRoll = IN.roll * sp.tiltMax * lateral;
  G.pitch += (targetPitch - G.pitch) * Math.min(1, 6 * dt);
  G.roll += (targetRoll - G.roll) * Math.min(1, 6 * dt);

  // target-velocity model: full stick reaches maxSpeed, approach rate scales with accel
  const rate = Math.min(1, (sp.accel / Math.max(1, sp.maxSpeed)) * 2.2 * dt);
  const tU = (G.pitch / Math.max(1, sp.tiltMax)) * sp.maxSpeed * boost;
  const tV = (G.roll / Math.max(1, sp.tiltMax)) * sp.maxSpeed * boost * lateral;
  G.u += (tU - G.u) * rate;
  G.v += (tV - G.v) * rate;

  const max = sp.maxSpeed * boost;
  const s = Math.hypot(G.u, G.v);
  if (s > max) { G.u *= max / s; G.v *= max / s; }

  G.throttle = IN.thr;
  const targetW = IN.thr * sp.climb * boost;
  G.w += (targetW - G.w) * Math.min(1, 4 * dt);
}

function stepFixedWing(sp, IN, dt, agi, boost) {
  // throttle input drives airspeed; pitch input drives climb/dive; roll banks to turn
  G.throttle = Math.max(G.throttle + IN.thr * 0.6 * dt, 0);
  G.throttle = Math.min(1, Math.max(0.15, G.throttle + IN.pitch * 0.0)); // clamp
  const targetU = sp.maxSpeed * G.throttle * boost;
  G.u += (targetU - G.u) * Math.min(1, sp.accel * 0.25 * dt);
  G.v = 0; // no strafe

  const targetRoll = IN.roll * sp.tiltMax;
  G.roll += (targetRoll - G.roll) * Math.min(1, 4 * dt);
  // bank-to-turn + rudder assist
  const turnRate = (Math.sin(G.roll * Math.PI / 180) * 0.9 + IN.yaw * 0.35) * agi * 57.3;
  G.hdg = (G.hdg + turnRate * dt + 360) % 360;

  const targetPitch = -IN.pitch * sp.tiltMax; // stick fwd = nose down
  G.pitch += (targetPitch - G.pitch) * Math.min(1, 4 * dt);

  const stall = sp.stall || 9;
  const lift = G.u >= stall ? 1 : G.u / stall; // partial lift below stall
  G.w = Math.sin(G.pitch * Math.PI / 180) * G.u * 0.6 * lift + (IN.thr > 0 ? sp.climb * IN.thr * 0.4 : 0) - (1 - lift) * 9 * (1 - lift);

  if (G.u < stall && G.alt > 2) {
    G.stallWarn = (G.stallWarn || 0) + dt;
    if (G.stallWarn > 0.8) { message('STALL — push throttle', 'warn'); G.stallWarn = 0; }
  } else G.stallWarn = 0;
}

function crash(reason) {
  G.crashed = true;
  G.endReason = reason;
  sfx.crash();
}
