// Streak care beyond the daily count: the "your shield saved your streak" sheet, and Streak Repair.
//
// Neither changes how a normal streak day is counted (lib/streak.ts does that). Days are the learner's local
// calendar days (YYYY-MM-DD from lib/text `today()`), the same days the streak itself uses, so a repair window never
// depends on the hour or on a time zone: "two days" is the day the streak broke and the day after.
//
// Streak Repair: when a streak of 2+ days broke (missed days with no shield left to cover them), the learner is offered,
// once per break, two quick review questions. Answering both on the day the streak broke or the day after (about 48 h)
// gives the old streak back exactly. One repair per break, never two breaks at once (only the latest break can be
// repaired), and at most one repair every REPAIR_COOLDOWN_DAYS days, so it cannot be farmed into an endless streak.
import { addDays, daysBetween } from "./text";
import type { Streak } from "./streak";

/** Days a broken streak can be repaired: the day it broke and the next one. */
export const REPAIR_WINDOW_DAYS = 2;
/** At most one repair in this many days. */
export const REPAIR_COOLDOWN_DAYS = 14;
/** Shortest streak worth repairing. */
export const REPAIR_MIN_STREAK = 2;
/** Questions in a repair. */
export const REPAIR_QUESTIONS = 2;

/** A streak that broke, as it was just before breaking. `key` (its last day) names the break. */
export interface StreakBreak {
  /** The broken streak's last active day; also the break's id. */
  key: string;
  /** Its length. */
  count: number;
  /** Shields held when it broke (they were not enough). */
  freezes: number;
}
/** A repair done: which break, the streak it gave back, and the day (local) it was done. */
export interface StreakRepair { key: string; count: number; day: string }

/** The first day the streak showed 0 (missed more days than the shields could cover). */
export const breakDayOf = (b: StreakBreak) => addDays(b.key, Math.max(0, b.freezes) + 2);
/** The last day a break can be repaired. */
export const repairUntil = (b: StreakBreak) => addDays(breakDayOf(b), REPAIR_WINDOW_DAYS - 1);

/** The day the current streak run started (its first active day). */
export const chainStart = (s: Streak) => (s.last ? addDays(s.last, -(Math.max(1, s.count) - 1)) : "");

/**
 * The latest break, if any: the current streak itself when it has just broken (nothing done since), or the break
 * recorded when a lesson restarted the count at 1 (`recorded`), as long as the current run started after it.
 */
export function latestBreak(streak: Streak, freezes: number, day: string, recorded: StreakBreak | null | undefined): StreakBreak | null {
  if (streak.last && streak.count > 0) {
    const diff = daysBetween(streak.last, day);
    if (diff >= 2 && diff - 1 > freezes) return { key: streak.last, count: streak.count, freezes };
  }
  if (recorded?.key && streak.last && chainStart(streak) > recorded.key) return recorded;
  return null;
}

/** Why a repair is not possible right now, or null when it is. */
export type RepairBlock = "none" | "short" | "early" | "expired" | "done" | "cooldown";
export function repairBlock(b: StreakBreak | null, repairs: readonly StreakRepair[], day: string): RepairBlock | null {
  if (!b) return "none";
  if (b.count < REPAIR_MIN_STREAK) return "short";
  if (day < breakDayOf(b)) return "early";
  if (day > repairUntil(b)) return "expired";
  if (repairs.some((r) => r.key === b.key)) return "done";
  if (repairs.some((r) => r.day > addDays(day, -REPAIR_COOLDOWN_DAYS) && r.day <= day)) return "cooldown";
  return null;
}

/**
 * The streak after repairing break `b` on `day`. Nothing done since the break: the old streak comes back as if
 * yesterday was active (so today's lesson continues it as usual). Already started again since: the new run is
 * joined to the old one (old count + new count).
 */
export function repairedStreak(current: Streak, b: StreakBreak, day: string): Streak {
  if (!current.last || current.last === b.key) return { count: b.count, last: addDays(day, -1) };
  if (chainStart(current) > b.key) return { count: b.count + current.count, last: current.last };
  return current;
}

/**
 * Merging: a copy that has not seen repair `r` (made on another device) gets it applied, when its streak is still
 * the broken one or a run that started after the break and no later than the day after the repair.
 */
export function applyRepair(current: Streak, r: StreakRepair): Streak {
  if (current.last === r.key) return { count: r.count, last: later(current.last, addDays(r.day, -1)) };
  const start = chainStart(current);
  if (start > r.key && start <= addDays(r.day, 1)) return { count: r.count + current.count, last: current.last };
  return current;
}
const later = (a: string, b: string) => (a > b ? a : b);

/** Union of two repair lists by break, oldest first (kept short: only recent ones matter). */
export function mergeRepairs(a: readonly StreakRepair[] = [], b: readonly StreakRepair[] = []): StreakRepair[] {
  const out = new Map<string, StreakRepair>();
  for (const r of [...a, ...b]) { const x = out.get(r.key); if (!x || r.day < x.day) out.set(r.key, r); }
  return [...out.values()].sort((x, y) => (x.key < y.key ? -1 : 1)).slice(-20);
}

// ---- The shield sheet ----

/**
 * The latest day a shield covered (or is covering right now, before the next lesson uses it), if it is recent:
 * yesterday or the day before. Older saves are never announced.
 */
export function latestShieldDay(streak: Streak, freezes: number, shieldDays: readonly string[], day: string): string | null {
  let latest = "";
  if (streak.last && freezes > 0) {
    const diff = daysBetween(streak.last, day);
    if (diff >= 2 && diff - 1 <= freezes) latest = addDays(day, -1);
  }
  for (const d of shieldDays) if (d > latest && d < day) latest = d;
  return latest && latest >= addDays(day, -2) ? latest : null;
}

/** The shield sheet to show now (the streak length it saved), or null. `seen` is the last shield day already shown. */
export function shieldNotice(streak: Streak, freezes: number, shieldDays: readonly string[], seen: string, day: string): { day: string; count: number } | null {
  const d = latestShieldDay(streak, freezes, shieldDays, day);
  if (!d || d <= (seen ?? "") || streak.count <= 0) return null;
  return { day: d, count: streak.count };
}
