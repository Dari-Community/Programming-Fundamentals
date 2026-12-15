-- Barfi gamification: public learner profiles and weekly XP for leagues.
-- Run once in the Supabase SQL editor (or with `supabase db push`), after 0001_progress.sql.
-- Safe to run again: every statement is idempotent.

-- ---------- grants for the existing progress table ----------
-- Newer Supabase projects do not grant table access to the API roles automatically.
grant select, insert, update on public.progress to authenticated;

-- ---------- profiles: what other learners can see on the leaderboard ----------
create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 40),
  avatar       jsonb,
  level        int  not null default 1 check (level between 1 and 99),
  total_xp     int  not null default 0 check (total_xp between 0 and 10000000),
  updated_at   timestamptz not null default now()
);
alter table public.profiles enable row level security;

drop policy if exists "profiles_select_authenticated" on public.profiles;
create policy "profiles_select_authenticated" on public.profiles
  for select to authenticated using (true);
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- Signed-in learners may read only the display fields of other profiles, and write their own row.
revoke all on public.profiles from anon, authenticated;
grant select (id, display_name, avatar, level, total_xp, updated_at) on public.profiles to authenticated;
grant insert (id, display_name, avatar, level, total_xp, updated_at) on public.profiles to authenticated;
-- (id is listed because PostgREST upserts set every sent column; the policy keeps it equal to auth.uid()).
grant update (id, display_name, avatar, level, total_xp, updated_at) on public.profiles to authenticated;

-- ---------- weekly_xp: one row per learner per week (week_start = the Monday) ----------
create table if not exists public.weekly_xp (
  user_id    uuid not null references auth.users (id) on delete cascade,
  week_start date not null check (extract(isodow from week_start) = 1),
  xp         int  not null default 0 check (xp between 0 and 10000),
  league     text not null default 'bronze' check (league in ('bronze', 'silver', 'gold', 'sapphire', 'ruby', 'diamond')),
  updated_at timestamptz not null default now(),
  primary key (user_id, week_start)
);
create index if not exists weekly_xp_rank_idx on public.weekly_xp (week_start, league, xp desc);
alter table public.weekly_xp enable row level security;

drop policy if exists "weekly_xp_select_authenticated" on public.weekly_xp;
create policy "weekly_xp_select_authenticated" on public.weekly_xp
  for select to authenticated using (true);
drop policy if exists "weekly_xp_insert_own" on public.weekly_xp;
create policy "weekly_xp_insert_own" on public.weekly_xp
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "weekly_xp_update_own" on public.weekly_xp;
create policy "weekly_xp_update_own" on public.weekly_xp
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.weekly_xp from anon, authenticated;
grant select, insert, update on public.weekly_xp to authenticated;

-- Server-side limits (the app clamps too): a week can only be written within a few days of now,
-- XP can grow by at most 1500 per write and never shrinks, and the league of an existing row cannot be changed by the client.
create or replace function public.weekly_xp_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.week_start < (current_date - 8) or new.week_start > (current_date + 2) then
    raise exception 'week_start out of range';
  end if;
  if tg_op = 'INSERT' then
    -- An upsert onto an existing row is clamped by the UPDATE branch instead (it sees the old value).
    if not exists (select 1 from public.weekly_xp w where w.user_id = new.user_id and w.week_start = new.week_start) then
      new.xp := least(greatest(new.xp, 0), 1500);
    end if;
  else
    new.xp := least(greatest(new.xp, old.xp), old.xp + 1500);
    new.league := old.league;
    new.user_id := old.user_id;
    new.week_start := old.week_start;
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists weekly_xp_guard on public.weekly_xp;
create trigger weekly_xp_guard before insert or update on public.weekly_xp
  for each row execute function public.weekly_xp_guard();
