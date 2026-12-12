/* MATRIX · Admin panel
   Create users via the admin-create-user edge function (service_role, server-only). */
import { supabase } from './supabase.js';

const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function toast(m) { const t = $('#toast'); if (t) { t.textContent = m; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2200); } }

function modal(html, onClose) {
  const root = $('#modal');
  root.innerHTML = `<div class="mbox">${html}</div>`;
  root.hidden = false;
  const close = () => { root.hidden = true; root.innerHTML = ''; onClose?.(); };
  root.querySelector('[data-mx="cancel"]')?.addEventListener('click', close);
  root.addEventListener('click', e => { if (e.target === root) close(); });
  addEventListener('keydown', function esc(e) { if (e.key === 'Escape' && !root.hidden) { close(); removeEventListener('keydown', esc); } });
}

let adminPanelOpen = false;

export function openAdminPanel() {
  if (adminPanelOpen) return;
  adminPanelOpen = true;
  const m = modal(`<h2>Admin · Create user</h2>
    <p class="sub">Email and password are sent to the admin-create-user edge function (uses service_role). The user is auto-confirmed.</p>
    <label for="adm-email">Email</label><input id="adm-email" type="email" placeholder="team@rubenius.in" autocomplete="email">
    <label for="adm-pw">Password</label><input id="adm-pw" type="password" placeholder="min 8 characters" autocomplete="new-password">
    <label for="adm-name">Full name (optional)</label><input id="adm-name" placeholder="Team Member">
    <label for="adm-role">Role</label><select id="adm-role"><option value="member">Member</option><option value="admin">Admin</option></select>
    <p id="adm-err" style="color:#ff8a8a;margin:10px 0 0" hidden></p>
    <div class="mrow"><button data-mx="cancel">Cancel</button><button class="pri" data-mx="create">Create user</button></div>`, m => {
    const t = e.target.closest('[data-mx]');
    if (!t) return;
    if (t.dataset.mx === 'cancel') { m.hidden = true; adminPanelOpen = false; return; }
    if (t.dataset.mx === 'create') {
      const email = $('#adm-email').value.trim().toLowerCase();
      const pw = $('#adm-pw').value;
      const name = $('#adm-name').value.trim();
      const role = $('#adm-role').value;
      const errEl = $('#adm-err');
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return errEl.textContent = 'Invalid email.', errEl.hidden = false;
      if (pw.length < 8) return errEl.textContent = 'Password must be at least 8 characters.', errEl.hidden = false;
      t.disabled = true; t.textContent = 'Creating…';
      createAdminUser(email, pw, name || email.split('@')[0], role)
        .then(({ ok, user, error }) => {
          if (error) { errEl.textContent = error; errEl.hidden = false; t.disabled = false; t.textContent = 'Create user'; return; }
          toast(`Created ${user.email} as ${user.role}`);
          m.hidden = true;
          adminPanelOpen = false;
        })
        .catch(e => { errEl.textContent = e.message; errEl.hidden = false; t.disabled = false; t.textContent = 'Create user'; });
    }
  });
  $('#adm-email').focus();
}

export async function createAdminUser(email, password, full_name, role) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return { ok: false, error: 'No session.' };
  const r = await fetch(`${supabase.supabaseUrl}/functions/v1/admin-create-user`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
    body: JSON.stringify({ email, password, full_name, role }),
  });
  const out = await r.json();
  if (!r.ok) return { ok: false, error: out.error || 'Failed.' };
  return { ok: true, user: out.user };
}