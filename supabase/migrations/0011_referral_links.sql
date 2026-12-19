-- Barfi referral download links: deferred invites (the code reaches a friend who installs the app from the link) and the
-- "your friend finished their first lesson" prize toast for the inviter.
-- Run once in the Supabase SQL editor (or with `supabase db push`), after 0008_study_buddies.sql. Safe to run again.
-- Additive only: one new table, one new column on public.referrals, new functions. Nothing existing is changed.
--
-- How a deferred invite works:
--   1. A friend opens https://barfiaf.vercel.app/i/CODE on an Android phone (public/i/index.html). The page makes a
--      random 32-hex token and calls public.referral_link_open(code, token, hint): a short-lived "pending claim" keyed
--      by the token, with a hash of the caller's IP address (never the address itself) and a small device hint (phone
--      model, Android version, screen size, language, time zone). Tapping Download also copies a line with the invite
--      link and token to the clipboard.
--   2. The app's first launch (src/lib/deferredInvite.ts) reads the clipboard; failing that it asks
--      public.referral_link_candidates() for unexpired, unused claims made from the same IP address and picks the one
--      whose device hint matches (no pick when two different codes match equally). It then marks the claim used with
--      public.referral_link_consume(token) and keeps the code as a pending invite, which is accepted after sign-in
--      exactly like a typed code (public.buddy_accept: no self-invite, new accounts only, one referral per account).
--   3. The prize itself is unchanged: public.referral_claim() (0008) grants 200 gems to both, once per invitee, only after
--      the invitee finished a lesson. public.referral_rewards_take() tells the inviter, once, that it landed.
--
-- Security:
--   * public.referral_link_claims has row level security on, no policies and no grants: only the functions below touch
--     it. Claims expire after 72 hours; rows are deleted 7 days after they were made.
--   * The IP address is read from the request headers PostgREST passes in, and stored only as a salted SHA-256 hash.
--   * At most 30 claims per IP hash per hour (an open invite page cannot flood the table).
--   * A claim carries only an invite code, which is not secret (it is printed on the invite page). Using one still goes
--     through every referral rule in 0008.

-- ---------- pending claims made by the invite page ----------
create table if not exists public.referral_link_claims (
  token       text primary key check (token ~ '^[0-9a-f]{32}$'),
  code        text not null check (code ~ '^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$'),
  ip_hash     text not null check (char_length(ip_hash) = 64),
  hint        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default (now() + interval '72 hours'),
  consumed_at timestamptz,
  consumed_by uuid references auth.users (id) on delete set null
);
create index if not exists referral_link_claims_ip_idx on public.referral_link_claims (ip_hash, created_at desc);
create index if not exists referral_link_claims_created_idx on public.referral_link_claims (created_at);
alter table public.referral_link_claims enable row level security;
revoke all on table public.referral_link_claims from anon, authenticated, public;

-- ---------- the inviter has seen the prize toast ----------
-- Added once; prizes granted before this migration count as seen (no burst of old toasts).
do $$ begin
  if not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'referrals' and column_name = 'inviter_seen_at') then
    alter table public.referrals add column inviter_seen_at timestamptz;
    update public.referrals r set inviter_seen_at = coalesce(r.rewarded_at, now()) where r.status = 'rewarded';
  end if;
end $$;

-- ---------- helpers ----------
-- The caller's IP address, hashed. Supabase's gateway passes the client address in cf-connecting-ip / x-forwarded-for
-- (first entry) / x-real-ip. Null when none is there.
create or replace function public.referral_ip_hash()
returns text
language plpgsql stable security definer
set search_path = public, pg_temp
as $$
declare
  h json;
  ip text;
begin
  begin
    h := nullif(current_setting('request.headers', true), '')::json;
  exception when others then h := null;
  end;
  if h is null then return null; end if;
  ip := coalesce(nullif(btrim(h ->> 'cf-connecting-ip'), ''),
                 nullif(btrim(split_part(coalesce(h ->> 'x-forwarded-for', ''), ',', 1)), ''),
                 nullif(btrim(h ->> 'x-real-ip'), ''));
  if ip is null or char_length(ip) > 64 then return null; end if;
  return encode(extensions.digest('barfi-ip:' || lower(ip), 'sha256'), 'hex');
