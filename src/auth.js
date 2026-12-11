import { supabase } from './supabase.js';

const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const shell = (inner) => `
  <div class="au-box" role="dialog" aria-modal="true" aria-labelledby="au-title">
    <div class="au-brand"><img src="/reds-logo.png" alt="REDS"><span>MATRIX</span></div>
    ${inner}
  </div>`;

function msg(text, kind = 'err') {
  const el = $('#au-msg');
  if (!el) return;
  el.className = 'au-msg ' + kind;
  el.textContent = text;
  el.hidden = !text;
}

function busy(form, on) {
  form.querySelectorAll('button, input').forEach((x) => { x.disabled = on; });
}

const niceError = (e) => {
  const m = e?.message || String(e);
  if (/invalid login credentials/i.test(m)) return 'Wrong email or password.';
  if (/email not confirmed/i.test(m)) return 'This account isn’t confirmed yet. Ask your admin to confirm it in Supabase.';
  if (/rate limit/i.test(m)) return 'Too many emails sent. Try again in an hour, or ask your admin to reset your password.';
  return m;
};

export function showSignIn(note) {
  const root = $('#auth');
  root.hidden = false;
  root.innerHTML = shell(`
    <h1 id="au-title">Sign in</h1>
    <p class="au-sub">Use the email and password your admin gave you.</p>
    <form id="au-form" novalidate>
      <label for="au-email">Email</label>
      <input id="au-email" type="email" autocomplete="email" required>
      <label for="au-pass">Password</label>
      <input id="au-pass" type="password" autocomplete="current-password" required>
      <p id="au-msg" class="au-msg" hidden></p>
      <button class="au-pri" type="submit">Sign in</button>
      <button class="au-link" type="button" id="au-forgot">Forgot password?</button>
    </form>`);
  if (note) msg(note.text, note.kind);
  const form = $('#au-form');
  $('#au-email').focus();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('#au-email').value.trim();
    const password = $('#au-pass').value;
    if (!email || !password) return msg('Enter your email and password.');
    busy(form, true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    busy(form, false);
    if (error) msg(niceError(error));
    // on success, onAuthStateChange in main.js takes over
  });
  $('#au-forgot').addEventListener('click', () => showForgot($('#au-email').value.trim()));
}

function showForgot(prefill = '') {
  const root = $('#auth');
  root.innerHTML = shell(`
    <h1 id="au-title">Reset password</h1>
    <p class="au-sub">We’ll email you a link to set a new password.</p>
    <form id="au-form" novalidate>
      <label for="au-email">Email</label>
      <input id="au-email" type="email" autocomplete="email" required value="${esc(prefill)}">
      <p id="au-msg" class="au-msg" hidden></p>
      <button class="au-pri" type="submit">Send reset link</button>
      <button class="au-link" type="button" id="au-back">Back to sign in</button>
    </form>`);
  const form = $('#au-form');
  $('#au-email').focus();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('#au-email').value.trim();
    if (!email) return msg('Enter your email.');
    busy(form, true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/' });
    busy(form, false);
    if (error) return msg(niceError(error));
    msg('If that email has an account, a reset link is on its way. Check spam too.', 'ok');
  });
  $('#au-back').addEventListener('click', () => showSignIn());
}

export function showNewPassword(onDone) {
  const root = $('#auth');
  root.hidden = false;
  root.innerHTML = shell(`
    <h1 id="au-title">Set a new password</h1>
    <p class="au-sub">At least 8 characters.</p>
    <form id="au-form" novalidate>
      <label for="au-pass">New password</label>
      <input id="au-pass" type="password" autocomplete="new-password" minlength="8" required>
      <label for="au-pass2">Repeat it</label>
      <input id="au-pass2" type="password" autocomplete="new-password" minlength="8" required>
      <p id="au-msg" class="au-msg" hidden></p>
      <button class="au-pri" type="submit">Save password</button>
    </form>`);
  const form = $('#au-form');
  $('#au-pass').focus();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const a = $('#au-pass').value, b = $('#au-pass2').value;
    if (a.length < 8) return msg('Use at least 8 characters.');
    if (a !== b) return msg('The two passwords don’t match.');
    busy(form, true);
    const { error } = await supabase.auth.updateUser({ password: a });
    busy(form, false);
    if (error) return msg(niceError(error));
    onDone();
  });
}

export function showMessage(title, text) {
  const root = $('#auth');
  root.hidden = false;
  root.innerHTML = shell(`<h1 id="au-title">${esc(title)}</h1><p class="au-sub">${esc(text)}</p>`);
}

export function hideAuth() {
  const root = $('#auth');
  root.hidden = true;
  root.innerHTML = '';
}
