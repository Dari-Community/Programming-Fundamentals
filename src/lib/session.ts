// The rules of a lesson session, kept free of React so they can be tested on their own.
import { MAX_HEARTS, XP } from "./config";
import { PASS_PERCENT } from "../i18n/ui";
import type { PathItem } from "./path";

export interface SessionStats { hearts: number; mistakes: number; answered: number; correct: number; started: number }

export const startStats = (now = Date.now(), hearts: number = MAX_HEARTS): SessionStats => ({ hearts, mistakes: 0, answered: 0, correct: 0, started: now });

/** Give back one heart (combo reward or a refill), never above `max`. */
export const regainHeart = (s: SessionStats, max: number, n = 1): SessionStats => ({ ...s, hearts: Math.min(max, s.hearts + n) });

/**
 * Count one answer. A wrong answer costs a heart (not in exams), and a wrong question is asked
 * again at the end of the session (`retry`), like Duolingo.
 */
export function recordAnswer(s: SessionStats, ok: boolean, opts: { exam?: boolean; question?: boolean } = {}): { stats: SessionStats; retry: boolean } {
  const stats = { ...s, answered: s.answered + 1 };
  if (ok) return { stats: { ...stats, correct: s.correct + 1 }, retry: false };
  stats.mistakes++;
  if (opts.exam) return { stats, retry: false };
  return { stats: { ...stats, hearts: Math.max(0, s.hearts - 1) }, retry: !!opts.question };
}

/** With no hearts left the session ends at the next step. */
export const outOfHearts = (s: SessionStats) => s.hearts <= 0;

export interface Outcome { passed: boolean; accuracy: number; earned: number; extra: string[] }

/** What finishing a session earns: XP (less for a replay), exams need PASS_PERCENT, a clean review opens its unit, a jump opens its section. */
export function sessionOutcome(it: PathItem, s: SessionStats, opts: { alreadyDone: boolean; unitLessons: string[] }): Outcome {
  const accuracy = s.answered ? Math.round((s.correct / s.answered) * 100) : 100;
  const passed = it.kind !== "exam" || accuracy >= PASS_PERCENT;
  if (!passed) return { passed, accuracy, earned: 0, extra: [] };
  const earned = opts.alreadyDone ? XP.replay : XP[it.kind];
  // A clean review opens its unit's lessons; a passed jump exam marks everything it skipped as passed.
  const extra = it.kind === "review" && s.mistakes <= 2 ? opts.unitLessons : it.kind === "exam" && it.covers ? it.covers : [];
  return { passed, accuracy, earned, extra };
}
