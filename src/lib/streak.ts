// Days in a row. Streak shields (freezes) each cover one missed day; one refills every FREEZE_EVERY streak days,
// and more can be bought in the shop (one at a time or three together).
import { addDays, daysBetween } from "./text";

export interface Streak { count: number; last: string }
/** Shields a learner can hold (the free refill plus shields bought in the shop). Room for a bundle of three. */
export const MAX_FREEZES = 5;
export const FREEZE_EVERY = 7;
/** Streak lengths that get a celebration and gems. */
export const STREAK_MILESTONES = [3, 7, 14, 30, 50, 100, 365] as const;
export const streakMilestoneGems = (n: number) => (n >= 365 ? 200 : n >= 100 ? 100 : n >= 50 ? 60 : n >= 30 ? 40 : n >= 14 ? 25 : n >= 7 ? 15 : 5);

/**
 * Move the streak to `day` (a YYYY-MM-DD date the learner finished something on).
 * Each missed day is covered by a shield while there are enough; `covered` lists the days the shields saved.
 */
export function advanceStreak(streak: Streak, freezes: number, day: string): { streak: Streak; freezes: number; usedFreeze: boolean; covered: string[] } {
  if (streak.last === day) return { streak, freezes, usedFreeze: false, covered: [] };
  const diff = streak.last ? daysBetween(streak.last, day) : Infinity;
  const missed = diff - 1;
  let count = 1, usedFreeze = false;
  const covered: string[] = [];
  if (diff === 1) count = streak.count + 1;
  else if (diff > 1 && Number.isFinite(diff) && missed <= freezes) {
    count = streak.count + 1; freezes -= missed; usedFreeze = true;
    for (let i = 1; i <= missed; i++) covered.push(addDays(streak.last, i));
  }
  if (count % FREEZE_EVERY === 0) freezes = Math.max(freezes, 1);
  return { streak: { count, last: day }, freezes: Math.min(MAX_FREEZES, Math.max(0, freezes)), usedFreeze, covered };
}

/** The streak as shown today: still alive after missed days while enough shields are ready to cover them. */
export function streakOn(streak: Streak, freezes: number, day: string): number {
  if (!streak.last) return 0;
  const diff = daysBetween(streak.last, day);
  return diff <= 1 || diff - 1 <= freezes ? streak.count : 0;
}

/** True when today's streak is only alive thanks to shields (yesterday was missed). */
export const freezeCovering = (streak: Streak, freezes: number, day: string) => {
  if (!streak.last || freezes <= 0) return false;
  const diff = daysBetween(streak.last, day);
  return diff >= 2 && diff - 1 <= freezes;
};

/** The milestone (if any) crossed when the streak went from `before` to `after`. */
export const crossedMilestone = (before: number, after: number) => [...STREAK_MILESTONES].reverse().find((m) => before < m && after >= m) ?? null;
