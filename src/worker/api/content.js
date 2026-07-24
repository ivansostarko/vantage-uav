/** VANTAGE UAV · reference content API (fleet / missions / race tracks) */
import { json, all } from '../db.js';

export async function handleContent(request, env, path) {
  if (path === '/api/content' || path === '/api/content/all') {
    const [drones, missions, tracks] = await Promise.all([
      all(env, 'SELECT * FROM drones ORDER BY sort'),
      all(env, 'SELECT * FROM missions ORDER BY sort'),
      all(env, 'SELECT * FROM race_tracks ORDER BY sort'),
    ]);
    return json({
      drones:   drones.map(d => ({ id: d.id, name: d.name, class: d.class, category: d.category, ...JSON.parse(d.spec_json) })),
      missions: missions.map(m => ({ id: m.id, name: m.name, brief: m.brief, ...JSON.parse(m.def_json) })),
      tracks:   tracks.map(t => ({ id: t.id, name: t.name, city: t.city, laps: t.laps, gates: JSON.parse(t.gates_json) })),
    }, 200, { 'cache-control': 'public, max-age=300' });
  }
  return json({ error: 'unknown content endpoint' }, 404);
}
