import './styles/auth.css';
import { supabase, configured } from './supabase.js';
import { showSignIn, showNewPassword, showMessage, hideAuth } from './auth.js';
import { createSync } from './sync.js';
import { startApp } from './app.js';
import { initAiMapper, openAiMapper } from './ai-mapper.js';
import { openAdminPanel } from './admin.js';
import './styles/ai.css';

const $ = (s) => document.querySelector(s);
let started = false;
let sync = null;
let recovering = false;

const STATUS = {
  pending: ['Unsaved', ''],
  saving: ['Saving…', ''],
  saved: ['Saved', 'ok'],
  error: ['Not saved · retrying', 'bad'],
  conflict: ['Not saved', 'bad'],
};

function setStatus(kind, detail) {
  const el = $('#save-state');
  const [text, cls] = STATUS[kind] || ['', ''];
  el.textContent = text;
  el.className = 'sv ' + cls;
  el.title = detail || '';
}

function banner(html) {
  const b = $('#sync-banner');
  b.innerHTML = html;
  b.hidden = false;
  b.querySelector('[data-reload]')?.addEventListener('click', () => location.reload());
}

async function boot(user) {
  if (started) return;
  started = true;
  hideAuth();
  $('#who-email').textContent = user.email;

  // Check admin role
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle();
  const isAdmin = profile?.role === 'admin';
  const adminBtn = $('#admin-panel');
  if (isAdmin) { adminBtn.hidden = false; adminBtn.addEventListener('click', openAdminPanel); }

  $('#who').hidden = false;

  sync = createSync({
    user,
    onStatus: setStatus,
    onConflict: () => banner('Someone else saved MATRIX while you were editing, so your last change wasn’t saved. <button data-reload>Reload to get the latest</button>'),
    onRemoteChange: (name) => banner(`${name.replace(/[<>&]/g, '')} just saved changes. Reload before you edit, or your next change won’t be saved. <button data-reload>Reload now</button>`),
  });

  let state = null;
  try {
    state = await sync.load();
  } catch (e) {
    console.error(e);
    started = false;
    $('#who').hidden = true;
    showMessage('Couldn’t load MATRIX', `The database didn’t answer: ${e.message || e}. Check that schema.sql has been run in Supabase, then refresh.`);
    return;
  }
  setStatus('saved');
  startApp({ state, persist: sync.persist, onReady: initAiMapper, onAi: openAiMapper });
  sync.subscribe();
}

addEventListener('beforeunload', (e) => {
  if (sync?.hasUnsaved()) { sync.flush(); e.preventDefault(); e.returnValue = ''; }
});

$('#sign-out').addEventListener('click', async () => {
  if (sync?.hasUnsaved()) await sync.flush();
  await supabase.auth.signOut();
  location.reload();
});

if (!configured) {
  showMessage('Setup needed', 'VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are missing. Add them in Vercel → Project → Settings → Environment Variables (or .env.local for local work), then redeploy.');
} else {
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY') {
      recovering = true;
      showNewPassword(() => {
        recovering = false;
        history.replaceState(null, '', location.pathname);
        if (session?.user) boot(session.user);
      });
      return;
    }
    if (recovering) return;
    if (event === 'SIGNED_OUT') { if (started) location.reload(); else showSignIn(); return; }
    if (session?.user) setTimeout(() => boot(session.user), 0); // avoid calling Supabase inside the auth callback
    else if (event === 'INITIAL_SESSION') showSignIn();
  });
}
