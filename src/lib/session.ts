// The rules of a lesson session, kept free of React so they can be tested on their own.
import { XP } from "./config";
import { PASS_PERCENT } from "../i18n/ui";
import type { PathItem } from "./path";

export interface SessionStats { mistakes: number; answered: number; correct: number; started: number }

export const startStats = (now = Date.now()): SessionStats => ({ mistakes: 0, answered: 0, correct: 0, started: now });

/**
 * Count one answer. Energy is spent by the store (see lib/energy); here a wrong question is only
 * marked to be asked again at the end of the session (`retry`), like Duolingo. Exams never retry.
 */
export function recordAnswer(s: SessionStats, ok: boolean, opts: { exam?: boolean; question?: boolean } = {}): { stats: SessionStats; retry: boolean } {
  const stats = { ...s, answered: s.answered + 1 };
  if (ok) return { stats: { ...stats, correct: s.correct + 1 }, retry: false };
  stats.mistakes++;
  return { stats, retry: !opts.exam && !!opts.question };
}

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
