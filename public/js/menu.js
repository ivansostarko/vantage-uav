/**
 * VANTAGE UAV · operations menu (fully redesigned)
 * ────────────────────────────────────────────────
 * Left rail  — OPERATIONS: Free Flight · Missions · Racing · Dogfight · Multiplayer
 * Centre     — context panel (mission/track pickers, arena info) + HANGAR fleet grid
 * Right      — live 3D airframe preview, spec sheet, pilot card, leaderboard
 */
/* global THREE */
import { S, G, CONTENT, AUTH, $, emit, on } from './state.js';
import { CITIES } from './config.js';
import { pushSettings, getStats, myBests, raceBoard, scoreBoard, logout } from './api.js';
import { buildDrone } from './drones/models.js';
import { sfx } from './audio.js';

const OPS = [
  { id: 'free',        name: 'Free Flight',  desc: 'Open skies over any city. No rules, no clock.' },
  { id: 'missions',    name: 'Missions',     desc: 'Waypoint operations — delivery, recon, slalom.' },
  { id: 'racing',      name: 'Racing',       desc: 'Timed gate circuits. Global D1 leaderboards.' },
  { id: 'dogfight',    name: 'Dogfight',     desc: 'Hostile waves. Armed airframes recommended.' },
  { id: 'multiplayer', name: 'Multiplayer',  desc: 'Live arena — fly with other pilots in real time.' },
];

const CAT_LABEL = {
  quadcopter: 'QUAD', hexacopter: 'HEXA', octocopter: 'OCTO', 'fixed-wing': 'FIXED-WING',
  vtol: 'VTOL', helicopter: 'HELI', fpv: 'FPV', racing: 'RACING',
};

let preview = null;   // { renderer, scene, camera, model, raf }

export function initMenu() {
  renderOps();
  renderCities();
  on('content', () => { renderHangar(); renderContext(); refreshBoards(); });
  renderHangar();
  renderContext();
  refreshPilot();
  refreshBoards();

  $('btn-launch').onclick = () => { sfx.ui(); emit('launch'); };
  $('btn-settings').onclick = () => { sfx.ui(); emit('open-settings'); };
  const lo = $('btn-logout');
  lo.onclick = async () => { await logout().catch(() => {}); location.reload(); };
}

export function showMenu() {
  $('screen-menu').classList.add('on');
  $('screen-auth').classList.remove('on');
  $('screen-game').classList.remove('on');
  refreshPilot();
  refreshBoards();
  startPreview();
}

export function hideMenu() {
  $('screen-menu').classList.remove('on');
  stopPreview();
}

/* ── operations rail ──────────────────────────────────────────── */
function renderOps() {
  const list = $('ops-list');
  list.innerHTML = '';
  for (const op of OPS) {
    const el = document.createElement('button');
    el.className = 'op-item' + (S.mode === op.id ? ' active' : '');
    el.innerHTML = `<span class="op-name">${op.name}</span><span class="op-desc">${op.desc}</span>`;
    el.onclick = () => { S.mode = op.id; pushSettings(); sfx.ui(); renderOps(); renderContext(); refreshBoards(); };
    list.appendChild(el);
  }
}

/* ── city chips ───────────────────────────────────────────────── */
function renderCities() {
  const row = $('city-row');
  row.innerHTML = '';
  for (const [key, c] of Object.entries(CITIES)) {
    const b = document.createElement('button');
    b.className = 'chip' + (S.city === key ? ' active' : '');
    b.textContent = c.name;
    b.onclick = () => { S.city = key; pushSettings(); sfx.ui(); renderCities(); };
    row.appendChild(b);
  }
}

