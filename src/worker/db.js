/** VANTAGE UAV · shared worker helpers (responses + D1 access) */

export const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...headers },
  });

export const err = (status, message) => json({ error: message }, status);

export async function readBody(request) {
  try { return await request.json(); } catch { return {}; }
}

/** first row or null */
export async function one(env, sql, ...binds) {
  const r = await env.DB.prepare(sql).bind(...binds).first();
  return r ?? null;
}

/** all rows */
export async function all(env, sql, ...binds) {
  const { results } = await env.DB.prepare(sql).bind(...binds).all();
  return results || [];
}

/** write */
export async function run(env, sql, ...binds) {
  return env.DB.prepare(sql).bind(...binds).run();
}
