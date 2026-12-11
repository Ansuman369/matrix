import { supabase, WORKSPACE_ID } from './supabase.js';

/* Loads and saves the MATRIX state to the `workspace` table.

   Stage 1 keeps the app's single state object. To stop two people overwriting
   each other, every save says which version it started from. If someone else
   saved in between, the save is refused and the user is asked to reload. */

const DEBOUNCE_MS = 800;

export function createSync({ user, onStatus, onConflict, onRemoteChange }) {
  let version = 0;
  let lastSaved = '';
  let pending = null;
  let timer = null;
  let saving = false;
  let frozen = false;
  let channel = null;

  async function load() {
    const { data, error } = await supabase
      .from('workspace')
      .select('data, version')
      .eq('id', WORKSPACE_ID)
      .maybeSingle();
    if (error) throw error;
    if (!data) { version = 0; return null; }
    version = data.version;
    lastSaved = JSON.stringify(data.data);
    return data.data;
  }

  async function flush() {
    clearTimeout(timer);
    timer = null;
    if (frozen || saving || pending === null) return;
    const body = pending;
    pending = null;
    if (body === lastSaved) { onStatus('saved'); return; }
    saving = true;
    onStatus('saving');
    try {
      const data = JSON.parse(body);
      let ok;
      if (version === 0) {
        const { error } = await supabase
          .from('workspace')
          .insert({ id: WORKSPACE_ID, data, version: 1, updated_by: user.id });
        if (error && error.code === '23505') ok = false; // someone created it first
        else if (error) throw error;
        else { ok = true; version = 1; }
      } else {
        const { data: rows, error } = await supabase
          .from('workspace')
          .update({ data, version: version + 1, updated_by: user.id, updated_at: new Date().toISOString() })
          .eq('id', WORKSPACE_ID)
          .eq('version', version)
          .select('version');
        if (error) throw error;
        ok = rows.length === 1;
        if (ok) version = rows[0].version;
      }
      if (ok) {
        lastSaved = body;
        onStatus(pending === null ? 'saved' : 'saving');
      } else {
        frozen = true;
        onStatus('conflict');
        onConflict();
      }
    } catch (e) {
      console.error('Save failed', e);
      pending = pending ?? body; // retry this change with the next save
      onStatus('error', e.message || String(e));
    } finally {
      saving = false;
      if (pending !== null && !frozen) timer = setTimeout(flush, DEBOUNCE_MS);
    }
  }

  function persist(S) {
    if (frozen) return;
    pending = JSON.stringify(S);
    if (pending === lastSaved) { pending = null; return; }
    onStatus('pending');
    clearTimeout(timer);
    timer = setTimeout(flush, DEBOUNCE_MS);
  }

  function subscribe() {
    channel = supabase
      .channel('workspace-' + WORKSPACE_ID)
      .on('postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'workspace', filter: `id=eq.${WORKSPACE_ID}` },
        async (payload) => {
          const row = payload.new;
          if (!row || row.version <= version || row.updated_by === user.id) return;
          frozen = true; // our next save would be based on old data
          let name = 'A teammate';
          const { data } = await supabase.from('profiles').select('full_name, email').eq('id', row.updated_by).maybeSingle();
          if (data) name = data.full_name || data.email || name;
          onRemoteChange(name);
        })
      .subscribe();
  }

  const hasUnsaved = () => pending !== null || saving;

  function stop() { if (channel) supabase.removeChannel(channel); clearTimeout(timer); }

  return { load, persist, flush, subscribe, hasUnsaved, stop };
}
