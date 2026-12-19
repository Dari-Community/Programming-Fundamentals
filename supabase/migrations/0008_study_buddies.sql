-- Barfi study buddies (v0.12.0): invite codes and links, accepting an invite, nudges (تشویق) and the referral prize.
-- Run once in the Supabase SQL editor (or with `supabase db push`), after 0006_friend_streaks.sql. Safe to run again.
-- Additive only: new tables, functions and policies. The one existing-schema touch is `entitlements`: it is created
-- here exactly as 0003_payments.sql defines it when that migration has not run yet, and gets one new column
-- (`bonus_gems`, gems the server granted as prizes). No existing row, policy or grant is changed.
--
-- A "study buddy" is a friend in the existing sense: two learners who follow each other (public.follows). Accepting an
-- invite creates both follows, so buddies show up everywhere friends already do (friend streaks, the feed, profiles).
--
-- Security:
--   * Every new table has row level security on. Learners can SELECT only their own rows (their code, nudges sent to
--     or by them, referrals they are part of). No table grants INSERT/UPDATE/DELETE to learners: every change goes
--     through the SECURITY DEFINER functions below, which pin search_path and check auth.uid().
--   * Gems are granted only by public.referral_claim(), once per invitee (row lock + status check), never by the app.
--   * Nudges: at most one per sender, buddy and UTC day (unique index) and 30 per sender per day.
--   * Referral abuse: no self-invite; the invitee must be a new account (created at most 7 days before accepting and
--     after the inviter), signed in with a confirmed email, and must have finished a lesson; a device seen on the
--     inviter's account, or on an account that already won a referral prize, wins nothing; at most 50 prizes per
--     inviter, 5 per day.

-- ---------- invite codes: one short code per learner ----------
create table if not exists public.invite_codes (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  code       text not null unique check (code ~ '^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$'),
  created_at timestamptz not null default now()
);
alter table public.invite_codes enable row level security;
revoke all on table public.invite_codes from anon, authenticated, public;
grant select on table public.invite_codes to authenticated;
do $$ begin
  create policy "invite_codes_select_own" on public.invite_codes
    for select to authenticated using ((select auth.uid()) = user_id);
exception when duplicate_object then null; end $$;

-- ---------- devices seen per account (hashed), only for referral abuse checks ----------
create table if not exists public.device_marks (
  user_id     uuid not null references auth.users (id) on delete cascade,
  device_hash text not null check (char_length(device_hash) = 64),
  first_seen  timestamptz not null default now(),
  primary key (user_id, device_hash)
);
create index if not exists device_marks_hash_idx on public.device_marks (device_hash);
alter table public.device_marks enable row level security;
revoke all on table public.device_marks from anon, authenticated, public;

-- ---------- referrals: who invited whom (one row per invitee, ever) ----------
create table if not exists public.referrals (
  invitee_id   uuid primary key references auth.users (id) on delete cascade,
  inviter_id   uuid not null references auth.users (id) on delete cascade,
  status       text not null default 'pending' check (status in ('pending', 'rewarded', 'blocked')),
  block_reason text,
  created_at   timestamptz not null default now(),
  rewarded_at  timestamptz,
  constraint referrals_not_self check (invitee_id <> inviter_id)
);
create index if not exists referrals_inviter_idx on public.referrals (inviter_id, status);
alter table public.referrals enable row level security;
revoke all on table public.referrals from anon, authenticated, public;
grant select on table public.referrals to authenticated;
do $$ begin
  create policy "referrals_select_members" on public.referrals
    for select to authenticated using ((select auth.uid()) in (invitee_id, inviter_id));
exception when duplicate_object then null; end $$;

-- ---------- nudges (تشویق): one per sender, buddy and UTC day ----------
create table if not exists public.nudges (
  id         bigint generated always as identity primary key,
  from_id    uuid not null references auth.users (id) on delete cascade,
  to_id      uuid not null references auth.users (id) on delete cascade,
  day        date not null default ((now() at time zone 'utc')::date),
  created_at timestamptz not null default now(),
  seen_at    timestamptz,
  constraint nudges_not_self check (from_id <> to_id)
);
create unique index if not exists nudges_once_a_day on public.nudges (from_id, to_id, day);
create index if not exists nudges_to_idx on public.nudges (to_id, created_at desc);
alter table public.nudges enable row level security;
revoke all on table public.nudges from anon, authenticated, public;
grant select on table public.nudges to authenticated;
do $$ begin
  create policy "nudges_select_members" on public.nudges
    for select to authenticated using ((select auth.uid()) in (from_id, to_id));
