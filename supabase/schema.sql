-- MATRIX by REDS · database setup (stage 1)
-- Run this once in Supabase → SQL Editor → New query → Run.
-- Safe to run again: it only creates what is missing.

-- 1. Profiles: one row per user, filled in automatically when a user is created.
create table if not exists public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  email      text,
  full_name  text,
  role       text not null default 'member' check (role in ('admin', 'member')),
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Users created before this script ran also get a profile.
insert into public.profiles (id, email, full_name)
select id, email, split_part(email, '@', 1) from auth.users
on conflict (id) do nothing;

-- 2. Workspace: the whole MATRIX state as one JSON document.
--    `version` goes up by one on every save; the app refuses to save over a newer version.
create table if not exists public.workspace (
  id         text primary key,
  data       jsonb not null,
  version    integer not null default 1,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

-- 3. Row-level security: signed-in team members only. Nothing is readable without signing in.
alter table public.profiles  enable row level security;
alter table public.workspace enable row level security;

drop policy if exists "team reads profiles"     on public.profiles;
drop policy if exists "user edits own profile"  on public.profiles;
drop policy if exists "team reads workspace"    on public.workspace;
drop policy if exists "team creates workspace"  on public.workspace;
drop policy if exists "team saves workspace"    on public.workspace;

create policy "team reads profiles"    on public.profiles  for select to authenticated using (true);
create policy "user edits own profile" on public.profiles  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()) and role = (select p.role from public.profiles p where p.id = (select auth.uid())));

create policy "team reads workspace"   on public.workspace for select to authenticated using (true);
create policy "team creates workspace" on public.workspace for insert to authenticated with check (updated_by = (select auth.uid()));
create policy "team saves workspace"   on public.workspace for update to authenticated using (true) with check (updated_by = (select auth.uid()));
-- No delete policy: the workspace can't be deleted from the app.

-- 4. Live updates, so people see when a teammate saves.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'workspace'
  ) then
    alter publication supabase_realtime add table public.workspace;
  end if;
end $$;

-- 5. Make yourself admin (replace the email, then run this line on its own):
-- update public.profiles set role = 'admin' where email = 'you@rubenius.in';
