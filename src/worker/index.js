/**
 * VANTAGE UAV · Cloudflare Worker entry
 * ─────────────────────────────────────
 * Routes:
 *   /api/auth/*      register / login / logout / me
 *   /api/content/*   fleet, missions, race tracks (seeded reference data)
 *   /api/settings    cloud-synced user settings (GET/PUT)
 *   /api/stats       pilot aggregates (GET/POST delta)
 *   /api/scores/*    submit + leaderboards (dogfight, missions)
 *   /api/races/*     submit + leaderboards (racing)
 *   /ws/arena/:room  WebSocket → ArenaRoom Durable Object (multiplayer/racing)
 *   everything else  static client from /public (Workers Assets)
 */
import { handleAuth, requireUser } from './auth.js';
import { handleContent } from './api/content.js';
import { handleSettings } from './api/settings.js';
import { handleStats } from './api/stats.js';
import { handleScores } from './api/scores.js';
import { handleRaces } from './api/races.js';
import { json, err } from './db.js';

export { ArenaRoom } from './multiplayer.js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const p = url.pathname;

    try {
      // ── Realtime: hand the socket to the room's Durable Object ──
      if (p.startsWith('/ws/arena/')) {
        const room = p.split('/')[3] || 'lobby';
        const user = await requireUser(request, env).catch(() => null);
        const id = env.ARENA.idFromName(room);
        const stub = env.ARENA.get(id);
        const fwd = new Request(request.url, request);
        fwd.headers.set('x-vantage-user', user ? JSON.stringify({ id: user.id, callsign: user.callsign || user.username }) : '');
        return stub.fetch(fwd);
      }

      if (p.startsWith('/api/auth/'))    return await handleAuth(request, env, p);
      if (p.startsWith('/api/content'))  return await handleContent(request, env, p);
      if (p === '/api/settings')         return await handleSettings(request, env);
      if (p === '/api/stats')            return await handleStats(request, env);
      if (p.startsWith('/api/scores'))   return await handleScores(request, env, p);
      if (p.startsWith('/api/races'))    return await handleRaces(request, env, p);
      if (p === '/api/health')           return json({ ok: true, app: env.APP_NAME || 'VANTAGE UAV', t: Date.now() });
      if (p.startsWith('/api/'))         return err(404, 'unknown endpoint');

      // ── Static client ──
      return env.ASSETS.fetch(request);
    } catch (e) {
      console.error('worker error', p, e);
      return err(500, 'internal error');
    }
  },
};
