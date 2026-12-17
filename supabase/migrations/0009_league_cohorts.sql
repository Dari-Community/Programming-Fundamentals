-- Barfi league cohorts (v0.12.0): each week, learners of a league are placed in small groups of 10-15 with a
-- similar level (total XP). The table a learner sees is their group; the top 3 go up a league, the bottom 3 of a
-- full group (10+) and anyone with 0 XP go down (never below bronze, never above diamond).
-- Run once in the Supabase SQL editor (or with `supabase db push`), after 0002_gamification.sql. Safe to run again.
-- Additive only: new tables and functions, and two pg_cron jobs (see the end). public.weekly_xp is only read.
--
-- How a learner gets a group:
--   * At once, when the app opens the league (public.league_my_cohort places the caller if needed), and
--   * every 15 minutes, public.league_assign_cohorts() places everyone with a weekly_xp row and no group yet.
--   Both fill the open group (under 12) of the same week and league whose average total XP is closest; a group
--   never takes more than 15, and when none has room a new group starts.
-- Weekly: public.league_finalize_weeks() records each finished week's final rank and move per learner. The app
-- reads its own result (public.league_my_result) to choose next week's league; the same rules decide both.
--
-- Security: row level security on both tables; a learner can read only the groups they are in (and the members of
-- those groups through league_my_cohort). No writes for learners: only the SECURITY DEFINER functions write.

create table if not exists public.league_cohorts (
  id         uuid primary key default gen_random_uuid(),
  week_start date not null check (extract(isodow from week_start) = 1),
  league     text not null check (league in ('bronze', 'silver', 'gold', 'sapphire', 'ruby', 'diamond')),
  created_at timestamptz not null default now(),
  finalized_at timestamptz
);
create index if not exists league_cohorts_week_idx on public.league_cohorts (week_start, league);

create table if not exists public.league_cohort_members (
  user_id    uuid not null references auth.users (id) on delete cascade,
  week_start date not null,
  cohort_id  uuid not null references public.league_cohorts (id) on delete cascade,
  joined_at  timestamptz not null default now(),
  final_rank int,
  result     text check (result in ('up', 'down', 'stay')),
  primary key (user_id, week_start)
);
create index if not exists league_cohort_members_cohort_idx on public.league_cohort_members (cohort_id);

alter table public.league_cohorts enable row level security;
alter table public.league_cohort_members enable row level security;
revoke all on table public.league_cohorts from anon, authenticated, public;
revoke all on table public.league_cohort_members from anon, authenticated, public;
grant select on table public.league_cohorts to authenticated;
grant select on table public.league_cohort_members to authenticated;
drop policy if exists "league_cohort_members_select_own" on public.league_cohort_members;
create policy "league_cohort_members_select_own" on public.league_cohort_members
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "league_cohorts_select_own" on public.league_cohorts;
create policy "league_cohorts_select_own" on public.league_cohorts
  for select to authenticated using (exists (select 1 from public.league_cohort_members m where m.cohort_id = id and m.user_id = (select auth.uid())));

-- ---------- rules (mirror src/lib/cohorts.ts: keep both in sync) ----------
create or replace function public.league_cohort_move(p_rank int, p_size int, p_league text, p_xp int)
returns text
language sql immutable set search_path = '' as $$
  select case
    when p_league <> 'diamond' and p_size >= 2 and p_rank <= least(3, p_size - 1) and p_xp >= 50 then 'up'
    when p_league <> 'bronze' and (p_xp <= 0 or (p_size >= 10 and p_rank > p_size - 3)) then 'down'
    else 'stay' end;
$$;

create or replace function public.league_next(p_league text, p_move text)
returns text
language sql immutable set search_path = '' as $$
  select (array['bronze', 'silver', 'gold', 'sapphire', 'ruby', 'diamond'])[
    least(6, greatest(1, coalesce(array_position(array['bronze', 'silver', 'gold', 'sapphire', 'ruby', 'diamond'], p_league), 1)
      + case p_move when 'up' then 1 when 'down' then -1 else 0 end))];
$$;

-- ---------- placing one learner ----------
create or replace function public.league_place(p_user uuid, p_week date)
returns uuid
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare
  lg text;
  my_xp numeric;
  cid uuid;
begin
  select c.cohort_id into cid from public.league_cohort_members c where c.user_id = p_user and c.week_start = p_week;
  if cid is not null then return cid; end if;
  select w.league into lg from public.weekly_xp w where w.user_id = p_user and w.week_start = p_week;
  if lg is null then return null; end if;
  perform pg_advisory_xact_lock(hashtextextended('league:' || p_week::text || lg, 0));
  select coalesce(p.total_xp, 0) into my_xp from public.profiles p where p.id = p_user;
  my_xp := coalesce(my_xp, 0);
  select c.id into cid
    from public.league_cohorts c
    join lateral (select count(*) as n, avg(coalesce(p.total_xp, 0)) as avg_xp
                    from public.league_cohort_members m left join public.profiles p on p.id = m.user_id
                   where m.cohort_id = c.id) s on true
   where c.week_start = p_week and c.league = lg and c.finalized_at is null and s.n < 12
   order by abs(coalesce(s.avg_xp, 0) - my_xp), s.n desc
   limit 1;
  if cid is null then
    insert into public.league_cohorts (week_start, league) values (p_week, lg) returning id into cid;
  end if;
  insert into public.league_cohort_members (user_id, week_start, cohort_id) values (p_user, p_week, cid)
  on conflict (user_id, week_start) do nothing;
  select c.cohort_id into cid from public.league_cohort_members c where c.user_id = p_user and c.week_start = p_week;
  return cid;
