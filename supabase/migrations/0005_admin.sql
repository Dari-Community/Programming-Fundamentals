-- Barfi admin page: sign-in stats and the list of admins (v0.10.0).
-- Run once in the Supabase SQL editor (or with `supabase db push`), after 0004_social.sql.
-- Safe to run again: every statement is idempotent. It changes no existing table, policy or auth setting.
--
-- Security:
--   * public.admins has row level security on and no policies, and every grant is revoked from anon and
--     authenticated: the app can never read or write it directly.
--   * The app reaches it only through the SECURITY DEFINER functions below. Each one checks that the caller's
--     signed-in email (auth.jwt() ->> 'email') is in public.admins and raises otherwise (is_admin() just answers).
--   * search_path is pinned on every function; EXECUTE is revoked from public/anon and granted to authenticated only.
--   * admin_remove never removes the last admin.

-- ---------- table ----------
create table if not exists public.admins (
  email      text primary key check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  added_by   text,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
revoke all on table public.admins from anon, authenticated, public;

-- The first admin.
insert into public.admins (email, added_by) values ('minanakwali@gmail.com', 'setup') on conflict (email) do nothing;

-- ---------- functions ----------
create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (select 1 from public.admins a where a.email = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;

create or replace function public.admin_stats()
returns jsonb
language plpgsql stable security definer
set search_path = public, auth, pg_temp
as $$
declare
  result jsonb;
begin
  if not public.is_admin() then
    raise exception 'not an admin' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'total',      (select count(*) from auth.users),
    'new_24h',    (select count(*) from auth.users u where u.created_at > now() - interval '24 hours'),
    'new_7d',     (select count(*) from auth.users u where u.created_at > now() - interval '7 days'),
    'active_24h', (select count(*) from auth.users u where u.last_sign_in_at > now() - interval '24 hours'),
    'active_7d',  (select count(*) from auth.users u where u.last_sign_in_at > now() - interval '7 days'),
    'recent',     coalesce((select jsonb_agg(jsonb_build_object('email', r.email, 'created_at', r.created_at) order by r.created_at desc)
                            from (select u.email, u.created_at from auth.users u order by u.created_at desc limit 10) r), '[]'::jsonb),
    'at',         now()
  ) into result;
  return result;
end;
$$;

create or replace function public.admin_list()
returns table (email text, added_by text, created_at timestamptz)
language plpgsql stable security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_admin() then
    raise exception 'not an admin' using errcode = '42501';
  end if;
  return query select a.email, a.added_by, a.created_at from public.admins a order by a.created_at, a.email;
end;
$$;

create or replace function public.admin_add(email text)
returns void
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare
  target text := lower(trim(coalesce(admin_add.email, '')));
begin
  if not public.is_admin() then
    raise exception 'not an admin' using errcode = '42501';
  end if;
  if target !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(target) > 254 then
    raise exception 'invalid email' using errcode = '22023';
  end if;
  insert into public.admins (email, added_by) values (target, lower(auth.jwt() ->> 'email')) on conflict on constraint admins_pkey do nothing;
end;
$$;

create or replace function public.admin_remove(email text)
returns void
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare
  target text := lower(trim(coalesce(admin_remove.email, '')));
begin
  if not public.is_admin() then
    raise exception 'not an admin' using errcode = '42501';
  end if;
  -- One remove at a time, so two admins removing each other can never leave none.
  lock table public.admins in share row exclusive mode;
  if not exists (select 1 from public.admins a where a.email = target) then
    return;
  end if;
  if (select count(*) from public.admins) <= 1 then
    raise exception 'cannot remove the last admin' using errcode = 'P0001';
  end if;
  delete from public.admins a where a.email = target;
end;
$$;

revoke all on function public.is_admin()            from public, anon;
revoke all on function public.admin_stats()         from public, anon;
revoke all on function public.admin_list()          from public, anon;
revoke all on function public.admin_add(text)       from public, anon;
revoke all on function public.admin_remove(text)    from public, anon;
grant execute on function public.is_admin()         to authenticated;
grant execute on function public.admin_stats()      to authenticated;
grant execute on function public.admin_list()       to authenticated;
grant execute on function public.admin_add(text)    to authenticated;
grant execute on function public.admin_remove(text) to authenticated;
