-- Barfi social: following other learners, the feed of achievements, and congratulations (emoji reactions).
-- Run once in the Supabase SQL editor (or with `supabase db push`), after 0002_gamification.sql.
-- Safe to run again: every statement is idempotent.
--
-- Who can do what (row level security):
--   * Every signed-in learner can read public profiles, follows, feed posts and reactions (the anonymous role nothing).
--   * A learner can only create or remove their own follows, their own posts and their own reactions.
--   * Posts cannot be edited; a reaction can only change its emoji. Nobody can congratulate their own post.
-- The app computes which moments become posts (src/lib/feed.ts); the database recomputes each post's significance
-- itself (public.feed_significance mirrors `significance` in src/lib/feed.ts: keep both in sync).
-- Like weekly XP, posts are reported by the app: the server limits their number, size and timestamps.
--
-- Note: 0002_gamification.sql revokes all column grants on public.profiles. If you ever run 0002 again, run this
-- file again afterwards so the new profile columns stay readable.

-- ---------- public profile fields ----------
alter table public.profiles add column if not exists username   text;
alter table public.profiles add column if not exists streak     int not null default 0;
alter table public.profiles add column if not exists created_at timestamptz not null default now();

do $$ begin
  alter table public.profiles add constraint profiles_username_format check (username is null or username ~ '^[a-z0-9_]{3,20}$');
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.profiles add constraint profiles_streak_range check (streak between 0 and 100000);
exception when duplicate_object then null; end $$;

create unique index if not exists profiles_username_key on public.profiles (username);
create index if not exists profiles_total_xp_idx on public.profiles (total_xp desc);
create index if not exists profiles_name_lower_idx on public.profiles (lower(display_name) text_pattern_ops);
-- Faster "contains" search on names where pg_trgm is available (it is on Supabase); skipped quietly elsewhere.
do $$
declare s text;
begin
  begin
    create extension if not exists pg_trgm with schema extensions;
  exception when others then null;
  end;
  select n.nspname into s from pg_extension e join pg_namespace n on n.oid = e.extnamespace where e.extname = 'pg_trgm';
  if s is not null then
    execute format('create index if not exists profiles_name_trgm_idx on public.profiles using gin (lower(display_name) %I.gin_trgm_ops)', s);
  end if;
end $$;

grant select (username, streak, created_at) on public.profiles to authenticated;
grant insert (username, streak) on public.profiles to authenticated;
grant update (username, streak) on public.profiles to authenticated;

-- ---------- follows: who follows whom ("friends" = both follow each other) ----------
create table if not exists public.follows (
  follower_id uuid not null references auth.users (id) on delete cascade,
  followee_id uuid not null references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (follower_id, followee_id),
  constraint follows_not_self check (follower_id <> followee_id)
);
create index if not exists follows_followee_idx on public.follows (followee_id, created_at desc);
alter table public.follows enable row level security;

drop policy if exists "follows_select_authenticated" on public.follows;
create policy "follows_select_authenticated" on public.follows
  for select to authenticated using (true);
drop policy if exists "follows_insert_own" on public.follows;
create policy "follows_insert_own" on public.follows
  for insert to authenticated with check ((select auth.uid()) = follower_id);
drop policy if exists "follows_delete_own" on public.follows;
create policy "follows_delete_own" on public.follows
  for delete to authenticated using ((select auth.uid()) = follower_id);

revoke all on public.follows from anon, authenticated;
grant select, insert, delete on public.follows to authenticated;

create or replace function public.follows_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.follows f where f.follower_id = new.follower_id) >= 2000 then
    raise exception 'following limit reached';
  end if;
  new.created_at := now();
  return new;
end $$;
drop trigger if exists follows_guard on public.follows;
create trigger follows_guard before insert on public.follows
  for each row execute function public.follows_guard();

-- ---------- feed_events: one post per achievement moment ----------
create table if not exists public.feed_events (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  kind         text not null check (kind in ('streak', 'level', 'achievement', 'section', 'course', 'league-up', 'league-top', 'xp')),
  dedupe_key   text not null check (char_length(dedupe_key) between 1 and 80),
  value        int  not null default 0 check (value between 0 and 10000000),
  meta         jsonb not null default '{}'::jsonb check (jsonb_typeof(meta) = 'object' and pg_column_size(meta) <= 512),
  significance int  not null default 0 check (significance between 0 and 100),
  created_at   timestamptz not null default now(),
  -- The same moment posts once per learner, from any device.
  constraint feed_events_once unique (user_id, dedupe_key)
);
create index if not exists feed_events_recent_idx on public.feed_events (created_at desc);
create index if not exists feed_events_user_idx on public.feed_events (user_id, created_at desc);
alter table public.feed_events enable row level security;

