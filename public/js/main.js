/**
 * VANTAGE UAV · application entry
 * ───────────────────────────────
 * Boot: silent login → auth screen or menu → content from D1 →
 * settings sync → map + input init. Flight loop: physics → deck
 * layers → weather FX → engine audio → HUD → camera sync.
 */
/* global THREE */
import { S, G, CONTENT, AUTH, $, on, emit, spec } from './state.js';
import { CITIES } from './config.js';
import { loadContent, pullSettings, pushSettings, postStatsDelta } from './api.js';
import { initAuthUI, trySilentLogin } from './auth-ui.js';
import { initMenu, showMenu, hideMenu } from './menu.js';
import { initSettings, openSettings } from './settings.js';
import { initMap, MAP, flyToCity, applySky, tickDeck, initFX, resetFX, tickFX, switchStyle } from './map.js';
import { initControls, input } from './controls.js';
import { stepPhysics } from './physics.js';
import { updateHUD, message } from './hud.js';
import { startEngine, tickEngine, stopEngine, sfx } from './audio.js';
import { buildDrone } from './drones/models.js';
import { startFree, tickFree } from './modes/freeflight.js';
import { startMission, tickMission } from './modes/missions.js';
import { startDogfight, tickDogfight, finish as finishDogfight } from './modes/dogfight.js';
import { startRace, tickRace } from './modes/racing.js';
import { mpJoin, mpLeave, mpFire, mpChat, mpConnected } from './modes/multiplayer.js';
import { VR, setVR, renderStereo } from './vr.js';

/* ── three.js overlay (player drone) ──────────────────────────── */
const T = { renderer: null, scene: null, camera: null, model: null };

function initOverlay() {
  if (typeof THREE === 'undefined') return;
  const cv = $('drone-layer');
  T.renderer = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: S.quality !== 'low' });
  T.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  T.scene = new THREE.Scene();
  T.scene.add(new THREE.AmbientLight(0xffffff, 0.85));
  const sun = new THREE.DirectionalLight(0xffffff, 1.2);
  sun.position.set(3, 5, 2);
  T.scene.add(sun);
  T.camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.05, 100);
  const fit = () => {
    T.renderer.setSize(innerWidth, innerHeight);
    T.camera.aspect = innerWidth / innerHeight;
    T.camera.updateProjectionMatrix();
  };
  fit(); addEventListener('resize', fit);
}

function mountDrone() {
  if (!T.scene) return;
  if (T.model) T.scene.remove(T.model);
  try {
    T.model = buildDrone(S.drone);
    T.scene.add(T.model);
  } catch { T.model = null; }
}

function renderOverlay(dt) {
  if (!T.renderer) return;
  const m = T.model;
  if (m) {
    m.visible = !G.fpv;
    m.position.set(0, -0.25, 0);
    m.rotation.set(
      G.pitch * Math.PI / 180 * 0.6,
      -G.hdg * Math.PI / 180,
      -G.roll * Math.PI / 180 * 0.6,
    );
    const thr = Math.abs(G.throttle) + Math.hypot(G.u, G.v) / (spec().maxSpeed || 20);
    for (const p of m.userData.props || []) {
      const v = (0.25 + thr) * 1.6;
      if (m.userData.rotorAxis === 'x') p.rotation.z += v; else p.rotation.y += v;
    }
    T.camera.position.set(0, 0.4, 1.9);
    T.camera.lookAt(0, -0.1, 0);
  }
  if (VR.active && G.fpv) renderStereo(T.renderer, T.scene, T.camera);
  else T.renderer.render(T.scene, T.camera);
}

/* ── camera / map follow ──────────────────────────────────────── */
function syncCamera() {
  if (!MAP.map) return;
  const zoomForAlt = 19.2 - Math.log2(Math.max(8, G.alt + 10)) * 0.92;
  MAP.map.jumpTo({
    center: [G.lng, G.lat],
    bearing: G.hdg,
    pitch: G.fpv ? Math.min(85, 78 + G.pitch * 0.15) : 62,
    zoom: G.fpv ? zoomForAlt + 0.55 : zoomForAlt,
  });
}

/* ── flight lifecycle ─────────────────────────────────────────── */
let raf = 0, lastT = 0, fireHeld = false;

function startFlight() {
  const sp = spec();
  const track = S.mode === 'racing' ? CONTENT.tracks.find(t => t.id === S.track) || CONTENT.tracks[0] : null;
  const cityKey = track ? track.city : S.city;
  const c = CITIES[cityKey];

  Object.assign(G, {
    active: true, paused: false, mode: S.mode, t: 0,
    lng: c.c[0], lat: c.c[1], alt: 30, hdg: 20,
    u: 0, v: 0, w: 0, pitch: 0, roll: 0, throttle: 0,
    battery: 100, hp: sp.hp, ammo: sp.ammo || 0, dist: 0,
    fpv: false, msn: null, wpIdx: 0, hoverT: 0, msnT: 0, msnDone: false,
    enemies: [], wave: 0, score: 0, lastFire: 0,
    race: null, gateIdx: 0, lap: 0, lapT: 0, laps: [], raceT: 0, raceDone: null,
    peers: [], trail: [], crashed: false, endReason: '',
  });

  hideMenu();
  $('screen-game').classList.add('on');
  document.body.classList.add('in-flight');
  setVR(S.vr);

  if (S.city !== cityKey) S.city = cityKey;
  flyToCity();
  applySky(); resetFX();
  mountDrone();
  startEngine(S.drone);

  if (S.mode === 'missions') {
    const msn = CONTENT.missions.find(m => m.id === S.mission) || CONTENT.missions[0];
    startMission(msn);
    applySky(); // mission may force night
  } else if (S.mode === 'dogfight') startDogfight();
  else if (S.mode === 'racing') {
    startRace(track);
    if (S.raceLive) mpJoin('race:' + track.id);
  } else if (S.mode === 'multiplayer') { mpJoin(S.city); startFree(); }
  else startFree();

  lastT = performance.now();
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(loop);
}

