// Weekly leagues from real weekly XP. Pure rules; the Supabase calls live in leaderboard.ts.
import type { ArtName } from "../components/art";
export const LEAGUES = ["bronze", "silver", "gold", "sapphire", "ruby", "diamond"] as const;
export type League = (typeof LEAGUES)[number];
export const LEAGUE_ICONS: Record<League, ArtName> = { bronze: "league-bronze", silver: "league-silver", gold: "league-gold", sapphire: "league-sapphire", ruby: "league-ruby", diamond: "league-diamond" };
/** Weekly XP a learner must earn to be promoted, even from the top of the table. */
export const MIN_PROMOTE_XP = 50;
/** The most weekly XP stored; anything above is clamped (also in the database). */
export const MAX_WEEKLY_XP = 10000;
/** The most weekly XP one sync may add on top of the last value sent. */
export const MAX_XP_PER_SYNC = 1500;

export const isLeague = (x: unknown): x is League => typeof x === "string" && (LEAGUES as readonly string[]).includes(x);

/** How many at the top go up and how many at the bottom go down, for a table of `size` learners. */
export function zones(size: number, league: League): { promote: number; demote: number } {
  const promote = league === "diamond" || size < 2 ? 0 : size < 5 ? 1 : Math.max(1, Math.floor(size * 0.2));
  const demote = league === "bronze" || size < 5 ? 0 : Math.max(1, Math.floor(size * 0.2));
  return { promote, demote };
}

export interface Row { user_id: string; xp: number }
/** Sort by XP (high first), ties by id so every device shows the same order. Ranks start at 1. */
export function rankRows<T extends Row>(rows: readonly T[]): (T & { rank: number })[] {
  return [...rows].sort((a, b) => b.xp - a.xp || (a.user_id < b.user_id ? -1 : 1)).map((r, i) => ({ ...r, rank: i + 1 }));
}

export type Move = "up" | "down" | "stay";
export function moveFor(rank: number, size: number, league: League, xp: number): Move {
  const z = zones(size, league);
  if (rank <= z.promote && xp >= MIN_PROMOTE_XP) return "up";
  if (league !== "bronze" && (xp <= 0 || rank > size - z.demote)) return "down";
  return "stay";
}

/** Next week's league from how last week ended. */
export function nextLeague(league: League, rank: number, size: number, xp: number): League {
  const i = LEAGUES.indexOf(league), m = moveFor(rank, size, league, xp);
  return LEAGUES[Math.max(0, Math.min(LEAGUES.length - 1, i + (m === "up" ? 1 : m === "down" ? -1 : 0)))];
}

/** The weekly XP to send: real, never negative, at most MAX_XP_PER_SYNC above what was sent, at most MAX_WEEKLY_XP. */
export function clampWeeklyXp(local: number, lastSent: number): number {
  const v = Math.max(0, Math.floor(local || 0));
  return Math.min(MAX_WEEKLY_XP, v, Math.max(0, lastSent) + MAX_XP_PER_SYNC);
}
