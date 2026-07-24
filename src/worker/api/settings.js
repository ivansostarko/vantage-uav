/** VANTAGE UAV · cloud-synced user settings (replaces localStorage as source of truth) */
import { json, err, readBody, one, run } from '../db.js';
import { requireUser } from '../auth.js';

export async function handleSettings(request, env) {
  let user;
  try { user = await requireUser(request, env); } catch { return err(401, 'login required'); }

  if (request.method === 'GET') {
    const row = await one(env, 'SELECT json FROM user_settings WHERE user_id = ?', user.id);
    return json({ settings: row ? JSON.parse(row.json) : null });
  }

  if (request.method === 'PUT' || request.method === 'POST') {
    const body = await readBody(request);
    const blob = JSON.stringify(body.settings || {});
    if (blob.length > 16384) return err(413, 'settings too large');
    await run(env,
      `INSERT INTO user_settings (user_id, json, updated_at) VALUES (?,?, datetime('now'))
       ON CONFLICT(user_id) DO UPDATE SET json = excluded.json, updated_at = datetime('now')`,
      user.id, blob);
    return json({ ok: true });
  }
  return err(405, 'method not allowed');
}
