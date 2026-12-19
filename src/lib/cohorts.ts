// League cohorts: the small group (10-15 learners of a similar level) a learner competes with each week.
// Pure rules; they mirror public.league_cohort_move / league_next in supabase/migrations/0009_league_cohorts.sql.
import { LEAGUES, MIN_PROMOTE_XP, type League, type Move } from "./league";

/** How many of a cohort go up (the top 3) and down (the bottom 3 of a full cohort of 10 or more). */
export const COHORT_PROMOTE = 3;
export const COHORT_DEMOTE = 3;
export const COHORT_FULL = 10;

export function cohortZones(size: number, league: League): { promote: number; demote: number } {
  const promote = league === "diamond" || size < 2 ? 0 : Math.min(COHORT_PROMOTE, size - 1);
  const demote = league === "bronze" || size < COHORT_FULL ? 0 : COHORT_DEMOTE;
  return { promote, demote };
}

export function cohortMove(rank: number, size: number, league: League, xp: number): Move {
  const z = cohortZones(size, league);
  if (rank <= z.promote && xp >= MIN_PROMOTE_XP) return "up";
  if (league !== "bronze" && (xp <= 0 || (z.demote > 0 && rank > size - z.demote))) return "down";
  return "stay";
}

export function cohortNextLeague(league: League, rank: number, size: number, xp: number): League {
  const i = LEAGUES.indexOf(league), m = cohortMove(rank, size, league, xp);
  return LEAGUES[Math.max(0, Math.min(LEAGUES.length - 1, i + (m === "up" ? 1 : m === "down" ? -1 : 0)))];
}