exception when duplicate_object then null; end $$;

-- ---------- entitlements (as in 0003_payments.sql) + prize gems ----------
-- Created (with its policy and grants) only when 0003_payments.sql has not run; an existing table is left as it is.
do $$ begin
  if to_regclass('public.entitlements') is null then
    create table public.entitlements (
      user_id      uuid primary key references auth.users (id) on delete cascade,
      paid_gems    int not null default 0 check (paid_gems >= 0),
      plus_until   timestamptz,
      updated_at   timestamptz not null default now()
    );
    alter table public.entitlements enable row level security;
    create policy "entitlements_select_own" on public.entitlements
      for select to authenticated using ((select auth.uid()) = user_id);
    revoke all on public.entitlements from anon, authenticated;
    grant select on public.entitlements to authenticated;
    grant all on public.entitlements to service_role;
  end if;
end $$;
-- Gems the server granted as prizes (a growing total; the app adds it to the learner's gems).
alter table public.entitlements add column if not exists bonus_gems int not null default 0;
do $$ begin
  alter table public.entitlements add constraint entitlements_bonus_gems_range check (bonus_gems between 0 and 1000000);
exception when duplicate_object then null; end $$;

-- ---------- helpers ----------
create or replace function public.buddy_note_device(p_user uuid, p_device text)
returns void
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
begin
  if p_device is null or char_length(p_device) not between 16 and 128 then return; end if;
  if (select count(*) from public.device_marks d where d.user_id = p_user) >= 20 then return; end if;
  insert into public.device_marks (user_id, device_hash)
  values (p_user, encode(extensions.digest('barfi-device:' || p_device, 'sha256'), 'hex'))
  on conflict do nothing;
end;
$$;

create or replace function public.buddy_are_friends(p_a uuid, p_b uuid)
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (select 1 from public.follows f where f.follower_id = p_a and f.followee_id = p_b)
     and exists (select 1 from public.follows f where f.follower_id = p_b and f.followee_id = p_a);
$$;

-- ---------- the learner's own invite code (created on first call) ----------
create or replace function public.buddy_my_code(p_device text default null)
returns text
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare
  me uuid := auth.uid();
  c text;
  alphabet constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  b bytea;
  tries int := 0;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  perform public.buddy_note_device(me, p_device);
  select i.code into c from public.invite_codes i where i.user_id = me;
  if c is not null then return c; end if;
  loop
    tries := tries + 1;
    b := extensions.gen_random_bytes(6);
    c := '';
    for k in 0..5 loop c := c || substr(alphabet, 1 + (get_byte(b, k) % 31), 1); end loop;
    begin
      insert into public.invite_codes (user_id, code) values (me, c);
      return c;
    exception when unique_violation then
      select i.code into c from public.invite_codes i where i.user_id = me;
      if c is not null then return c; end if;
      if tries > 8 then raise; end if;
    end;
  end loop;
end;
$$;

-- ---------- who an invite code belongs to (the accept screen) ----------
create or replace function public.buddy_preview(p_code text)
returns table (id uuid, display_name text, username text, avatar jsonb, level int, is_me boolean, already_friends boolean)
language sql stable security definer
set search_path = public, pg_temp
as $$
  select i.user_id, coalesce(p.display_name, ''), p.username, p.avatar, coalesce(p.level, 1),
         i.user_id = auth.uid(), public.buddy_are_friends(i.user_id, auth.uid())
    from public.invite_codes i left join public.profiles p on p.id = i.user_id
   where auth.uid() is not null and i.code = upper(btrim(coalesce(p_code, '')))
   limit 1;
$$;

-- ---------- accept an invite: both follow each other; a new account becomes a referral ----------
-- Returns the inviter's id. Errors carry a hint: 'invalid' (no such code), 'self'.
create or replace function public.buddy_accept(p_code text, p_device text default null)
returns uuid
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare
  me uuid := auth.uid();
  inviter uuid;
  me_created timestamptz;
  inviter_created timestamptz;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select i.user_id into inviter from public.invite_codes i where i.code = upper(btrim(coalesce(p_code, '')));
  if inviter is null then raise exception 'no such code' using errcode = 'P0001', hint = 'invalid'; end if;
  if inviter = me then raise exception 'own code' using errcode = 'P0001', hint = 'self'; end if;
  perform public.buddy_note_device(me, p_device);
  insert into public.follows (follower_id, followee_id) values (me, inviter) on conflict do nothing;
  insert into public.follows (follower_id, followee_id) values (inviter, me) on conflict do nothing;
  -- A referral: only for a new account, once per invitee ever, and never back to someone the invitee invited.
  select u.created_at into me_created from auth.users u where u.id = me;
  select u.created_at into inviter_created from auth.users u where u.id = inviter;
  if me_created > now() - interval '7 days' and me_created > inviter_created
     and not exists (select 1 from public.referrals r where r.invitee_id = inviter and r.inviter_id = me) then
    insert into public.referrals (invitee_id, inviter_id) values (me, inviter) on conflict (invitee_id) do nothing;
  end if;
  return inviter;
end;
$$;

-- ---------- the referral prize: 200 gems each, once per invitee, server-side only ----------
-- Called by the invitee's app after a lesson. Returns 'rewarded', 'pending' (not qualified yet), 'none' (no
-- referral), 'done' (already rewarded) or 'blocked'.
create or replace function public.referral_claim(p_device text default null)
returns text
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare
  me uuid := auth.uid();
  r public.referrals;
  reason text;
  prize constant int := 200;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  perform public.buddy_note_device(me, p_device);
  select * into r from public.referrals x where x.invitee_id = me for update;
  if not found then return 'none'; end if;
  if r.status = 'rewarded' then return 'done'; end if;
  if r.status = 'blocked' then return 'blocked'; end if;
  -- Qualifying point: a confirmed email and at least one finished lesson (reported by friend_streak_checkin).
  if not exists (select 1 from auth.users u where u.id = me and u.email_confirmed_at is not null) then return 'pending'; end if;
  if not exists (select 1 from public.lesson_days d where d.user_id = me) then return 'pending'; end if;
  -- Abuse checks.
  perform pg_advisory_xact_lock(hashtextextended('referral:' || r.inviter_id::text, 0));
  if exists (select 1 from public.device_marks a join public.device_marks b on b.device_hash = a.device_hash
              where a.user_id = me and b.user_id = r.inviter_id) then
    reason := 'inviter_device';
  elsif exists (select 1 from public.device_marks a
                  join public.device_marks b on b.device_hash = a.device_hash and b.user_id <> me
                  join public.referrals x on x.invitee_id = b.user_id and x.status = 'rewarded'
                 where a.user_id = me) then
    reason := 'device_used';
  elsif (select count(*) from public.referrals x where x.inviter_id = r.inviter_id and x.status = 'rewarded') >= 50 then
    reason := 'inviter_cap';
  elsif (select count(*) from public.referrals x where x.inviter_id = r.inviter_id and x.status = 'rewarded'
            and x.rewarded_at > now() - interval '1 day') >= 5 then
    return 'pending'; -- the inviter's daily cap: tried again later
  end if;
  if reason is not null then
    update public.referrals x set status = 'blocked', block_reason = reason where x.invitee_id = me;
    return 'blocked';
  end if;
  insert into public.entitlements (user_id) values (me), (r.inviter_id) on conflict (user_id) do nothing;
  update public.entitlements e set bonus_gems = e.bonus_gems + prize, updated_at = now() where e.user_id in (me, r.inviter_id);
  update public.referrals x set status = 'rewarded', rewarded_at = now() where x.invitee_id = me;
  return 'rewarded';
