// MATRIX · Admin create user (Supabase Edge Function)
//
// Creates a new MATRIX user with email + password (auto-confirmed).
// Only callable by users with role='admin' in public.profiles.
// Uses service_role key (server-only, never exposed to browser).
//
// Secrets (Supabase → Edge Functions → Secrets):
//   SERVICE_ROLE_KEY   required (service_role / sb_secret_... key)

import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Use POST.' }, 405);

  try {
    // 1. Verify caller is a signed-in MATRIX user.
    const auth = req.headers.get('Authorization') ?? '';
    const token = auth.replace(/^Bearer\s+/i, '');
    const sbAnon = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY') ?? '', {
      global: { headers: { Authorization: auth } },
    });
    const { data: { user } } = await sbAnon.auth.getUser(token);
    if (!user) return json({ error: 'Sign in to MATRIX first.' }, 401);

    // 2. Check caller is admin.
    const { data: profile } = await sbAnon.from('profiles').select('role').eq('id', user.id).maybeSingle();
    if (!profile || profile.role !== 'admin') return json({ error: 'Only admins can create users.' }, 403);

    // 3. Read request.
    const { email, password, full_name, role = 'member' } = await req.json();
    if (!email || !password) return json({ error: 'Email and password are required.' }, 400);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: 'Invalid email.' }, 400);
    if (password.length < 8) return json({ error: 'Password must be at least 8 characters.' }, 400);
    if (!['admin', 'member'].includes(role)) return json({ error: 'Role must be admin or member.' }, 400);

    // 4. Create user with service role (bypasses RLS, auto-confirms).
    const serviceKey = Deno.env.get('SERVICE_ROLE_KEY');
    if (!serviceKey) return json({ error: 'SERVICE_ROLE_KEY not set in function secrets.' }, 500);
    const sbAdmin = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: created, error: createErr } = await sbAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: full_name || email.split('@')[0] },
    });
    if (createErr) return json({ error: createErr.message }, 400);

    // 5. Ensure profile has the requested role (trigger creates default 'member').
    const { error: updErr } = await sbAdmin
      .from('profiles')
      .update({ role, full_name: full_name || email.split('@')[0] })
      .eq('id', created.user.id);
    if (updErr) return json({ error: updErr.message }, 500);

    return json({ ok: true, user: { id: created.user.id, email, role } });
  } catch (e) {
    return json({ error: (e as Error)?.message || String(e) }, 500);
  }
});