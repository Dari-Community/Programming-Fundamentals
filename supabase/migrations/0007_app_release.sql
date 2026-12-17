-- Barfi app releases (v0.10.0): which app version is the newest and which is the oldest still allowed. The Android
-- app reads this on start and on resume (src/lib/appUpdate.ts) and asks the learner to update; below min_code the
-- question cannot be dismissed. Run once after the earlier migrations. Safe to run again. Changes nothing else.
--
-- Security: row level security on; everyone (anon and signed in) may SELECT; nobody but the database owner can write
-- (no insert/update/delete grants, no write policies). Bump it from the SQL editor after publishing a release
-- (see docs/ANDROID.md, "Ask learners to update").

create table if not exists public.app_release (
  platform       text primary key check (platform in ('android', 'ios')),
  latest_version text not null check (latest_version ~ '^\d+\.\d+\.\d+$'),
  latest_code    int  not null check (latest_code > 0),
  min_code       int  not null default 0 check (min_code >= 0),
  store_url      text not null check (store_url ~ '^https://'),
  notes_fa       text not null default '',
  notes_ps       text not null default '',
  notes_en       text not null default '',
  updated_at     timestamptz not null default now()
);
alter table public.app_release enable row level security;
revoke all on table public.app_release from anon, authenticated, public;
grant select on table public.app_release to anon, authenticated;
drop policy if exists "app_release_select_all" on public.app_release;
create policy "app_release_select_all" on public.app_release for select to anon, authenticated using (true);

-- Seed: Android 0.10.0 (versionCode 1000). min_code 0: nobody is forced to update.
insert into public.app_release (platform, latest_version, latest_code, min_code, store_url, notes_fa, notes_ps, notes_en)
values ('android', '0.10.0', 1000, 0, 'https://myappkhana.com/fa/app/barfi',
  'ویجت روزهای پیاپی روی صفحهٔ خانه، یادآوری‌های برفی، روزهای پیاپی با دوستان و رنگ‌بندی‌هایی که با سطحت باز می‌شوند.',
  'د کور پر پاڼه د پرله‌پسې ورځو ویجټ، د برفي یادونې، له ملګرو سره پرله‌پسې ورځې او هغه رنګونه چې ستا په کچه خلاصېږي.',
  'A streak widget for your home screen, reminders from Barfi, friend streaks, and themes that unlock as you level up.')
on conflict (platform) do nothing;