end;
$$;

-- ---------- study buddies list (friends = follow each other) with today's practice and nudges ----------
create or replace function public.buddy_list(p_today date)
returns table (id uuid, display_name text, username text, avatar jsonb, level int, streak int,
               practiced_today boolean, nudged_today boolean)
language plpgsql stable security definer
set search_path = public, pg_temp
as $$
declare
  me uuid := auth.uid();
  utc_today date := (now() at time zone 'utc')::date;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  return query
  select a.followee_id, coalesce(p.display_name, ''), p.username, p.avatar, coalesce(p.level, 1), coalesce(p.streak, 0),
         exists (select 1 from public.lesson_days d where d.user_id = a.followee_id and d.day >= coalesce(p_today, utc_today)),
         exists (select 1 from public.nudges n where n.from_id = me and n.to_id = a.followee_id and n.day = utc_today)
    from public.follows a
    join public.follows b on b.follower_id = a.followee_id and b.followee_id = me
    left join public.profiles p on p.id = a.followee_id
   where a.follower_id = me
   order by p.display_name nulls last
   limit 200;
end;
$$;

-- ---------- nudge a buddy (تشویق) ----------
-- Errors carry a hint: 'not_buddy', 'already' (this buddy today), 'limit' (30 today).
create or replace function public.buddy_nudge(p_to uuid)
returns void
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare
  me uuid := auth.uid();
  utc_today date := (now() at time zone 'utc')::date;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_to is null or p_to = me or not public.buddy_are_friends(me, p_to) then
    raise exception 'not a buddy' using errcode = 'P0001', hint = 'not_buddy';
  end if;
  if (select count(*) from public.nudges n where n.from_id = me and n.day = utc_today) >= 30 then
    raise exception 'nudge limit' using errcode = 'P0001', hint = 'limit';
  end if;
  begin
    insert into public.nudges (from_id, to_id, day) values (me, p_to, utc_today);
  exception when unique_violation then
    raise exception 'already nudged today' using errcode = 'P0001', hint = 'already';
  end;
