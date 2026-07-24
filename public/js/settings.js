/**
 * VANTAGE UAV · settings (large tabbed modal)
 * ───────────────────────────────────────────
 * DISPLAY  — sky, weather, render quality, VR split view
 * MAP      — base style, custom style URL, 3D buildings, labels
 * CONTROLS — scheme picker with per-controller SVG diagram + full key remapping
 * AUDIO    — master sound (per-drone engine voices are automatic)
 * ACCOUNT  — pilot identity / sync status
 * All values persist through /api/settings (D1) or localStorage for guests.
 */
import { S, AUTH, $, emit } from './state.js';
import { SKIES, WEATHERS, MAP_STYLES, BIND_LABELS, DEFAULT_BINDS } from './config.js';
import { pushSettings } from './api.js';
import { applySky, applyLabels, switchStyle, resetFX, MAP } from './map.js';
import { beginRemap, keyLabel, requestGyro } from './controls.js';
import { setVR, vrAvailable } from './vr.js';
import { sfx } from './audio.js';

const TABS = ['display', 'map', 'controls', 'audio', 'account'];

export function initSettings() {
  const tabs = $('set-tabs');
  tabs.innerHTML = TABS.map(t => `<button class="set-tab" data-tab="${t}">${t.toUpperCase()}</button>`).join('');
  tabs.querySelectorAll('.set-tab').forEach(b => b.onclick = () => openTab(b.dataset.tab));
  $('set-close').onclick = closeSettings;
  $('modal-settings').addEventListener('click', (e) => { if (e.target.id === 'modal-settings') closeSettings(); });
}

export function openSettings() {
  $('modal-settings').classList.add('on');
  openTab('display');
}
export function closeSettings() {
  $('modal-settings').classList.remove('on');
  pushSettings();
  emit('settings-changed');
}

