-- Barfi friend streaks (v0.10.0): two learners keep a shared streak. It grows by 1 for each day on which BOTH
-- finish at least one lesson, and breaks when a day passes where either one did not.
-- Run once in the Supabase SQL editor (or with `supabase db push`), after 0004_social.sql. Safe to run again.
-- It adds tables, policies and functions only: no existing table, policy or auth setting changes.
--
-- Days are each learner's own local calendar date (YYYY-MM-DD), the same days the solo streak counts
-- (src/lib/streak.ts). The app reports a day it finished a lesson with friend_streak_checkin(day); the server only
-- accepts dates within a day or two of today, so nobody can fill in past days.
--
-- Security:
--   * public.friend_streaks: row level security on; a member (and only a member) can SELECT their own rows. No
--     insert/update/delete grants: every change goes through the SECURITY DEFINER functions below.
--   * public.lesson_days: row level security on, no policies, no grants; only the functions read or write it.
--   * Functions pin search_path, check auth.uid(), and are executable by authenticated only.
--   * A learner can be in at most 5 friend streaks (active or waiting for an answer). Inviting needs the inviter
--     to follow the friend; the friend must accept.

-- ---------- tables ----------
create table if not exists public.friend_streaks (
  id          uuid primary key default gen_random_uuid(),
  user_a      uuid not null references auth.users (id) on delete cascade,
  user_b      uuid not null references auth.users (id) on delete cascade,
  invited_by  uuid not null references auth.users (id) on delete cascade,
  status      text not null default 'pending' check (status in ('pending', 'active', 'ended')),
  count       int  not null default 0 check (count >= 0),
  best        int  not null default 0 check (best >= 0),
  last_day    date,
  created_at  timestamptz not null default now(),
  accepted_at timestamptz,
  ended_at    timestamptz,
  constraint friend_streaks_two check (user_a <> user_b),
  constraint friend_streaks_inviter check (invited_by in (user_a, user_b))
);
-- One live (pending or active) streak per pair, whichever way round.
create unique index if not exists friend_streaks_pair_live on public.friend_streaks (least(user_a, user_b), greatest(user_a, user_b))
  where status in ('pending', 'active');
create index if not exists friend_streaks_a_idx on public.friend_streaks (user_a) where status in ('pending', 'active');
create index if not exists friend_streaks_b_idx on public.friend_streaks (user_b) where status in ('pending', 'active');
alter table public.friend_streaks enable row level security;
revoke all on table public.friend_streaks from anon, authenticated, public;
grant select on table public.friend_streaks to authenticated;
drop policy if exists "friend_streaks_select_members" on public.friend_streaks;
create policy "friend_streaks_select_members" on public.friend_streaks
  for select to authenticated using ((select auth.uid()) in (user_a, user_b));

create table if not exists public.lesson_days (
  user_id uuid not null references auth.users (id) on delete cascade,
  day     date not null,
  primary key (user_id, day)
);
alter table public.lesson_days enable row level security;
revoke all on table public.lesson_days from anon, authenticated, public;

-- ---------- functions ----------
create or replace function public.friend_streak_live_count(p_user uuid)
returns int
language sql stable security definer
set search_path = public, pg_temp
as $$
  select count(*)::int from public.friend_streaks f where p_user in (f.user_a, f.user_b) and f.status in ('pending', 'active');
$$;

create or replace function public.friend_streak_invite(p_friend uuid)
returns uuid
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare
  me uuid := auth.uid();
  new_id uuid;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_friend is null or p_friend = me then raise exception 'invalid friend' using errcode = '22023'; end if;
  if not exists (select 1 from public.profiles p where p.id = p_friend) then raise exception 'invalid friend' using errcode = '22023'; end if;
  if not exists (select 1 from public.follows f where f.follower_id = me and f.followee_id = p_friend) then
    raise exception 'follow first' using errcode = 'P0001', hint = 'follow';
  end if;
  -- Serialize invites for this pair and these two learners' caps.
  perform pg_advisory_xact_lock(hashtextextended(least(me, p_friend)::text || greatest(me, p_friend)::text, 0));
  if exists (select 1 from public.friend_streaks f where least(f.user_a, f.user_b) = least(me, p_friend)
             and greatest(f.user_a, f.user_b) = greatest(me, p_friend) and f.status in ('pending', 'active')) then
    raise exception 'already exists' using errcode = 'P0001', hint = 'exists';
  end if;
  if public.friend_streak_live_count(me) >= 5 then raise exception 'limit reached' using errcode = 'P0001', hint = 'limit'; end if;
  if public.friend_streak_live_count(p_friend) >= 5 then raise exception 'friend limit reached' using errcode = 'P0001', hint = 'friend_limit'; end if;
  insert into public.friend_streaks (user_a, user_b, invited_by) values (me, p_friend, me) returning id into new_id;
  return new_id;
