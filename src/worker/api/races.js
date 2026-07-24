/** VANTAGE UAV · racing results + leaderboards */
import { json, err, readBody, all, run } from '../db.js';
import { requireUser } from '../auth.js';

export async function handleRaces(request, env, path) {
  // GET /api/races/board?track=city-sprint — public leaderboard
  if (request.method === 'GET' && path === '/api/races/board') {
    const track = new URL(request.url).searchParams.get('track');
    if (!track) return err(400, 'track required');
    const rows = await all(env,
      `SELECT u.callsign, u.username, r.total_sec, r.best_lap, r.drone_id, r.created_at
       FROM race_results r JOIN users u ON u.id = r.user_id
       WHERE r.track_id = ? ORDER BY r.total_sec ASC LIMIT 20`, track);
    return json({ board: rows });
  }

  // POST /api/races — submit a finished race
  if (request.method === 'POST' && (path === '/api/races' || path === '/api/races/')) {
    let user;
    try { user = await requireUser(request, env); } catch { return err(401, 'login required'); }
    const b = await readBody(request);
    const total = Number(b.total_sec), lap = Number(b.best_lap);
    if (!b.track || !Number.isFinite(total) || total <= 0 || total > 86400) return err(400, 'bad result');
    await run(env,
      'INSERT INTO race_results (user_id, track_id, drone_id, total_sec, best_lap) VALUES (?,?,?,?,?)',
      user.id, String(b.track), b.drone || null, total, Number.isFinite(lap) ? lap : total);
    return json({ ok: true });
  }

  return err(404, 'unknown races endpoint');
}
