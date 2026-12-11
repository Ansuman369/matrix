import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const configured = Boolean(url && key);

export const supabase = configured
  ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  : null;

/* The whole MATRIX state lives in one row for now (stage 1).
   Saves are guarded by a version number so two people can't silently overwrite each other. */
export const WORKSPACE_ID = 'main';
