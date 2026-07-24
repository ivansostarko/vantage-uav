/** VANTAGE UAV · multiplayer client — WebSocket to the ArenaRoom Durable Object */
import { S, G } from '../state.js';
import { message } from '../hud.js';
import { sfx } from '../audio.js';
import { damage } from '../hud.js';

let ws = null, myId = null, sendTimer = null;

export function mpConnected() { return ws && ws.readyState === 1; }

export function mpJoin(room) {
  mpLeave();
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  try {
    ws = new WebSocket(`${proto}://${location.host}/ws/arena/${encodeURIComponent(room)}`);
  } catch { message('MULTIPLAYER OFFLINE — no arena link', 'warn'); return; }

  ws.onopen = () => {
    message(`ARENA LINK ESTABLISHED — room ${room.toUpperCase()}`, 'ok');
    sendTimer = setInterval(sendState, 125);   // ~8 Hz
  };
  ws.onmessage = (ev) => {
    let m; try { m = JSON.parse(ev.data); } catch { return; }
    switch (m.t) {
      case 'welcome': myId = m.id; G.peers = (m.peers || []).filter(p => p.p); break;
      case 'peers':   G.peers = (m.list || []).filter(p => p.p && p.id !== myId); break;
      case 'join':    message(`${m.callsign} joined the arena`, 'info', 1800); break;
      case 'leave':   message(`${m.callsign} left`, 'info', 1500); G.peers = G.peers.filter(p => p.id !== m.id); break;
      case 'chat':    pushChat(`${m.callsign}: ${m.text}`); break;
      case 'fire':    sfx.gun(); break;
      case 'hit':     if (m.target === myId) damage(6, `HIT BY ${m.id}`); break;
      case 'race':    if (m.phase === 'finish') message(`${m.callsign} finished — ${Number(m.time).toFixed(2)} s`, 'warn', 2600); break;
    }
  };
  ws.onclose = () => { clearInterval(sendTimer); G.peers = []; if (G.active && G.mode === 'multiplayer') message('ARENA LINK LOST', 'warn'); };
  ws.onerror = () => { /* onclose follows */ };
}

export function mpLeave() {
  clearInterval(sendTimer);
  if (ws) { try { ws.close(); } catch { /* gone */ } ws = null; }
  G.peers = [];
}

function sendState() {
  if (!mpConnected() || !G.active) return;
  ws.send(JSON.stringify({
    t: 'state', p: [G.lng, G.lat], alt: Math.round(G.alt),
    hdg: Math.round(G.hdg), spd: Math.round(Math.hypot(G.u, G.v)), drone: S.drone,
  }));
}

export function mpFire() { if (mpConnected()) ws.send(JSON.stringify({ t: 'fire' })); }
export function raceSend(payload) { if (mpConnected()) ws.send(JSON.stringify({ t: 'race', ...payload })); }
export function mpChat(text) { if (mpConnected()) ws.send(JSON.stringify({ t: 'chat', text })); }

function pushChat(line) {
  const log = document.getElementById('mp-chat-log');
  if (!log) return;
  const div = document.createElement('div');
  div.textContent = line;
  log.appendChild(div);
  while (log.children.length > 6) log.removeChild(log.firstChild);
  log.scrollTop = log.scrollHeight;
}