function openTab(tab) {
  document.querySelectorAll('.set-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  const body = $('set-body');
  body.innerHTML = '';
  ({ display: tabDisplay, map: tabMap, controls: tabControls, audio: tabAudio, account: tabAccount })[tab](body);
}

/* helpers */
const row = (label, control) => `<div class="set-row"><label>${label}</label><div class="set-ctl">${control}</div></div>`;
const chips = (id, options, current) =>
  `<div class="chiprow" id="${id}">` + options.map(o =>
    `<button class="chip ${o.v === current ? 'active' : ''}" data-v="${o.v}">${o.n}</button>`).join('') + '</div>';
const bindChips = (id, fn) => $(id).querySelectorAll('.chip').forEach(b => b.onclick = () => { fn(b.dataset.v); sfx.ui(); });
const toggle = (id, checked, label) =>
  `<label class="switch"><input type="checkbox" id="${id}" ${checked ? 'checked' : ''}/><span></span>${label || ''}</label>`;

/* ── DISPLAY ──────────────────────────────────────────────────── */
function tabDisplay(body) {
  body.innerHTML =
    row('Sky', chips('c-sky', SKIES.map(v => ({ v, n: v })), S.sky)) +
    row('Weather', chips('c-weather', WEATHERS.map(v => ({ v, n: v })), S.weather)) +
    row('Render quality', chips('c-quality', [{ v: 'high', n: 'high' }, { v: 'low', n: 'low (fast)' }], S.quality)) +
    row('VR split view <em>experimental</em>', toggle('c-vr', S.vr, 'Side-by-side stereo FPV for phone headsets')) +
    (vrAvailable() ? '<p class="set-note">WebXR runtime detected — split view works with any Cardboard-class viewer.</p>'
                   : '<p class="set-note">No WebXR runtime detected; split view still works with phone headsets.</p>');
  bindChips('c-sky', v => { S.sky = v; applySky(); redraw('c-sky', v); });
  bindChips('c-weather', v => { S.weather = v; applySky(); resetFX(); redraw('c-weather', v); });
  bindChips('c-quality', v => { S.quality = v; redraw('c-quality', v); });
  $('c-vr').onchange = () => { S.vr = $('c-vr').checked; setVR(S.vr && document.body.classList.contains('in-flight')); };
}

/* ── MAP ──────────────────────────────────────────────────────── */
function tabMap(body) {
  const styles = Object.entries(MAP_STYLES).map(([v, s]) => ({ v, n: s.name })).concat([{ v: 'custom', n: 'custom URL' }]);
  body.innerHTML =
    row('Base style', chips('c-style', styles, S.mapStyle)) +
    row('Custom style URL', `<input type="url" id="c-style-url" class="set-input" placeholder="https://…/style.json" value="${S.customStyleUrl || ''}"/>`) +
    row('3D buildings', toggle('c-bld', S.buildings)) +
    row('Street labels', toggle('c-labels', S.labels)) +
    '<p class="set-note">Style changes re-load the basemap. Vector styles with an OpenMapTiles <code>building</code> layer get 3D extrusions automatically.</p>';
  bindChips('c-style', v => { S.mapStyle = v; redraw('c-style', v); if (MAP.map) switchStyle(); });
  $('c-style-url').onchange = () => { S.customStyleUrl = $('c-style-url').value.trim(); if (S.mapStyle === 'custom' && MAP.map) switchStyle(); };
  $('c-bld').onchange = () => { S.buildings = $('c-bld').checked; if (MAP.map) switchStyle(); };
  $('c-labels').onchange = () => { S.labels = $('c-labels').checked; applyLabels(); };
}

/* ── CONTROLS ─────────────────────────────────────────────────── */
const SCHEMES = [
  { v: 'keyboard', n: 'Keyboard' }, { v: 'mouse', n: 'Keyboard + Mouse' },
  { v: 'gamepad', n: 'Gamepad' }, { v: 'gyro', n: 'Gyroscope (mobile)' },
];

function tabControls(body) {
  body.innerHTML =
    row('Control scheme', chips('c-scheme', SCHEMES, S.control)) +
    `<div id="ctl-graphic" class="ctl-graphic"></div>` +
    `<div id="ctl-binds"></div>`;
  bindChips('c-scheme', async v => {
    if (v === 'gyro') await requestGyro();
    S.control = v; redraw('c-scheme', v); drawScheme();
  });
  drawScheme();
}

function drawScheme() {
  $('ctl-graphic').innerHTML = SCHEME_SVG[S.control]();
  const box = $('ctl-binds');
  if (S.control === 'keyboard' || S.control === 'mouse') {
    box.innerHTML = '<div class="panel-title">KEY BINDINGS <button id="binds-reset" class="mini-btn">reset defaults</button></div>' +
      '<div class="bind-grid">' +
      Object.keys(BIND_LABELS).map(a =>
        `<div class="bind-row"><span>${BIND_LABELS[a]}</span><button class="bind-key" data-a="${a}">${keyLabel(S.binds[a])}</button></div>`
      ).join('') + '</div>' +
      '<p class="set-note">Click a key, then press the new binding. Esc cancels. Bindings sync with your account.</p>';
    box.querySelectorAll('.bind-key').forEach(b => b.onclick = () => {
      b.textContent = 'press a key…'; b.classList.add('listening');
      beginRemap(b.dataset.a, () => { drawScheme(); pushSettings(); });
    });
    $('binds-reset').onclick = () => { S.binds = { ...DEFAULT_BINDS }; drawScheme(); pushSettings(); };
  } else if (S.control === 'gamepad') {
    box.innerHTML = '<p class="set-note">Mode-2 layout — left stick: throttle + yaw · right stick: pitch + roll · RB boost · RT/A fire · Y camera · Start pause. Plug in a pad and press any button to wake it.</p>';
  } else {
    box.innerHTML = '<p class="set-note">Tilt the device to pitch and roll; on-screen pads handle throttle, yaw and fire. iOS asks for motion permission once.</p>';
  }
}

/* per-controller SVG diagrams (bindings injected live) */
const key = (a) => keyLabel(S.binds[a]);
const SCHEME_SVG = {
  keyboard: () => `
  <svg viewBox="0 0 560 190" class="scheme-svg" role="img" aria-label="Keyboard layout">
    <g class="sk">${kb(40, 30, key('forward'))}${kb(10, 66, key('left'))}${kb(40, 66, key('back'))}${kb(70, 66, key('right'))}</g>
    <text x="55" y="120" class="sl">PITCH / ROLL</text>
    <g class="sk">${kb(190, 30, key('up'))}${kb(160, 66, key('yawL'))}${kb(190, 66, key('down'))}${kb(220, 66, key('yawR'))}</g>
    <text x="205" y="120" class="sl">THROTTLE / YAW</text>
    ${kbW(320, 30, key('boost'), 74)}<text x="357" y="80" class="sl">BOOST</text>
    ${kbW(320, 96, key('fire'), 74)}<text x="357" y="146" class="sl">FIRE</text>
    ${kb(440, 30, key('camera'))}<text x="452" y="80" class="sl">CAMERA</text>
    ${kb(440, 96, key('pause'))}<text x="452" y="146" class="sl">PAUSE</text>
  </svg>`,
  mouse: () => `
  <svg viewBox="0 0 560 190" class="scheme-svg" role="img" aria-label="Mouse layout">
    <ellipse cx="100" cy="95" rx="52" ry="72" class="mbody"/>
    <line x1="100" y1="23" x2="100" y2="95" class="mline"/>
    <rect x="66" y="30" width="32" height="40" rx="8" class="mbtn"/>
    <text x="100" y="180" class="sl">MOVE = PITCH + ROLL · LMB = FIRE</text>
    <g class="sk">${kb(300, 40, key('up'))}${kb(270, 76, key('yawL'))}${kb(300, 76, key('down'))}${kb(330, 76, key('yawR'))}</g>
    <text x="315" y="130" class="sl">THROTTLE / YAW</text>
    ${kbW(430, 40, key('boost'), 80)}<text x="470" y="90" class="sl">BOOST</text>
    ${kb(430, 106, key('camera'))}<text x="442" y="156" class="sl">CAMERA</text>
  </svg>`,
  gamepad: () => `
  <svg viewBox="0 0 560 190" class="scheme-svg" role="img" aria-label="Gamepad layout">
    <path d="M120 60 q160 -34 320 0 q52 12 46 66 q-6 46 -50 40 l-60 -22 q-96 -18 -192 0 l-60 22 q-44 6 -50 -40 q-6 -54 46 -66z" class="mbody"/>
    <circle cx="205" cy="100" r="24" class="stick"/><circle cx="355" cy="100" r="24" class="stick"/>
    <text x="205" y="152" class="sl">THR + YAW</text><text x="355" y="152" class="sl">PITCH + ROLL</text>
    <rect x="366" y="40" width="52" height="14" rx="7" class="mbtn"/><text x="452" y="51" class="sl2">RB · BOOST</text>
    <circle cx="400" cy="86" r="9" class="mbtn"/><text x="452" y="90" class="sl2">A · FIRE</text>
    <circle cx="418" cy="68" r="9" class="mbtn"/><text x="482" y="70" class="sl2">Y · CAMERA</text>
  </svg>`,
  gyro: () => `
  <svg viewBox="0 0 560 190" class="scheme-svg" role="img" aria-label="Gyroscope layout">
    <rect x="60" y="40" width="150" height="96" rx="14" class="mbody"/>
    <path d="M40 88 q-16 0 -10 -18" class="marrow"/><path d="M230 88 q16 0 10 -18" class="marrow"/>
    <text x="135" y="164" class="sl">TILT = PITCH + ROLL</text>
    <circle cx="330" cy="70" r="20" class="mbtn"/><text x="330" y="75" class="sl2b">▲</text>
    <circle cx="330" cy="120" r="20" class="mbtn"/><text x="330" y="125" class="sl2b">▼</text>
    <text x="330" y="164" class="sl">THROTTLE PADS</text>
    <circle cx="430" cy="70" r="20" class="mbtn"/><text x="430" y="75" class="sl2b">⟲</text>
    <circle cx="480" cy="70" r="20" class="mbtn"/><text x="480" y="75" class="sl2b">⟳</text>
    <circle cx="455" cy="122" r="22" class="mbtn hot"/><text x="455" y="127" class="sl2b">FIRE</text>
    <text x="455" y="168" class="sl">YAW + FIRE PADS</text>
  </svg>`,
};
const kb = (x, y, label) => `<g><rect x="${x - 14}" y="${y - 14}" width="28" height="28" rx="6" class="kcap"/><text x="${x}" y="${y + 5}" class="klab">${label}</text></g>`;
const kbW = (x, y, label, w) => `<g><rect x="${x}" y="${y - 14}" width="${w}" height="28" rx="6" class="kcap"/><text x="${x + w / 2}" y="${y + 5}" class="klab">${label}</text></g>`;

/* ── AUDIO ────────────────────────────────────────────────────── */
function tabAudio(body) {
  body.innerHTML =
    row('Master sound', toggle('c-sound', S.sound)) +
    '<p class="set-note">Each airframe carries its own synthesized engine voice — a Titan X8 drones at 58 Hz, a Viper R5 screams a 210 Hz square wave, helicopters add rotor thump. Voices switch automatically with your drone.</p>';
  $('c-sound').onchange = () => { S.sound = $('c-sound').checked; };
}

/* ── ACCOUNT ──────────────────────────────────────────────────── */
function tabAccount(body) {
  body.innerHTML = AUTH.user
    ? row('Signed in as', `<b class="mono">${AUTH.user.callsign}</b>`) +
      row('Data', '<span>Settings, stats, mission times and race results sync to Cloudflare D1.</span>') +
      row('', '<button id="acc-logout" class="btn danger">SIGN OUT</button>')
    : row('Status', '<b>Guest</b> — progress is stored only in this browser.') +
      row('', '<button id="acc-login" class="btn primary">SIGN IN / CREATE ACCOUNT</button>');
  const lo = $('acc-logout');
  if (lo) lo.onclick = async () => { const { logout } = await import('./api.js'); await logout().catch(() => {}); location.reload(); };
  const li = $('acc-login');
  if (li) li.onclick = () => location.reload();
}

function redraw(id, v) {
  $(id).querySelectorAll('.chip').forEach(b => b.classList.toggle('active', b.dataset.v === v));
}
