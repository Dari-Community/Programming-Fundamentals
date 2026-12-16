// Lessons finished while the cloud could not be reached. Progress itself is always saved on the device first; this
// list remembers each finished run until a cloud save has gone through, so a merge with an older cloud copy can never
// drop it (and never count it twice: everything here lifts values to at least what the run earned, it never adds twice).
import type { SyncedProgress } from "../store";
import { advanceStreak } from "./streak";

export interface QueuedRun {
  /** The run's session id (the same id the store uses to never count a finish twice). */
  id: string;
  /** The learner's local calendar day it was finished on (YYYY-MM-DD). */
  day: string;
  /** The path item it completed, if any. */
  item?: string;
  /** XP the run paid. */
  xp: number;
  /** When it was finished (ms). */
  at: number;
}

export const MAX_QUEUE = 200;

/** Add a run once (by id), oldest dropped past MAX_QUEUE. */
export function enqueueRun(queue: readonly QueuedRun[], run: QueuedRun, max = MAX_QUEUE): QueuedRun[] {
  if (queue.some((q) => q.id === run.id)) return [...queue];
  return [...queue, run].slice(-max);
}

/** Drop the runs a cloud save made at `savedAt` already contains. */
export const clearSynced = (queue: readonly QueuedRun[], savedAt: number) => queue.filter((q) => q.at > savedAt);

/**
 * Make sure merged progress still holds every queued run: its lesson is completed, its day's XP is at least what the
 * queued runs of that day paid, and the streak reaches its day. Idempotent: applying it twice changes nothing more.
 */
export function reconcile(p: SyncedProgress, queue: readonly QueuedRun[]): SyncedProgress {
  if (!queue.length) return p;
  const completed = new Set(p.completed);
  let changed = false;
  for (const q of queue) if (q.item && !completed.has(q.item)) { completed.add(q.item); changed = true; }

  const perDay = new Map<string, number>();
  for (const q of queue) perDay.set(q.day, (perDay.get(q.day) ?? 0) + Math.max(0, q.xp));
  const history = { ...p.history };
  let lifted = 0;
  for (const [day, xp] of perDay) {
    const have = history[day] ?? 0;
    if (have < xp) { history[day] = xp; lifted += xp - have; changed = true; }
  }

  let { streak, freezes, bestStreak, shieldDays } = p;
  const days = [...perDay.keys()].sort();
  for (const day of days) {
    if (streak.last && day <= streak.last) continue;
    const next = advanceStreak(streak, freezes, day);
    streak = next.streak; freezes = next.freezes;
    if (next.covered.length) shieldDays = [...shieldDays, ...next.covered].slice(-60);
    changed = true;
  }
  bestStreak = Math.max(bestStreak, streak.count);

  if (!changed) return p;
  const today = p.today.date && history[p.today.date] !== undefined ? { date: p.today.date, xp: Math.max(p.today.xp, history[p.today.date]) } : p.today;
  return { ...p, completed: [...completed], history, xp: p.xp + lifted, streak, freezes, bestStreak, shieldDays, today };
}
