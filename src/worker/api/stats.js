/** VANTAGE UAV · pilot aggregate stats */
import { json, err, readBody, one, run } from '../db.js';
import { requireUser } from '../auth.js';

export async function handleStats(request, env) {
  let user;
  try { user = await requireUser(request, env); } catch { return err(401, 'login required'); }

  if (request.method === 'GET') {
    const s = await one(env, 'SELECT flights, flight_sec, distance_m, kills, crashes FROM pilot_stats WHERE user_id = ?', user.id);
    return json({ stats: s || { flights: 0, flight_sec: 0, distance_m: 0, kills: 0, crashes: 0 } });
  }

  if (request.method === 'POST') {
    // Client posts a *delta* at flight end: {flights,flight_sec,distance_m,kills,crashes}
    const d = await readBody(request);
    const n = (v) => Math.max(0, Math.min(Number(v) || 0, 1e7));
    await run(env,
      `INSERT INTO pilot_stats (user_id, flights, flight_sec, distance_m, kills, crashes)
       VALUES (?,?,?,?,?,?)
       ON CONFLICT(user_id) DO UPDATE SET
         flights = flights + excluded.flights,
         flight_sec = flight_sec + excluded.flight_sec,
         distance_m = distance_m + excluded.distance_m,
         kills = kills + excluded.kills,
         crashes = crashes + excluded.crashes`,
      user.id, n(d.flights), n(d.flight_sec), n(d.distance_m), n(d.kills), n(d.crashes));
    return json({ ok: true });
  }
  return err(405, 'method not allowed');
}
