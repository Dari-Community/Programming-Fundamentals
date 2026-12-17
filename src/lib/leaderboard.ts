// Weekly leagues on Supabase: the learner's public profile and their real weekly XP. Loaded on demand.
// Tables and policies: supabase/migrations/0002_gamification.sql. Only real signed-in learners appear; nothing is simulated.
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabase, useCloud } from "./supabase";
import { useStore, weekXp, streakNow } from "../store";
import { levelOf } from "./levels";
import { addDays, today, weekStart } from "./text";
import { clampWeeklyXp, isLeague, nextLeague, rankRows, type League } from "./league";
import type { AvatarConfig } from "../components/Avatar";
import { leagueEvents } from "./feed";
import { useSocial } from "./socialStore";

export interface LeagueRow { user_id: string; xp: number; rank: number; name: string; avatar: AvatarConfig | null; level: number; me: boolean }
export type LeagueResult =
  | { status: "ok"; league: League; week: string; rows: LeagueRow[]; myRank: number; /** The rows are the learner's cohort (0009_league_cohorts.sql). */ cohort?: boolean }
  | { status: "nocloud" | "signedout" | "notready" | "error" };

const SENT_KEY = (week: string) => `barfi-weekly-sent:${week}`;
const lastSent = (week: string) => Number(localStorage.getItem(SENT_KEY(week))) || 0;
const missingTable = (e: { code?: string; message?: string } | null) => !!e && (e.code === "42P01" || e.code === "PGRST205" || /does not exist|schema cache/i.test(e.message ?? ""));

type LastWeek = { league: League; rank: number; size: number; xp: number; week: string };
/** The league for a new week, from how the learner finished last week (also returned, for the feed). */
async function leagueForNewWeek(sb: SupabaseClient, userId: string, week: string): Promise<{ league: League; last: LastWeek | null }> {
  const prev = addDays(week, -7);
  // With league cohorts, last week's result comes from the learner's own group (same rules on the server).
  const res = await sb.rpc("league_my_result", { p_week: prev });
  const r = (res.data as { league: string; rank: number; size: number; xp: number; next_league: string }[] | null)?.[0];
  if (!res.error && r && isLeague(r.league) && isLeague(r.next_league)) {
    return { league: r.next_league, last: { league: r.league, rank: r.rank, size: Math.max(1, r.size), xp: r.xp ?? 0, week: prev } };
  }
  const { data: mine } = await sb.from("weekly_xp").select("league, xp").eq("user_id", userId).eq("week_start", prev).maybeSingle();
  if (!mine || !isLeague(mine.league)) return { league: "bronze", last: null };
  const { data: table } = await sb.from("weekly_xp").select("user_id, xp").eq("week_start", prev).eq("league", mine.league).limit(500);
  const ranked = rankRows((table ?? []) as { user_id: string; xp: number }[]);
  const me = ranked.find((r) => r.user_id === userId);
  const last: LastWeek = { league: mine.league, rank: me?.rank ?? ranked.length, size: Math.max(1, ranked.length), xp: mine.xp ?? 0, week: prev };
  return { league: nextLeague(last.league, last.rank, last.size, last.xp), last };
}