end;
$$;

-- ---------- the caller's group this week (placing them if needed) ----------
create or replace function public.league_my_cohort(p_week date)
returns table (cohort_id uuid, user_id uuid, xp int, display_name text, avatar jsonb, level int)
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare
  me uuid := auth.uid();
  cid uuid;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_week is null or p_week < current_date - 8 or p_week > current_date + 2 then raise exception 'invalid week' using errcode = '22023'; end if;
  cid := public.league_place(me, p_week);
  if cid is null then return; end if;
  return query
  select cid, m.user_id, coalesce(w.xp, 0), coalesce(p.display_name, ''), p.avatar, coalesce(p.level, 1)
    from public.league_cohort_members m
    left join public.weekly_xp w on w.user_id = m.user_id and w.week_start = m.week_start
    left join public.profiles p on p.id = m.user_id
   where m.cohort_id = cid
   order by coalesce(w.xp, 0) desc, m.user_id;
end;
$$;

-- ---------- how the caller's group ended (or stands) for a week, and next week's league ----------
create or replace function public.league_my_result(p_week date)
returns table (league text, rank int, size int, xp int, move text, next_league text)
language plpgsql stable security definer
set search_path = public, pg_temp
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  return query
  with mine as (
    select m.cohort_id from public.league_cohort_members m where m.user_id = me and m.week_start = p_week
  ), ranked as (
    select m.user_id, coalesce(w.xp, 0) as xp, c.league,
           row_number() over (order by coalesce(w.xp, 0) desc, m.user_id)::int as rk,
           count(*) over ()::int as n
      from public.league_cohort_members m
      join mine on mine.cohort_id = m.cohort_id
      join public.league_cohorts c on c.id = m.cohort_id
      left join public.weekly_xp w on w.user_id = m.user_id and w.week_start = m.week_start
  )
  select r.league, r.rk, r.n, r.xp, public.league_cohort_move(r.rk, r.n, r.league, r.xp),
         public.league_next(r.league, public.league_cohort_move(r.rk, r.n, r.league, r.xp))
    from ranked r where r.user_id = me;
end;
$$;

-- ---------- scheduled: place everyone waiting (every 15 minutes) ----------
-- Learners are taken by league and then by total XP, so each new group is filled with similar levels.
create or replace function public.league_assign_cohorts()
returns int
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare
  r record;
  n int := 0;
begin
  for r in
    select w.user_id, w.week_start
      from public.weekly_xp w
      left join public.league_cohort_members m on m.user_id = w.user_id and m.week_start = w.week_start
      left join public.profiles p on p.id = w.user_id
     where m.user_id is null and w.week_start >= current_date - 8
     order by w.week_start, w.league, coalesce(p.total_xp, 0) desc
     limit 5000
  loop
    perform public.league_place(r.user_id, r.week_start);
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- ---------- scheduled: record the final table of each finished week (hourly) ----------
-- A week is over everywhere 12 hours after Monday 00:00 UTC (the last time zone, UTC-12, reaches Monday then).
create or replace function public.league_finalize_weeks()
returns int
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare
  n int := 0;
  c record;
begin
  for c in
    select x.id, x.league from public.league_cohorts x
     where x.finalized_at is null and (x.week_start + 7)::timestamp + interval '12 hours' <= (now() at time zone 'utc')
  loop
    with ranked as (
      select m.user_id, m.week_start, coalesce(w.xp, 0) as xp,
             row_number() over (order by coalesce(w.xp, 0) desc, m.user_id)::int as rk,
             count(*) over ()::int as sz
        from public.league_cohort_members m
        left join public.weekly_xp w on w.user_id = m.user_id and w.week_start = m.week_start
       where m.cohort_id = c.id
    )
    update public.league_cohort_members m
       set final_rank = r.rk, result = public.league_cohort_move(r.rk, r.sz, c.league, r.xp)
      from ranked r
     where m.cohort_id = c.id and m.user_id = r.user_id and m.week_start = r.week_start;
    update public.league_cohorts x set finalized_at = now() where x.id = c.id;
    n := n + 1;
  end loop;
  return n;
end;
$$;

revoke all on function public.league_cohort_move(int, int, text, int) from public, anon;
revoke all on function public.league_next(text, text)                from public, anon;
revoke all on function public.league_place(uuid, date)               from public, anon, authenticated;
revoke all on function public.league_my_cohort(date)                 from public, anon;
revoke all on function public.league_my_result(date)                 from public, anon;
revoke all on function public.league_assign_cohorts()                from public, anon, authenticated;
revoke all on function public.league_finalize_weeks()                from public, anon, authenticated;
grant execute on function public.league_cohort_move(int, int, text, int) to authenticated;
grant execute on function public.league_next(text, text)                to authenticated;
grant execute on function public.league_my_cohort(date)                 to authenticated;
grant execute on function public.league_my_result(date)                 to authenticated;

-- ---------- schedules (pg_cron) ----------
create extension if not exists pg_cron;
do $$ begin
  perform cron.unschedule('barfi-league-assign') where exists (select 1 from cron.job where jobname = 'barfi-league-assign');
  perform cron.unschedule('barfi-league-finalize') where exists (select 1 from cron.job where jobname = 'barfi-league-finalize');
end $$;
select cron.schedule('barfi-league-assign', '*/15 * * * *', 'select public.league_assign_cohorts()');
select cron.schedule('barfi-league-finalize', '7 * * * *', 'select public.league_finalize_weeks()');