/* ── context panel (per operation) ────────────────────────────── */
function renderContext() {
  const box = $('ctx-panel');
  box.innerHTML = '';
  const title = document.createElement('div');
  title.className = 'panel-title';

  if (S.mode === 'missions') {
    title.textContent = 'MISSION SELECT';
    box.appendChild(title);
    myBests().then(({ missions }) => {
      const bests = Object.fromEntries((missions || []).map(m => [m.mission_id, m.best_sec]));
      for (const m of CONTENT.missions) {
        const el = document.createElement('button');
        el.className = 'ctx-item' + (S.mission === m.id ? ' active' : '');
        const best = bests[m.id] ? `BEST ${bests[m.id].toFixed(1)} s` : 'NOT FLOWN';
        el.innerHTML = `<b>${m.name}</b><span>${m.brief}</span><i>${best}</i>`;
        el.onclick = () => { S.mission = m.id; sfx.ui(); renderContext(); };
        box.appendChild(el);
      }
      if (!S.mission && CONTENT.missions[0]) S.mission = CONTENT.missions[0].id;
    });
  } else if (S.mode === 'racing') {
    title.textContent = 'TRACK SELECT';
    box.appendChild(title);
    for (const t of CONTENT.tracks) {
      const el = document.createElement('button');
      el.className = 'ctx-item' + (S.track === t.id ? ' active' : '');
      el.innerHTML = `<b>${t.name}</b><span>${CITIES[t.city]?.name || t.city} · ${t.laps} laps · ${t.gates.length} gates</span><i>SOLO OR LIVE</i>`;
      el.onclick = () => { S.track = t.id; sfx.ui(); renderContext(); refreshBoards(); };
      box.appendChild(el);
    }
    if (!S.track && CONTENT.tracks[0]) S.track = CONTENT.tracks[0].id;
    const live = document.createElement('label');
    live.className = 'ctx-toggle';
    live.innerHTML = `<input type="checkbox" id="race-live" ${S.raceLive ? 'checked' : ''}/> Live room — race against connected pilots`;
    live.querySelector('input') && (live.onchange = () => { S.raceLive = $('race-live').checked; });
    box.appendChild(live);
  } else if (S.mode === 'multiplayer') {
    title.textContent = 'ARENA';
    box.appendChild(title);
    const info = document.createElement('div');
    info.className = 'ctx-note';
    info.innerHTML = AUTH.user
      ? `You will join the <b>${CITIES[S.city].name}</b> arena as <b>${AUTH.user.callsign}</b>. Every connected pilot in this city shares one live airspace — positions, chat and weapon events are relayed in real time.`
      : `Guests join with a random callsign. <b>Sign in</b> to fly under your own name and appear on leaderboards.`;
    box.appendChild(info);
  } else if (S.mode === 'dogfight') {
    title.textContent = 'ENGAGEMENT BRIEF';
    box.appendChild(title);
    const info = document.createElement('div');
    info.className = 'ctx-note';
    info.innerHTML = 'Hostile waves escalate until you are down. Armed airframes — <b>TALON STRIKE</b> or <b>CONDOR MALE</b> — can shoot back; everything else must evade. Kills bank score to the global board.';
    box.appendChild(info);
  } else {
    title.textContent = 'FLIGHT BRIEF';
    box.appendChild(title);
    const info = document.createElement('div');
    info.className = 'ctx-note';
    info.textContent = 'Unrestricted VFR over the selected city. Ideal for learning an airframe or sightseeing in FPV.';
    box.appendChild(info);
  }
}

/* ── hangar ───────────────────────────────────────────────────── */
function renderHangar() {
  const grid = $('hangar-grid');
  grid.innerHTML = '';
  for (const d of CONTENT.drones) {
    const el = document.createElement('button');
    el.className = 'drone-card' + (S.drone === d.id ? ' active' : '');
    el.innerHTML = `
      <span class="dc-cat" data-class="${d.class}">${CAT_LABEL[d.category] || d.category}</span>
      <span class="dc-name">${d.name}</span>
      <span class="dc-bars">
        ${bar('SPD', d.maxSpeed / 44)}${bar('AGI', d.agility / 220)}${bar('END', d.battery / 5400)}${bar('ARM', d.hp / 160)}
      </span>`;
    el.onclick = () => { S.drone = d.id; pushSettings(); sfx.ui(); renderHangar(); updatePreviewModel(); renderSpec(); };
    grid.appendChild(el);
  }
  renderSpec();
}

const bar = (label, v) =>
  `<span class="bar"><i>${label}</i><b><u style="width:${Math.round(Math.min(1, v) * 100)}%"></u></b></span>`;

function renderSpec() {
  const d = CONTENT.drones.find(x => x.id === S.drone) || CONTENT.drones[0];
  if (!d) return;
  $('spec-name').textContent = d.name;
  $('spec-cat').textContent = `${(CAT_LABEL[d.category] || d.category)} · ${d.class.toUpperCase()}${d.armed ? ' · ARMED' : ''}`;
  $('spec-desc').textContent = d.desc || '';
  $('spec-rows').innerHTML = `
    <div><i>Top speed</i><b>${Math.round(d.maxSpeed * 3.6)} km/h</b></div>
    <div><i>Climb</i><b>${d.climb} m/s</b></div>
    <div><i>Endurance</i><b>${Math.round(d.battery / 60)} min</b></div>
    <div><i>Airframe</i><b>${d.hp} HP</b></div>`;
}