drop policy if exists "feed_events_select_authenticated" on public.feed_events;
create policy "feed_events_select_authenticated" on public.feed_events
  for select to authenticated using (true);
drop policy if exists "feed_events_insert_own" on public.feed_events;
create policy "feed_events_insert_own" on public.feed_events
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "feed_events_delete_own" on public.feed_events;
create policy "feed_events_delete_own" on public.feed_events
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.feed_events from anon, authenticated;
grant select, insert, delete on public.feed_events to authenticated;

-- How notable a post is, 0..100. Mirrors `significance` in src/lib/feed.ts.
create or replace function public.feed_significance(p_kind text, p_value int, p_meta jsonb) returns int
language sql immutable set search_path = '' as $$
  select least(100, greatest(0, case p_kind
    when 'streak' then case when p_value >= 365 then 100 when p_value >= 100 then 85 when p_value >= 50 then 65
                            when p_value >= 30 then 50 when p_value >= 14 then 30 else 20 end
    when 'course' then 90
    when 'section' then 55
    when 'league-top' then (case p_value when 1 then 60 when 2 then 50 else 45 end)
      + 6 * coalesce(array_position(array['bronze', 'silver', 'gold', 'sapphire', 'ruby', 'diamond']::text[], p_meta ->> 'league') - 1, 0)
    when 'league-up' then 30 + 8 * greatest(
      coalesce(array_position(array['bronze', 'silver', 'gold', 'sapphire', 'ruby', 'diamond']::text[], p_meta ->> 'league') - 1, 0), least(p_value, 100))
    when 'level' then least(80, 15 + p_value)
    when 'xp' then case when p_value >= 100000 then 95 when p_value >= 50000 then 85 when p_value >= 25000 then 70
                        when p_value >= 10000 then 60 when p_value >= 5000 then 45 else 30 end
    else 25 end));
$$;

-- The server sets significance, keeps timestamps honest (a post made offline may be up to 3 days old, never in the
-- future) and allows at most 50 posts a day per learner.
create or replace function public.feed_events_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.created_at is null or new.created_at > now() or new.created_at < now() - interval '3 days' then
    new.created_at := now();
  end if;
  new.significance := public.feed_significance(new.kind, new.value, new.meta);
  if (select count(*) from public.feed_events e where e.user_id = new.user_id and e.created_at > now() - interval '1 day') >= 50 then
    raise exception 'too many feed posts today';
  end if;
  return new;
end $$;
drop trigger if exists feed_events_guard on public.feed_events;
create trigger feed_events_guard before insert on public.feed_events
  for each row execute function public.feed_events_guard();

