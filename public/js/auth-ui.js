/** VANTAGE UAV · authentication screen (username + password only) */
import { $, AUTH, emit } from './state.js';
import { login, register, whoami } from './api.js';
import { sfx } from './audio.js';

let mode = 'login';

export function initAuthUI() {
  $('auth-tab-login').onclick = () => setMode('login');
  $('auth-tab-register').onclick = () => setMode('register');
  $('auth-form').addEventListener('submit', onSubmit);
  $('auth-guest').onclick = () => {
    AUTH.user = null; AUTH.guest = true;
    emit('authed');
  };
}

function setMode(m) {
  mode = m;
  $('auth-tab-login').classList.toggle('active', m === 'login');
  $('auth-tab-register').classList.toggle('active', m === 'register');
  $('auth-submit').textContent = m === 'login' ? 'SIGN IN' : 'CREATE ACCOUNT';
  $('auth-hint').textContent = m === 'login'
    ? 'Welcome back, pilot.'
    : 'Pick a username and password — that is all we ask. No e-mail, no phone.';
  err('');
}

async function onSubmit(e) {
  e.preventDefault();
  const username = $('auth-user').value.trim();
  const password = $('auth-pass').value;
  const btn = $('auth-submit');
  btn.disabled = true; btn.textContent = '…';
  try {
    const fn = mode === 'login' ? login : register;
    const { user } = await fn(username, password);
    AUTH.user = user; AUTH.guest = false;
    sfx.ui();
    emit('authed');
  } catch (ex) {
    err(ex.message || 'Something went wrong');
  } finally {
    btn.disabled = false;
    btn.textContent = mode === 'login' ? 'SIGN IN' : 'CREATE ACCOUNT';
  }
}

function err(msg) {
  const el = $('auth-error');
  el.textContent = msg;
  el.style.display = msg ? '' : 'none';
}

/** Returns true when a session already exists (skip the auth screen). */
export async function trySilentLogin() {
  const user = await whoami();
  return !!user;
}
