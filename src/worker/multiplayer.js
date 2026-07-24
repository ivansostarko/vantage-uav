/**
 * VANTAGE UAV · ArenaRoom Durable Object
 * ──────────────────────────────────────
 * One instance per room (`/ws/arena/:room`). Rooms are named
 * `<city>` for open multiplayer or `race:<trackId>` for live races.
 *
 * Protocol (JSON messages):
 *   client → server
 *     {t:'state', p:[lng,lat], alt, hdg, spd, drone}   ~8 Hz position beacon
 *     {t:'chat', text}                                  room chat (≤200 chars)
 *     {t:'fire'}                                        weapon event (relayed)
 *     {t:'hit', target}                                 claim a hit on peer id
 *     {t:'race', phase:'gate'|'lap'|'finish', gate, lap, time}
 *   server → client
 *     {t:'welcome', id, peers:[{id,callsign,...}]}
 *     {t:'join'|'leave', id, callsign}
 *     {t:'peers', list:[{id,callsign,p,alt,hdg,spd,drone}]}  broadcast ~8 Hz
 *     {t:'chat', id, callsign, text}
 *     {t:'fire'|'hit', id, ...}
 *     {t:'race', id, callsign, ...}
 *
 * Uses the WebSocket Hibernation API so idle rooms cost nothing.
 */
export class ArenaRoom {
  constructor(state, env) {
    this.state = state;
    this.env = env;
  }

  async fetch(request) {
    if (request.headers.get('upgrade') !== 'websocket') {
      return new Response('expected websocket', { status: 426 });
    }
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);

    let meta = { id: crypto.randomUUID().slice(0, 8), callsign: 'GUEST-' + Math.floor(Math.random() * 900 + 100) };
    try {
      const u = JSON.parse(request.headers.get('x-vantage-user') || '');
      if (u && u.callsign) meta = { id: 'u' + u.id + '-' + meta.id, callsign: u.callsign };
    } catch { /* guest */ }

    server.serializeAttachment({ ...meta, p: null, alt: 0, hdg: 0, spd: 0, drone: 'colibri' });
    this.state.acceptWebSocket(server);

    server.send(JSON.stringify({ t: 'welcome', id: meta.id, peers: this.roster(server) }));
    this.broadcast({ t: 'join', id: meta.id, callsign: meta.callsign }, server);
    return new Response(null, { status: 101, webSocket: client });
  }

  roster(except) {
    return this.state.getWebSockets()
      .filter(ws => ws !== except)
      .map(ws => ws.deserializeAttachment())
      .filter(Boolean);
  }

  broadcast(obj, except) {
    const msg = JSON.stringify(obj);
    for (const ws of this.state.getWebSockets()) {
      if (ws === except) continue;
      try { ws.send(msg); } catch { /* closing */ }
    }
  }

  async webSocketMessage(ws, raw) {
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    const me = ws.deserializeAttachment() || {};

    switch (m.t) {
      case 'state': {
        if (!Array.isArray(m.p) || m.p.length !== 2) return;
        const upd = {
          ...me,
          p: [Number(m.p[0]) || 0, Number(m.p[1]) || 0],
          alt: Number(m.alt) || 0, hdg: Number(m.hdg) || 0,
          spd: Number(m.spd) || 0, drone: String(m.drone || 'colibri').slice(0, 24),
        };
        ws.serializeAttachment(upd);
        // Fan out roster at most every 120 ms per room
        const now = Date.now();
        if (!this._last || now - this._last > 120) {
          this._last = now;
          this.broadcast({ t: 'peers', list: this.state.getWebSockets().map(s => s.deserializeAttachment()).filter(x => x && x.p) });
        }
        break;
      }
      case 'chat':
        this.broadcast({ t: 'chat', id: me.id, callsign: me.callsign, text: String(m.text || '').slice(0, 200) });
        break;
      case 'fire':
        this.broadcast({ t: 'fire', id: me.id }, ws);
        break;
      case 'hit':
        this.broadcast({ t: 'hit', id: me.id, target: String(m.target || '').slice(0, 32) });
        break;
      case 'race':
        this.broadcast({
          t: 'race', id: me.id, callsign: me.callsign,
          phase: String(m.phase || '').slice(0, 12),
          gate: Number(m.gate) || 0, lap: Number(m.lap) || 0, time: Number(m.time) || 0,
        });
        break;
    }
  }

  async webSocketClose(ws) {
    const me = ws.deserializeAttachment() || {};
    this.broadcast({ t: 'leave', id: me.id, callsign: me.callsign }, ws);
  }

  async webSocketError(ws) {
    return this.webSocketClose(ws);
  }
}