/** Save the public profile and this week's XP (clamped). Called after cloud save and when the league opens. */
export async function pushGameData(): Promise<{ ok: boolean; league?: League; notReady?: boolean }> {
  const sb = await getSupabase();
  const user = useCloud.getState().user;
  if (!sb || !user) return { ok: false };
  const s = useStore.getState();
  const week = weekStart(today());
  const xp = clampWeeklyXp(weekXp(s), lastSent(week));
  const profile = {
    id: user.id, display_name: (s.profile?.name ?? "").trim().slice(0, 40) || "Barfi learner",
    avatar: s.profile?.avatar ?? null, level: levelOf(s.xp).level, total_xp: Math.min(10_000_000, Math.max(0, Math.floor(s.xp))), updated_at: new Date().toISOString(),
  };
  // The streak is a public profile field since 0004_social.sql; without that migration the profile is saved without it.
  let p = await sb.from("profiles").upsert({ ...profile, streak: Math.min(100_000, streakNow(s)) });
  if (p.error && /streak/.test(p.error.message ?? "")) p = await sb.from("profiles").upsert(profile);
  if (p.error) return { ok: false, notReady: missingTable(p.error) };
  const { data: row, error } = await sb.from("weekly_xp").select("league, xp").eq("user_id", user.id).eq("week_start", week).maybeSingle();
  if (error) return { ok: false, notReady: missingTable(error) };
  let league: League;
  if (row && isLeague(row.league)) league = row.league;
  else {
    const fresh = await leagueForNewWeek(sb, user.id, week);
    league = fresh.league;
    // A new week: post last week's top-3 finish and a promotion to the feed (once each, by key).
    try { useSocial.getState().record(leagueEvents(fresh.last, league, week)); } catch { /* the feed is optional */ }
  }
  const value = Math.max(xp, row?.xp ?? 0);
  const w = await sb.from("weekly_xp").upsert({ user_id: user.id, week_start: week, xp: value, league, updated_at: new Date().toISOString() }, { onConflict: "user_id,week_start" });
  if (w.error) return { ok: false, notReady: missingTable(w.error) };
  localStorage.setItem(SENT_KEY(week), String(value));
  return { ok: true, league };
}

export async function loadLeague(): Promise<LeagueResult> {
  const sb = await getSupabase();
  if (!sb) return { status: "nocloud" };
  const user = useCloud.getState().user;
  if (!user) return { status: "signedout" };
  try {
    const pushed = await pushGameData();
    if (!pushed.ok) return { status: pushed.notReady ? "notready" : "error" };
    const week = weekStart(today()), league = pushed.league!;
    const cohort = await loadCohort(sb, user.id, week, league);
    if (cohort) return cohort;
    const { data, error } = await sb.from("weekly_xp").select("user_id, xp").eq("week_start", week).eq("league", league).order("xp", { ascending: false }).limit(100);
    if (error) return { status: missingTable(error) ? "notready" : "error" };
    const ranked = rankRows((data ?? []) as { user_id: string; xp: number }[]);
    const ids = ranked.map((r) => r.user_id);
    const { data: profiles } = ids.length ? await sb.from("profiles").select("id, display_name, avatar, level").in("id", ids) : { data: [] };
    const byId = new Map((profiles ?? []).map((p: { id: string; display_name: string; avatar: AvatarConfig | null; level: number }) => [p.id, p]));
    const rows: LeagueRow[] = ranked.map((r) => {
      const p = byId.get(r.user_id);
      return { user_id: r.user_id, xp: r.xp, rank: r.rank, name: p?.display_name ?? "—", avatar: p?.avatar ?? null, level: p?.level ?? 1, me: r.user_id === user.id };
    });
    return { status: "ok", league, week, rows, myRank: rows.find((r) => r.me)?.rank ?? rows.length };
  } catch {
    return { status: "error" };
  }
}

type CohortRow = { cohort_id: string; user_id: string; xp: number; display_name: string; avatar: AvatarConfig | null; level: number };
/** The learner's cohort table this week, or null when cohorts are not set up (then the whole league is shown). */
async function loadCohort(sb: SupabaseClient, me: string, week: string, league: League): Promise<LeagueResult | null> {
  try {
    const { data, error } = await sb.rpc("league_my_cohort", { p_week: week });
    if (error || !Array.isArray(data) || !data.length) return null;
    return cohortResult(data as CohortRow[], me, week, league);
  } catch { return null; }
}

/** Cohort rows from the server as the league table (ranked the same way on every device). */
export function cohortResult(data: readonly CohortRow[], me: string, week: string, league: League): LeagueResult {
  const ranked = rankRows(data.map((r) => ({ ...r, xp: Math.max(0, Number(r.xp) || 0) })));
  const rows: LeagueRow[] = ranked.map((r) => ({ user_id: r.user_id, xp: r.xp, rank: r.rank, name: r.display_name || "—", avatar: r.avatar ?? null, level: r.level ?? 1, me: r.user_id === me }));
  return { status: "ok", league, week, rows, myRank: rows.find((r) => r.me)?.rank ?? rows.length, cohort: true };
}