function endFlight() {
  G.active = false;
  cancelAnimationFrame(raf);
  stopEngine();
  mpLeave();
  setVR(false);
  document.body.classList.remove('in-flight');

  if (G.mode === 'dogfight') finishDogfight();
  postStatsDelta({
    flights: 1, flight_sec: Math.round(G.t), distance_m: Math.round(G.dist),
    kills: Math.round(G.score / 100) || 0, crashes: G.msnDone || G.raceDone ? 0 : 1,
  });

  // after-action
  $('end-title').textContent = G.msnDone || G.raceDone ? 'FLIGHT COMPLETE' : 'FLIGHT ENDED';
  $('end-reason').textContent = G.endReason || 'Recovered by ground crew.';
  $('end-stats').innerHTML = `
    <div><i>Air time</i><b>${Math.round(G.t)} s</b></div>
    <div><i>Distance</i><b>${(G.dist / 1000).toFixed(2)} km</b></div>
    ${G.mode === 'dogfight' ? `<div><i>Score</i><b>${G.score}</b></div>` : ''}
    ${G.raceDone ? `<div><i>Race</i><b>${G.raceDone.total.toFixed(2)} s</b></div><div><i>Best lap</i><b>${G.raceDone.best.toFixed(2)} s</b></div>` : ''}`;
  $('screen-end').classList.add('on');
}

function backToMenu() {
  $('screen-end').classList.remove('on');
  $('screen-game').classList.remove('on');
  $('pause-overlay').classList.remove('on');
  showMenu();
}

/* ── main loop ────────────────────────────────────────────────── */
function loop(now) {
  if (!G.active) return;
  raf = requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  if (G.paused) return;

  G.t += dt;
  const IN = input();
  fireHeld = IN.fire;

  stepPhysics(dt);

  // trail breadcrumb
  if (!G._trailT || G.t - G._trailT > 0.35) {
    G._trailT = G.t;
    G.trail.push([G.lng, G.lat]);
    if (G.trail.length > 120) G.trail.shift();
  }

  if (G.mode === 'missions') tickMission(dt);
  else if (G.mode === 'dogfight') tickDogfight(dt, fireHeld);
  else if (G.mode === 'racing') tickRace(dt);
  else tickFree(dt);

  if (fireHeld && G.mode === 'multiplayer' && spec().armed && G.t - G.lastFire > 0.15) {
    G.lastFire = G.t; sfx.gun(); mpFire();
  }

  tickDeck(now);
  tickFX(dt);
  tickEngine(Math.abs(G.throttle), Math.hypot(G.u, G.v) / (spec().maxSpeed || 20));
  updateHUD();
  syncCamera();
  renderOverlay(dt);

  if (G.crashed) endFlight();
}

/* ── wiring ───────────────────────────────────────────────────── */
function wire() {
  on('launch', startFlight);
  on('open-settings', openSettings);
  on('toggle-camera', () => { if (G.active) { G.fpv = !G.fpv; message(G.fpv ? 'FPV CAMERA' : 'CHASE CAMERA', 'info', 1200); } });
  on('toggle-pause', () => {
    if (!G.active) return;
    G.paused = !G.paused;
    $('pause-overlay').classList.toggle('on', G.paused);
    if (!G.paused) lastT = performance.now();
  });

  let camDeb = 0, pauseDeb = 0;
  on('toggle-camera-debounced', () => { const n = Date.now(); if (n - camDeb > 350) { camDeb = n; emit('toggle-camera'); } });
  on('toggle-pause-debounced', () => { const n = Date.now(); if (n - pauseDeb > 350) { pauseDeb = n; emit('toggle-pause'); } });

  $('btn-end').onclick = () => { G.crashed = true; G.endReason = 'RTB — pilot ended the flight.'; };
  $('btn-resume').onclick = () => emit('toggle-pause');
  $('btn-quit').onclick = () => { $('pause-overlay').classList.remove('on'); G.active = false; cancelAnimationFrame(raf); stopEngine(); mpLeave(); setVR(false); document.body.classList.remove('in-flight'); backToMenu(); };
  $('btn-again').onclick = () => { $('screen-end').classList.remove('on'); startFlight(); };
  $('btn-menu').onclick = backToMenu;
  $('btn-pause-settings').onclick = openSettings;

  const chat = $('mp-chat-input');
  if (chat) chat.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && chat.value.trim()) { mpChat(chat.value.trim()); chat.value = ''; }
    e.stopPropagation();
  });

  on('authed', async () => {
    $('screen-auth').classList.remove('on');
    await pullSettings();
    showMenu();
    pushSettings();
  });
}

/* ── boot ─────────────────────────────────────────────────────── */
async function boot() {
  try { initControls(); } catch (e) { console.error('controls', e); }
  try { initSettings(); } catch (e) { console.error('settings', e); }
  try { initAuthUI(); } catch (e) { console.error('auth', e); }
  wire();

  await loadContent();
  try { initMenu(); } catch (e) { console.error('menu', e); }
  try { initMap(); } catch (e) { console.error('map', e); $('net-state').textContent = 'MAP OFFLINE'; }
  try { initOverlay(); } catch (e) { console.error('overlay', e); }
  try { initFX(); } catch (e) { console.error('fx', e); }

  const authed = await trySilentLogin();
  if (authed) {
    await pullSettings();
    showMenu();
  } else {
    $('screen-auth').classList.add('on');
  }
  $('boot-veil').classList.add('off');
}

boot();
