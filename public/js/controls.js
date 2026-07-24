/**
 * VANTAGE UAV · input system
 * ──────────────────────────
 * Four schemes (Settings → Controls): keyboard · mouse · gamepad ·
 * gyroscope. Keyboard bindings are fully remappable (stored in
 * S.binds, synced to D1 with the rest of the settings).
 * input() returns a normalized frame: {pitch, roll, yaw, thr, boost, fire}.
 */
import { S, G, $, emit } from './state.js';

const keys = {};
let mouse = { x: 0, y: 0, down: false };
let gyro = { beta: null, gamma: null, on: false };
let touch = { thr: 0, yaw: 0, fire: false };

export function initControls() {
  addEventListener('keydown', (e) => {
    if (remapTarget) return captureRemap(e);
    keys[e.code] = true;
    if (G.active && [S.binds.fire, 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (e.code === S.binds.camera && G.active && !G.paused) emit('toggle-camera');
    if (e.code === S.binds.pause && G.active) emit('toggle-pause');
  });
  addEventListener('keyup', (e) => { keys[e.code] = false; });

  addEventListener('mousemove', (e) => {
    mouse.x = (e.clientX / innerWidth) * 2 - 1;
    mouse.y = (e.clientY / innerHeight) * 2 - 1;
  });
  addEventListener('mousedown', () => { mouse.down = true; });
  addEventListener('mouseup', () => { mouse.down = false; });

  addEventListener('deviceorientation', (e) => {
    if (e.beta == null) return;
    gyro.beta = e.beta; gyro.gamma = e.gamma; gyro.on = true;
  });

  // on-screen touch pads (gyro / mobile)
  bindTouchBtn('tc-up', v => touch.thr = v ? 1 : 0);
  bindTouchBtn('tc-down', v => touch.thr = v ? -1 : 0);
  bindTouchBtn('tc-yl', v => touch.yaw = v ? -1 : 0);
  bindTouchBtn('tc-yr', v => touch.yaw = v ? 1 : 0);
  bindTouchBtn('tc-fire', v => touch.fire = v);
}

function bindTouchBtn(id, fn) {
  const el = $(id); if (!el) return;
  const on = (e) => { e.preventDefault(); fn(true); };
  const off = (e) => { e.preventDefault(); fn(false); };
  el.addEventListener('touchstart', on); el.addEventListener('touchend', off);
  el.addEventListener('mousedown', on); el.addEventListener('mouseup', off);
}

/** iOS needs an explicit permission gesture for gyro. */
export async function requestGyro() {
  if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) {
    try { return (await DeviceOrientationEvent.requestPermission()) === 'granted'; } catch { return false; }
  }
  return true;
}

const key = (action) => !!keys[S.binds[action]];

export function input() {
  const f = { pitch: 0, roll: 0, yaw: 0, thr: 0, boost: false, fire: false };

  if (S.control === 'keyboard' || S.control === 'mouse') {
    f.pitch = (key('forward') ? 1 : 0) + (key('back') ? -1 : 0);
    f.roll = (key('right') ? 1 : 0) + (key('left') ? -1 : 0);
    f.yaw = (key('yawR') ? 1 : 0) + (key('yawL') ? -1 : 0);
    f.thr = (key('up') ? 1 : 0) + (key('down') ? -1 : 0);
    f.boost = key('boost');
    f.fire = key('fire');
  }

  if (S.control === 'mouse') {
    // mouse position steers pitch/roll; keys still handle throttle/yaw
    f.pitch += -mouse.y * 1.2;
    f.roll += mouse.x * 1.2;
    if (mouse.down) f.fire = true;
  }

  if (S.control === 'gamepad') {
    const gp = navigator.getGamepads?.()[0];
    if (gp) {
      const dz = (v) => Math.abs(v) < 0.12 ? 0 : v;
      f.yaw = dz(gp.axes[0]);            // left stick X
      f.thr = -dz(gp.axes[1]);           // left stick Y
      f.roll = dz(gp.axes[2]);           // right stick X
      f.pitch = -dz(gp.axes[3]);         // right stick Y
      f.boost = !!gp.buttons[5]?.pressed;                    // RB
      f.fire = !!(gp.buttons[7]?.pressed || gp.buttons[0]?.pressed); // RT / A
      if (gp.buttons[3]?.pressed) emit('toggle-camera-debounced');   // Y
      if (gp.buttons[9]?.pressed) emit('toggle-pause-debounced');    // Start
    }
  }

  if (S.control === 'gyro') {
    if (gyro.on) {
      f.pitch = clamp((-(gyro.beta - 35)) / 30, -1, 1);
      f.roll = clamp(gyro.gamma / 30, -1, 1);
    }
    f.thr = touch.thr; f.yaw = touch.yaw; f.fire = touch.fire;
  }

  f.pitch = clamp(f.pitch, -1, 1); f.roll = clamp(f.roll, -1, 1);
  f.yaw = clamp(f.yaw, -1, 1); f.thr = clamp(f.thr, -1, 1);
  return f;
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ── key remapping ────────────────────────────────────────────── */
let remapTarget = null;

export function beginRemap(action, done) {
  remapTarget = { action, done };
}
export function cancelRemap() { remapTarget = null; }

function captureRemap(e) {
  e.preventDefault();
  const { action, done } = remapTarget;
  remapTarget = null;
  if (e.code === 'Escape') { done(null); return; }
  // free the code from any other action
  for (const [a, c] of Object.entries(S.binds)) if (c === e.code && a !== action) S.binds[a] = '';
  S.binds[action] = e.code;
  done(e.code);
}

/** Pretty label for a KeyboardEvent.code. */
export function keyLabel(code) {
  if (!code) return '—';
  return code
    .replace('Key', '').replace('Digit', '')
    .replace('ArrowUp', '↑').replace('ArrowDown', '↓')
    .replace('ArrowLeft', '←').replace('ArrowRight', '→')
    .replace('ShiftLeft', 'L-Shift').replace('ShiftRight', 'R-Shift')
    .replace('ControlLeft', 'L-Ctrl').replace('Space', 'Space');
}