end;
$$;

create or replace function public.friend_streak_respond(p_id uuid, p_accept boolean)
returns void
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare
  me uuid := auth.uid();
  f public.friend_streaks;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select * into f from public.friend_streaks s where s.id = p_id for update;
  if not found or me not in (f.user_a, f.user_b) or f.invited_by = me or f.status <> 'pending' then
    raise exception 'no such invite' using errcode = 'P0001', hint = 'missing';
  end if;
  if p_accept then
    if public.friend_streak_live_count(me) > 5 then raise exception 'limit reached' using errcode = 'P0001', hint = 'limit'; end if;
    update public.friend_streaks s set status = 'active', accepted_at = now() where s.id = p_id;
  else
    update public.friend_streaks s set status = 'ended', ended_at = now() where s.id = p_id;
  end if;
end;
$$;

create or replace function public.friend_streak_end(p_id uuid)
returns void
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  update public.friend_streaks s set status = 'ended', ended_at = now()
   where s.id = p_id and me in (s.user_a, s.user_b) and s.status in ('pending', 'active');
end;
$$;

-- The learner finished a lesson on `p_day` (their local date). Every active friend streak whose partner also has
-- that day grows by one (or starts again at 1 after a break). Calling it twice for a day changes nothing.
create or replace function public.friend_streak_checkin(p_day date)
returns void
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare
  me uuid := auth.uid();
  utc_today date := (now() at time zone 'utc')::date;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  -- Local dates run from UTC-12 to UTC+14: allow yesterday-to-tomorrow in UTC, plus one day of slack for offline.
  if p_day is null or p_day < utc_today - 2 or p_day > utc_today + 1 then raise exception 'invalid day' using errcode = '22023'; end if;
  insert into public.lesson_days (user_id, day) values (me, p_day) on conflict do nothing;
  delete from public.lesson_days d where d.user_id = me and d.day < utc_today - 30;
  update public.friend_streaks s
     set count = case when s.last_day = p_day - 1 then s.count + 1 else 1 end,
         best  = greatest(s.best, case when s.last_day = p_day - 1 then s.count + 1 else 1 end),
         last_day = p_day
   where s.status = 'active' and me in (s.user_a, s.user_b)
     and (s.last_day is null or s.last_day < p_day)
     and exists (select 1 from public.lesson_days d
                  where d.user_id = case when s.user_a = me then s.user_b else s.user_a end and d.day = p_day);
end;
$$;

-- The learner's friend streaks (active and pending) as seen on `p_today` (their local date). `count` is 0 once
-- broken (no shared day yesterday or today); `me_done` / `friend_done`: a lesson on that day (the friend's own
-- latest day counts when it is the same date or later, for friends in other time zones).
create or replace function public.friend_streak_list(p_today date)
returns table (id uuid, status text, friend_id uuid, display_name text, username text, avatar jsonb, level int,
               count int, best int, last_day date, me_done boolean, friend_done boolean, invited_by_me boolean)
language plpgsql stable security definer
set search_path = public, pg_temp
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  return query
  select s.id, s.status, o.fid, p.display_name, p.username, p.avatar, p.level,
         case when s.status = 'active' and s.last_day >= p_today - 1 then s.count else 0 end,
         s.best, s.last_day,
         exists (select 1 from public.lesson_days d where d.user_id = me and d.day = p_today),
         exists (select 1 from public.lesson_days d where d.user_id = o.fid and d.day >= p_today),
         s.invited_by = me
    from public.friend_streaks s
    cross join lateral (select case when s.user_a = me then s.user_b else s.user_a end as fid) o
    left join public.profiles p on p.id = o.fid
   where me in (s.user_a, s.user_b) and s.status in ('pending', 'active')
   order by (s.status = 'active') desc, s.count desc, s.created_at;
end;
$$;

revoke all on function public.friend_streak_live_count(uuid)       from public, anon, authenticated;
revoke all on function public.friend_streak_invite(uuid)           from public, anon;
revoke all on function public.friend_streak_respond(uuid, boolean) from public, anon;
revoke all on function public.friend_streak_end(uuid)              from public, anon;
revoke all on function public.friend_streak_checkin(date)          from public, anon;
revoke all on function public.friend_streak_list(date)             from public, anon;
grant execute on function public.friend_streak_invite(uuid)           to authenticated;
grant execute on function public.friend_streak_respond(uuid, boolean) to authenticated;
grant execute on function public.friend_streak_end(uuid)              to authenticated;
grant execute on function public.friend_streak_checkin(date)          to authenticated;
grant execute on function public.friend_streak_list(date)             to authenticated;