end;
$$;

-- Only the known hint keys, as short strings.
create or replace function public.referral_clean_hint(p_hint jsonb)
returns jsonb
language sql immutable
set search_path = public, pg_temp
as $$
  select coalesce(jsonb_object_agg(k, left(v, 64)), '{}'::jsonb)
    from (select key as k, value as v
            from jsonb_each_text(case when jsonb_typeof(p_hint) = 'object' then p_hint else '{}'::jsonb end)) e
   where k in ('model', 'os', 'screen', 'lang', 'tz') and v is not null and v <> '';
$$;

-- ---------- the invite page records a pending claim ----------
-- Returns true when recorded (or already recorded with this token), false when the code is unknown, the IP is
-- unknown, or the IP made too many claims this hour.
create or replace function public.referral_link_open(p_code text, p_token text, p_hint jsonb default '{}'::jsonb)
returns boolean
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare
  c text := upper(btrim(coalesce(p_code, '')));
  ip text := public.referral_ip_hash();
begin
  if ip is null or p_token is null or p_token !~ '^[0-9a-f]{32}$' then return false; end if;
  if not exists (select 1 from public.invite_codes i where i.code = c) then return false; end if;
  if (select count(*) from public.referral_link_claims x where x.ip_hash = ip and x.created_at > now() - interval '1 hour') >= 30 then
    return false;
  end if;
  insert into public.referral_link_claims (token, code, ip_hash, hint)
  values (p_token, c, ip, public.referral_clean_hint(p_hint))
  on conflict (token) do nothing;
  -- Housekeeping: old claims go.
  delete from public.referral_link_claims x
   where x.ctid in (select y.ctid from public.referral_link_claims y where y.created_at < now() - interval '7 days' limit 200);
  return true;
end;
$$;

-- ---------- the app's first launch: claims made from the same IP address, newest first ----------
create or replace function public.referral_link_candidates()
returns table (token text, code text, hint jsonb, created_at timestamptz)
language sql stable security definer
set search_path = public, pg_temp
as $$
  select x.token, x.code, x.hint, x.created_at
    from public.referral_link_claims x
   where x.ip_hash = public.referral_ip_hash()
     and x.consumed_at is null and x.expires_at > now()
   order by x.created_at desc
   limit 10;
$$;

-- ---------- the app took a claim: mark it used. Returns its code, or null (unknown, used or expired). ----------
create or replace function public.referral_link_consume(p_token text)
returns text
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare
  c text;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{32}$' then return null; end if;
  update public.referral_link_claims x set consumed_at = now(), consumed_by = auth.uid()
   where x.token = p_token and x.consumed_at is null and x.expires_at > now()
  returning x.code into c;
  return c;
end;
$$;

-- ---------- the inviter's prize toasts: referrals rewarded since last asked (each returned once) ----------
create or replace function public.referral_rewards_take()
returns table (invitee_id uuid, display_name text, rewarded_at timestamptz)
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  return query
  with taken as (
    update public.referrals r set inviter_seen_at = now()
     where r.inviter_id = me and r.status = 'rewarded' and r.inviter_seen_at is null
    returning r.invitee_id, r.rewarded_at
  )
  select t.invitee_id, coalesce(p.display_name, ''), t.rewarded_at
    from taken t left join public.profiles p on p.id = t.invitee_id
   order by t.rewarded_at
   limit 20;
end;
$$;

revoke all on function public.referral_ip_hash()                      from public, anon, authenticated;
revoke all on function public.referral_clean_hint(jsonb)               from public, anon, authenticated;
revoke all on function public.referral_link_open(text, text, jsonb)    from public;
revoke all on function public.referral_link_candidates()               from public;
revoke all on function public.referral_link_consume(text)              from public;
revoke all on function public.referral_rewards_take()                  from public, anon;
grant execute on function public.referral_link_open(text, text, jsonb) to anon, authenticated;
grant execute on function public.referral_link_candidates()            to anon, authenticated;
grant execute on function public.referral_link_consume(text)           to anon, authenticated;
grant execute on function public.referral_rewards_take()               to authenticated;
