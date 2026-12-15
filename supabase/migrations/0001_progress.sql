-- Barfi cloud save: one row of progress per signed-in learner.
-- Run once in the Supabase SQL editor (or with `supabase db push`).

create table if not exists public.progress (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.progress enable row level security;

-- Learners can read, create and change only their own row. No delete policy: deleting the
-- account (auth.users) removes the row through the foreign key.
drop policy if exists "progress_select_own" on public.progress;
create policy "progress_select_own" on public.progress
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "progress_insert_own" on public.progress;
create policy "progress_insert_own" on public.progress
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "progress_update_own" on public.progress;
create policy "progress_update_own" on public.progress
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Newer Supabase projects do not grant table access to the API roles automatically.
-- Signed-in users need these; the anonymous role gets nothing.
grant select, insert, update on public.progress to authenticated;
revoke all on public.progress from anon;