-- ---------- feed_reactions: one congratulation per learner per post ----------
create table if not exists public.feed_reactions (
  event_id   uuid not null references public.feed_events (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  emoji      text not null check (emoji in ('🎉', '🔥', '💪', '👏', '❤️')),
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
create index if not exists feed_reactions_user_idx on public.feed_reactions (user_id);
create index if not exists feed_reactions_recent_idx on public.feed_reactions (event_id, created_at desc);
alter table public.feed_reactions enable row level security;

drop policy if exists "feed_reactions_select_authenticated" on public.feed_reactions;
create policy "feed_reactions_select_authenticated" on public.feed_reactions
  for select to authenticated using (true);
drop policy if exists "feed_reactions_insert_own" on public.feed_reactions;
create policy "feed_reactions_insert_own" on public.feed_reactions
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and not exists (select 1 from public.feed_events e where e.id = event_id and e.user_id = (select auth.uid()))
  );
drop policy if exists "feed_reactions_update_own" on public.feed_reactions;
create policy "feed_reactions_update_own" on public.feed_reactions
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "feed_reactions_delete_own" on public.feed_reactions;
create policy "feed_reactions_delete_own" on public.feed_reactions
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.feed_reactions from anon, authenticated;
grant select, insert, delete on public.feed_reactions to authenticated;
grant update (emoji) on public.feed_reactions to authenticated;

-- ---------- feed_events_public: a post with its author and congratulations ----------
create or replace view public.feed_events_public with (security_invoker = true) as
select e.id, e.user_id, e.kind, e.dedupe_key, e.value, e.meta, e.significance, e.created_at,
       coalesce(p.display_name, '') as display_name, p.username, p.avatar, coalesce(p.level, 1) as level,
       coalesce(r.total, 0)::int as reactions,
       coalesce(r.counts, '{}'::jsonb) as reaction_counts,
       (select fr.emoji from public.feed_reactions fr where fr.event_id = e.id and fr.user_id = (select auth.uid())) as my_reaction
from public.feed_events e
left join public.profiles p on p.id = e.user_id
left join lateral (
  select sum(x.n) as total, jsonb_object_agg(x.emoji, x.n) as counts
  from (select fr.emoji, count(*) as n from public.feed_reactions fr where fr.event_id = e.id group by fr.emoji) x
) r on true;

revoke all on public.feed_events_public from anon, authenticated;
grant select on public.feed_events_public to authenticated;

-- ---------- RPCs (security invoker: row level security applies to the caller) ----------

-- Posts by the learner and the people they follow, newest first (pages with p_before).
create or replace function public.feed_following(p_limit int default 30, p_before timestamptz default null)
returns setof public.feed_events_public
language sql stable security invoker set search_path = '' as $$
  select v.* from public.feed_events_public v
  where (v.user_id = (select auth.uid())
         or v.user_id in (select f.followee_id from public.follows f where f.follower_id = (select auth.uid())))
    and (p_before is null or v.created_at < p_before)
  order by v.created_at desc
  limit least(greatest(coalesce(p_limit, 30), 1), 100);
$$;

-- The most notable posts of the whole community: significance fading by half every 48 hours, plus a little for
-- each congratulation (mirrors highlightScore in src/lib/feed.ts; the app then keeps at most 2 per learner).
create or replace function public.feed_highlights(p_limit int default 60, p_days int default 7)
returns setof public.feed_events_public
language sql stable security invoker set search_path = '' as $$
  select v.* from public.feed_events_public v
  where v.created_at > now() - make_interval(days => least(greatest(coalesce(p_days, 7), 1), 30))
  order by v.significance * power(0.5, extract(epoch from (now() - v.created_at)) / 3600.0 / 48.0)
           + 4 * ln(1 + v.reactions) / ln(2) desc,
           v.created_at desc
  limit least(greatest(coalesce(p_limit, 60), 1), 200);
$$;

-- Congratulations other learners gave the caller's posts since a time (the badge on the feed tab).
create or replace function public.feed_unseen_congrats(p_since timestamptz default null)
returns int
language sql stable security invoker set search_path = '' as $$
  select count(*)::int
  from public.feed_reactions r join public.feed_events e on e.id = r.event_id
  where e.user_id = (select auth.uid()) and r.user_id <> e.user_id
    and r.created_at > coalesce(p_since, now() - interval '7 days');
$$;

-- Congratulate a post, or change the emoji of an earlier congratulation (taking it back is a plain delete).
create or replace function public.feed_react(p_event uuid, p_emoji text)
returns void
language sql volatile security invoker set search_path = '' as $$
  insert into public.feed_reactions (event_id, user_id, emoji) values (p_event, (select auth.uid()), p_emoji)
  on conflict (event_id, user_id) do update set emoji = excluded.emoji;
$$;

-- Who congratulated a post.
create or replace function public.feed_reactors(p_event uuid)
returns table (user_id uuid, emoji text, created_at timestamptz, display_name text, username text, avatar jsonb, level int)
language sql stable security invoker set search_path = '' as $$
  select r.user_id, r.emoji, r.created_at, coalesce(p.display_name, ''), p.username, p.avatar, coalesce(p.level, 1)
  from public.feed_reactions r left join public.profiles p on p.id = r.user_id
  where r.event_id = p_event
  order by r.created_at desc
  limit 200;
$$;

-- A learner's public profile with follower counts and how they relate to the caller.
create or replace function public.social_profile(p_user uuid)
returns table (id uuid, display_name text, username text, avatar jsonb, level int, total_xp int, streak int, created_at timestamptz,
               followers int, following int, i_follow boolean, follows_me boolean, league text)
language sql stable security invoker set search_path = '' as $$
  select p.id, p.display_name, p.username, p.avatar, p.level, p.total_xp, p.streak, p.created_at,
         (select count(*)::int from public.follows f where f.followee_id = p.id),
         (select count(*)::int from public.follows f where f.follower_id = p.id),
         exists (select 1 from public.follows f where f.follower_id = (select auth.uid()) and f.followee_id = p.id),
         exists (select 1 from public.follows f where f.follower_id = p.id and f.followee_id = (select auth.uid())),
         (select w.league from public.weekly_xp w where w.user_id = p.id order by w.week_start desc limit 1)
  from public.profiles p
  where p.id = p_user;
$$;

-- Followers or following of a learner, with how each relates to the caller.
create or replace function public.follow_list(p_user uuid, p_which text default 'followers', p_limit int default 100)
returns table (id uuid, display_name text, username text, avatar jsonb, level int, total_xp int, streak int, i_follow boolean, follows_me boolean)
language sql stable security invoker set search_path = '' as $$
  select p.id, p.display_name, p.username, p.avatar, p.level, p.total_xp, p.streak,
         exists (select 1 from public.follows x where x.follower_id = (select auth.uid()) and x.followee_id = p.id),
         exists (select 1 from public.follows x where x.follower_id = p.id and x.followee_id = (select auth.uid()))
  from public.follows f
  join public.profiles p on p.id = case when p_which = 'following' then f.followee_id else f.follower_id end
  where case when p_which = 'following' then f.follower_id else f.followee_id end = p_user
  order by f.created_at desc
  limit least(greatest(coalesce(p_limit, 100), 1), 500);
$$;

-- Find learners by display name (contains) or username (starts with); at least 2 characters.
create or replace function public.search_profiles(p_query text, p_limit int default 20)
returns table (id uuid, display_name text, username text, avatar jsonb, level int, total_xp int, streak int, i_follow boolean, follows_me boolean)
language sql stable security invoker set search_path = '' as $$
  with q as (
    select lower(btrim(coalesce(p_query, ''), ' @')) as raw,
           replace(replace(replace(lower(btrim(coalesce(p_query, ''), ' @')), '\', '\\'), '%', '\%'), '_', '\_') as pat
  )
  select p.id, p.display_name, p.username, p.avatar, p.level, p.total_xp, p.streak,
         exists (select 1 from public.follows x where x.follower_id = (select auth.uid()) and x.followee_id = p.id),
         exists (select 1 from public.follows x where x.follower_id = p.id and x.followee_id = (select auth.uid()))
  from public.profiles p, q
  where char_length(q.raw) >= 2
    and p.id <> (select auth.uid())
    and (lower(p.display_name) like '%' || q.pat || '%' or p.username like q.pat || '%')
  order by (p.username = q.raw) desc, (lower(p.display_name) = q.raw) desc, p.total_xp desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50);
$$;

-- People to follow: those who follow the caller, friends of friends, this week's league table, then top learners.
create or replace function public.follow_suggestions(p_limit int default 12)
returns table (id uuid, display_name text, username text, avatar jsonb, level int, total_xp int, streak int, reason text, follows_me boolean)
language sql stable security invoker set search_path = '' as $$
  select s.id, s.display_name, s.username, s.avatar, s.level, s.total_xp, s.streak, s.reason, s.reason = 'follows_you'
  from (
    select distinct on (c.id) c.id, c.reason, c.score, p.display_name, p.username, p.avatar, p.level, p.total_xp, p.streak
    from (
      select f.follower_id as id, 'follows_you'::text as reason, 1000::numeric as score
      from public.follows f where f.followee_id = (select auth.uid())
      union all
      select f2.followee_id, 'friends'::text, (100 + count(*))::numeric
      from public.follows f1 join public.follows f2 on f2.follower_id = f1.followee_id
      where f1.follower_id = (select auth.uid())
      group by f2.followee_id
      union all
      select w.user_id, 'league'::text, (20 + least(w.xp, 2000) / 100.0)::numeric
      from public.weekly_xp w
      join (select m.league, m.week_start from public.weekly_xp m where m.user_id = (select auth.uid()) order by m.week_start desc limit 1) me
        on w.week_start = me.week_start and w.league = me.league
      union all
      select t.id, 'top'::text, (least(t.total_xp, 100000) / 10000.0)::numeric
      from (select pp.id, pp.total_xp from public.profiles pp order by pp.total_xp desc limit 50) t
    ) c
    join public.profiles p on p.id = c.id
    where c.id <> (select auth.uid())
      and not exists (select 1 from public.follows x where x.follower_id = (select auth.uid()) and x.followee_id = c.id)
    order by c.id, c.score desc
  ) s
  order by s.score desc, s.total_xp desc
  limit least(greatest(coalesce(p_limit, 12), 1), 50);
$$;

revoke all on function public.feed_following(int, timestamptz) from public, anon;
revoke all on function public.feed_highlights(int, int) from public, anon;
revoke all on function public.feed_unseen_congrats(timestamptz) from public, anon;
revoke all on function public.feed_react(uuid, text) from public, anon;
revoke all on function public.feed_reactors(uuid) from public, anon;
revoke all on function public.social_profile(uuid) from public, anon;
revoke all on function public.follow_list(uuid, text, int) from public, anon;
revoke all on function public.search_profiles(text, int) from public, anon;
revoke all on function public.follow_suggestions(int) from public, anon;
grant execute on function public.feed_following(int, timestamptz) to authenticated;
grant execute on function public.feed_highlights(int, int) to authenticated;
grant execute on function public.feed_unseen_congrats(timestamptz) to authenticated;
grant execute on function public.feed_react(uuid, text) to authenticated;
grant execute on function public.feed_reactors(uuid) to authenticated;
grant execute on function public.social_profile(uuid) to authenticated;
grant execute on function public.follow_list(uuid, text, int) to authenticated;
grant execute on function public.search_profiles(text, int) to authenticated;
grant execute on function public.follow_suggestions(int) to authenticated;
