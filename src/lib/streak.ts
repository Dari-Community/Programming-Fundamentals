// Days in a row, with one streak freeze that covers a single missed day.
import { daysBetween } from "./text";

export interface Streak { count: number; last: string }
export const MAX_FREEZES = 1;
export const FREEZE_EVERY = 7;

/**
 * Move the streak to `day` (a YYYY-MM-DD date the learner finished something on).
 * One missed day is covered by a freeze if there is one; the freeze refills every FREEZE_EVERY streak days.
 */
export function advanceStreak(streak: Streak, freezes: number, day: string): { streak: Streak; freezes: number; usedFreeze: boolean } {
  if (streak.last === day) return { streak, freezes, usedFreeze: false };
  const diff = streak.last ? daysBetween(streak.last, day) : Infinity;
  let count = 1, usedFreeze = false;
  if (diff === 1) count = streak.count + 1;
  else if (diff === 2 && freezes > 0) { count = streak.count + 1; freezes--; usedFreeze = true; }
  if (count % FREEZE_EVERY === 0) freezes = MAX_FREEZES;
  return { streak: { count, last: day }, freezes: Math.min(MAX_FREEZES, Math.max(0, freezes)), usedFreeze };
}

/** The streak as shown today: still alive after one missed day while a freeze is ready to cover it. */
export function streakOn(streak: Streak, freezes: number, day: string): number {
  if (!streak.last) return 0;
  const diff = daysBetween(streak.last, day);
  return diff <= 1 || (diff === 2 && freezes > 0) ? streak.count : 0;
}

/** True when today's streak is only alive thanks to the freeze (yesterday was missed). */
export const freezeCovering = (streak: Streak, freezes: number, day: string) => !!streak.last && freezes > 0 && daysBetween(streak.last, day) === 2;
