/** VANTAGE UAV · dogfight + mission scores and leaderboards */
import { json, err, readBody, all, one, run } from '../db.js';
import { requireUser } from '../auth.js';

export async function handleScores(request, env, path) {
  // GET /api/scores/board?mode=dogfight[&ref=ringrun] — public leaderboard
  if (request.method === 'GET' && path === '/api/scores/board') {
    const url = new URL(request.url);
    const mode = url.searchParams.get('mode') === 'mission' ? 'mission' : 'dogfight';
    const ref = url.searchParams.get('ref');
    const order = mode === 'mission' ? 'ASC' : 'DESC';   // missions: fastest wins
    const rows = await all(env,
      `SELECT u.callsign, u.username, s.value, s.city, s.drone_id, s.created_at
       FROM scores s JOIN users u ON u.id = s.user_id
       WHERE s.mode = ? AND (? IS NULL OR s.ref_id = ?)
       ORDER BY s.value ${order} LIMIT 20`, mode, ref, ref);
    return json({ board: rows });
  }

  // POST /api/scores — submit a result (auth required)
  if (request.method === 'POST' && (path === '/api/scores' || path === '/api/scores/')) {
    let user;
    try { user = await requireUser(request, env); } catch { return err(401, 'login required'); }
    const b = await readBody(request);
    const mode = b.mode === 'mission' ? 'mission' : 'dogfight';
    const value = Number(b.value);
    if (!Number.isFinite(value) || value < 0 || value > 1e6) return err(400, 'bad value');
    await run(env,
      'INSERT INTO scores (user_id, mode, ref_id, city, drone_id, value) VALUES (?,?,?,?,?,?)',
      user.id, mode, b.ref || null, b.city || null, b.drone || null, value);
    if (mode === 'mission' && b.ref) {
      await run(env,
        `INSERT INTO mission_progress (user_id, mission_id, best_sec) VALUES (?,?,?)
         ON CONFLICT(user_id, mission_id) DO UPDATE SET
           best_sec = MIN(best_sec, excluded.best_sec), updated_at = datetime('now')`,
        user.id, b.ref, value);
    }
    return json({ ok: true });
  }

  // GET /api/scores/mine — this pilot's bests
  if (request.method === 'GET' && path === '/api/scores/mine') {
    let user;
    try { user = await requireUser(request, env); } catch { return err(401, 'login required'); }
    const missions = await all(env, 'SELECT mission_id, best_sec FROM mission_progress WHERE user_id = ?', user.id);
    const best = await one(env, "SELECT MAX(value) AS hs FROM scores WHERE user_id = ? AND mode = 'dogfight'", user.id);
    return json({ missions, highScore: best?.hs || 0 });
  }

  return err(404, 'unknown scores endpoint');
}
