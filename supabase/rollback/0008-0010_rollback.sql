-- Roll back the study buddies, league cohorts and push tokens migrations (0008, 0009, 0010).
-- Drops ONLY what those migrations created. Warning: invite codes, referrals (and their gem prizes), nudges and
-- league groups are deleted. Prize gems already granted live in entitlements.bonus_gems; the column is kept so
-- learners keep their gems (drop it by hand only if you really mean to take them back).
-- If 0003_payments.sql was never run, 0008 created public.entitlements; it is kept too.
select cron.unschedule('barfi-league-assign') where exists (select 1 from cron.job where jobname = 'barfi-league-assign');
select cron.unschedule('barfi-league-finalize') where exists (select 1 from cron.job where jobname = 'barfi-league-finalize');

drop function if exists public.league_finalize_weeks();
drop function if exists public.league_assign_cohorts();
drop function if exists public.league_my_result(date);
drop function if exists public.league_my_cohort(date);
drop function if exists public.league_place(uuid, date);
drop function if exists public.league_next(text, text);
drop function if exists public.league_cohort_move(int, int, text, int);
drop table if exists public.league_cohort_members;
drop table if exists public.league_cohorts;

drop function if exists public.buddy_inbox_seen(bigint[]);
drop function if exists public.buddy_inbox();
drop function if exists public.buddy_nudge(uuid);
drop function if exists public.buddy_list(date);
drop function if exists public.referral_claim(text);
drop function if exists public.buddy_accept(text, text);
drop function if exists public.buddy_preview(text);
drop function if exists public.buddy_my_code(text);
drop function if exists public.buddy_are_friends(uuid, uuid);
drop function if exists public.buddy_note_device(uuid, text);
drop table if exists public.nudges;
drop table if exists public.referrals;
drop table if exists public.device_marks;
drop table if exists public.invite_codes;
drop table if exists public.push_tokens;
drop function if exists public.push_token_count();
-- Follows created by accepting invites are ordinary follows and stay.
-- pg_cron stays enabled (drop extension pg_cron; only if nothing else uses it).
-- Edge function: supabase functions delete nudge-push --project-ref nrtferunhimpklnshqtk
