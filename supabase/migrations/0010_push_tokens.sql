-- Barfi push tokens (v0.12.0): where a learner's phone receives push notifications (Firebase Cloud Messaging).
-- Run after 0008_study_buddies.sql. Safe to run again. Additive only.
-- Nothing writes here yet: the Android app registers its token once push is set up (see supabase/functions/nudge-push).
-- Until then nudges are shown inside the app on its next open (public.buddy_inbox).
--
-- Security: row level security on; a learner can see, add and remove only their own tokens. The edge function reads
-- them with the service role.
create table if not exists public.push_tokens (
  user_id    uuid not null references auth.users (id) on delete cascade,
  token      text not null check (char_length(token) between 20 and 4096),
  platform   text not null default 'android' check (platform in ('android', 'web')),
  updated_at timestamptz not null default now(),
  primary key (user_id, token)
);
alter table public.push_tokens enable row level security;
revoke all on table public.push_tokens from anon, authenticated, public;
grant select, insert, delete on table public.push_tokens to authenticated;
grant all on table public.push_tokens to service_role;
drop policy if exists "push_tokens_select_own" on public.push_tokens;
create policy "push_tokens_select_own" on public.push_tokens for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "push_tokens_insert_own" on public.push_tokens;
create policy "push_tokens_insert_own" on public.push_tokens for insert to authenticated
  with check ((select auth.uid()) = user_id and (select count(*) from public.push_tokens t where t.user_id = (select auth.uid())) < 10);
drop policy if exists "push_tokens_delete_own" on public.push_tokens;
create policy "push_tokens_delete_own" on public.push_tokens for delete to authenticated using ((select auth.uid()) = user_id);