end;
$$;

-- ---------- nudges waiting for the learner (shown in the app on next open) ----------
create or replace function public.buddy_inbox()
returns table (id bigint, from_id uuid, display_name text, avatar jsonb, created_at timestamptz)
language sql stable security definer
set search_path = public, pg_temp
as $$
  select n.id, n.from_id, coalesce(p.display_name, ''), p.avatar, n.created_at
    from public.nudges n left join public.profiles p on p.id = n.from_id
   where auth.uid() is not null and n.to_id = auth.uid() and n.seen_at is null and n.created_at > now() - interval '3 days'
   order by n.created_at desc
   limit 20;
$$;

create or replace function public.buddy_inbox_seen(p_ids bigint[])
returns void
language sql volatile security definer
set search_path = public, pg_temp
as $$
  update public.nudges n set seen_at = now()
   where auth.uid() is not null and n.to_id = auth.uid() and n.seen_at is null and n.id = any (coalesce(p_ids, '{}'));
$$;

revoke all on function public.buddy_note_device(uuid, text)  from public, anon, authenticated;
revoke all on function public.buddy_are_friends(uuid, uuid)  from public, anon, authenticated;
revoke all on function public.buddy_my_code(text)            from public, anon;
revoke all on function public.buddy_preview(text)            from public, anon;
revoke all on function public.buddy_accept(text, text)       from public, anon;
revoke all on function public.referral_claim(text)           from public, anon;
revoke all on function public.buddy_list(date)               from public, anon;
revoke all on function public.buddy_nudge(uuid)              from public, anon;
revoke all on function public.buddy_inbox()                  from public, anon;
revoke all on function public.buddy_inbox_seen(bigint[])     from public, anon;
grant execute on function public.buddy_my_code(text)        to authenticated;
grant execute on function public.buddy_preview(text)        to authenticated;
grant execute on function public.buddy_accept(text, text)   to authenticated;
grant execute on function public.referral_claim(text)       to authenticated;
grant execute on function public.buddy_list(date)           to authenticated;
grant execute on function public.buddy_nudge(uuid)          to authenticated;
grant execute on function public.buddy_inbox()              to authenticated;
grant execute on function public.buddy_inbox_seen(bigint[]) to authenticated;