/* ── 3D preview ───────────────────────────────────────────────── */
function startPreview() {
  if (typeof THREE === 'undefined') return;
  const cv = $('preview-canvas');
  if (!cv) return;
  if (!preview) {
    const renderer = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    const scene = new THREE.Scene();
    scene.add(new THREE.AmbientLight(0xffffff, 0.9));
    const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(2, 3, 2); scene.add(key);
    const rim = new THREE.DirectionalLight(0xbcd2ff, 0.7); rim.position.set(-2, 1, -2); scene.add(rim);
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 50);
    camera.position.set(0, 1.1, 2.9); camera.lookAt(0, 0.05, 0);
    preview = { renderer, scene, camera, model: null, raf: 0 };
  }
  updatePreviewModel();
  const loop = () => {
    if (!$('screen-menu').classList.contains('on')) return;
    const { renderer, scene, camera, model } = preview;
    const w = cv.clientWidth || 320, h = cv.clientHeight || 240;
    if (cv.width !== w * 2) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
    if (model) {
      model.rotation.y += 0.008;
      for (const p of model.userData.props || []) {
        if (model.userData.rotorAxis === 'x') p.rotation.z += 0.5; else p.rotation.y += 0.5;
      }
    }
    renderer.render(scene, camera);
    preview.raf = requestAnimationFrame(loop);
  };
  cancelAnimationFrame(preview.raf);
  preview.raf = requestAnimationFrame(loop);
}

function stopPreview() { if (preview) cancelAnimationFrame(preview.raf); }

function updatePreviewModel() {
  if (!preview) return;
  if (preview.model) preview.scene.remove(preview.model);
  try {
    preview.model = buildDrone(S.drone);
    preview.model.position.y = -0.05;
    preview.scene.add(preview.model);
  } catch { preview.model = null; }
}

/* ── pilot card + leaderboard ─────────────────────────────────── */
async function refreshPilot() {
  $('pilot-name').textContent = AUTH.user ? AUTH.user.callsign : 'GUEST';
  $('pilot-sub').textContent = AUTH.user ? 'synced to cloud (D1)' : 'local progress only — sign in to sync';
  $('btn-logout').textContent = AUTH.user ? 'SIGN OUT' : 'SIGN IN';
  const s = await getStats();
  $('pilot-stats').innerHTML = `
    <div><i>Flights</i><b>${s.flights || 0}</b></div>
    <div><i>Air time</i><b>${Math.round((s.flight_sec || 0) / 60)} min</b></div>
    <div><i>Distance</i><b>${((s.distance_m || 0) / 1000).toFixed(1)} km</b></div>
    <div><i>Kills</i><b>${s.kills || 0}</b></div>`;
}

async function refreshBoards() {
  const box = $('board-rows');
  const title = $('board-title');
  let rows = [], fmt;
  if (S.mode === 'racing' && S.track) {
    title.textContent = `LEADERBOARD · ${(CONTENT.tracks.find(t => t.id === S.track)?.name) || ''}`;
    rows = await raceBoard(S.track);
    fmt = (r) => `${r.total_sec.toFixed(2)} s`;
  } else if (S.mode === 'missions' && S.mission) {
    title.textContent = `FASTEST · ${(CONTENT.missions.find(m => m.id === S.mission)?.name) || ''}`;
    rows = await scoreBoard('mission', S.mission);
    fmt = (r) => `${r.value.toFixed(1)} s`;
  } else {
    title.textContent = 'DOGFIGHT · TOP PILOTS';
    rows = await scoreBoard('dogfight');
    fmt = (r) => `${Math.round(r.value)}`;
  }
  box.innerHTML = rows.length
    ? rows.slice(0, 8).map((r, i) => `<div class="brow"><s>${i + 1}</s><b>${esc(r.callsign || r.username)}</b><i>${fmt(r)}</i></div>`).join('')
    : '<div class="brow empty">No entries yet — set the first time.</div>';
}

const esc = (s) => String(s || '').replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]));
