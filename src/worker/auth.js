/**
 * VANTAGE UAV · authentication
 * Username + password only (no email / phone verification by design).
 * PBKDF2-SHA-256 via WebCrypto · opaque session tokens in D1 ·
 * HttpOnly SameSite=Lax cookie `vantage_session`.
 */
import { json, err, readBody, one, run } from './db.js';

const COOKIE = 'vantage_session';
const ITER = 120_000;

const hex = (buf) => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const rand = (n = 32) => hex(crypto.getRandomValues(new Uint8Array(n)));

async function pbkdf2(password, saltHex, iter = ITER) {
  const enc = new TextEncoder();
  const salt = new Uint8Array(saltHex.match(/../g).map(h => parseInt(h, 16)));
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, key, 256);
  return hex(bits);
}

export async function hashPassword(password) {
  const salt = rand(16);
  return `pbkdf2$${ITER}$${salt}$${await pbkdf2(password, salt)}`;
}

export async function verifyPassword(password, stored) {
  const [scheme, iter, salt, want] = String(stored).split('$');
  if (scheme !== 'pbkdf2') return false;
  const got = await pbkdf2(password, salt, Number(iter));
  // constant-time compare
  if (got.length !== want.length) return false;
  let diff = 0;
  for (let i = 0; i < got.length; i++) diff |= got.charCodeAt(i) ^ want.charCodeAt(i);
  return diff === 0;
}

function getCookie(request, name) {
  const c = request.headers.get('cookie') || '';
  const m = c.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return m ? m[1] : null;
}

function sessionCookie(token, days) {
  const max = token ? days * 86400 : 0;
  return `${COOKIE}=${token || ''}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${max}`;
}

/** Resolve the logged-in user from the session cookie (throws 401). */
export async function requireUser(request, env) {
  const token = getCookie(request, COOKIE);
  if (!token) throw new Error('401');
  const row = await one(env,
    `SELECT u.id, u.username, u.callsign FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token = ? AND s.expires_at > datetime('now')`, token);
  if (!row) throw new Error('401');
  return row;
}

export async function handleAuth(request, env, path) {
  const ttlDays = Number(env.SESSION_TTL_DAYS || 30);

  if (path === '/api/auth/register' && request.method === 'POST') {
    const { username, password } = await readBody(request);
    const name = String(username || '').trim();
    if (!/^[a-zA-Z0-9_.-]{3,24}$/.test(name)) return err(400, 'Username: 3–24 chars, letters/digits/._-');
    if (String(password || '').length < 6)     return err(400, 'Password: at least 6 characters');
    if (await one(env, 'SELECT id FROM users WHERE username = ?', name)) return err(409, 'Username already taken');
    const pass = await hashPassword(password);
    const { meta } = await run(env, 'INSERT INTO users (username, pass_hash, callsign) VALUES (?,?,?)', name, pass, name.toUpperCase());
    await run(env, 'INSERT INTO pilot_stats (user_id) VALUES (?)', meta.last_row_id);
    return issueSession(env, meta.last_row_id, name, ttlDays);
  }

  if (path === '/api/auth/login' && request.method === 'POST') {
    const { username, password } = await readBody(request);
    const u = await one(env, 'SELECT id, username, callsign, pass_hash FROM users WHERE username = ?', String(username || '').trim());
    if (!u || !(await verifyPassword(password || '', u.pass_hash))) return err(401, 'Invalid username or password');
    await run(env, "UPDATE users SET last_login_at = datetime('now') WHERE id = ?", u.id);
    return issueSession(env, u.id, u.callsign || u.username, ttlDays);
  }

  if (path === '/api/auth/logout' && request.method === 'POST') {
    const token = getCookie(request, COOKIE);
    if (token) await run(env, 'DELETE FROM sessions WHERE token = ?', token);
    return json({ ok: true }, 200, { 'set-cookie': sessionCookie(null, 0) });
  }

  if (path === '/api/auth/me') {
    try {
      const u = await requireUser(request, env);
      return json({ user: u });
    } catch { return json({ user: null }); }
  }

  return err(404, 'unknown auth endpoint');
}

async function issueSession(env, userId, callsign, ttlDays) {
  const token = rand(32);
  await run(env,
    `INSERT INTO sessions (token, user_id, expires_at) VALUES (?,?, datetime('now', ?))`,
    token, userId, `+${ttlDays} days`);
  return json({ user: { id: userId, callsign } }, 200, { 'set-cookie': sessionCookie(token, ttlDays) });
}
