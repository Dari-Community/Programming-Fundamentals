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
do $$ begin
  create policy "push_tokens_select_own" on public.push_tokens for select to authenticated using ((select auth.uid()) = user_id);
exception when duplicate_object then null; end $$;
-- At most 10 tokens per learner. Counted by a SECURITY DEFINER helper: a policy that reads its own table directly
-- recurses into itself (42P17).
create or replace function public.push_token_count()
returns int
language sql stable security definer
set search_path = public, pg_temp
as $$ select count(*)::int from public.push_tokens t where t.user_id = auth.uid(); $$;
revoke all on function public.push_token_count() from public, anon;
grant execute on function public.push_token_count() to authenticated;
do $$ begin
  create policy "push_tokens_insert_own" on public.push_tokens for insert to authenticated
    with check ((select auth.uid()) = user_id and public.push_token_count() < 10);
exception when duplicate_object then null; end $$;
alter policy "push_tokens_insert_own" on public.push_tokens
  with check ((select auth.uid()) = user_id and public.push_token_count() < 10);
do $$ begin
  create policy "push_tokens_delete_own" on public.push_tokens for delete to authenticated using ((select auth.uid()) = user_id);
exception when duplicate_object then null; end $$;
