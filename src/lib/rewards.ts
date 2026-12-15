// What a finished session pays. Pure: the store applies the result once per session id.
import { XP } from "./config";
import { MAX_COMBO_BONUS } from "./combo";

export const BONUS = {
  /** No mistakes at all, first completion only. */
  perfect: 5,
  /** Passing a unit's exam the first time (the unit is complete). */
  unit: 20,
  /** A practice-hub session. */
  practice: 10,
} as const;
/** Practice sessions that pay XP each day (more are welcome, they just do not pay). */
export const PRACTICE_SESSIONS_PER_DAY = 3;

export type RunKind = "lesson" | "review" | "exam" | "practice";
export interface RewardInput {
  kind: RunKind;
  passed: boolean;
  /** The item was not completed before this run. */
  firstTime: boolean;
  /** A replay of this item already paid XP today. */
  replayPaidToday?: boolean;
  /** Practice sessions already paid today. */
  practicePaidToday?: number;
  mistakes: number;
  answered: number;
  /** Combo bonus collected during the session (before the cap). */
  comboBonus: number;
  /** This run completed its unit (first exam pass). */
  unitComplete?: boolean;
}
export interface Rewards { base: number; perfect: number; combo: number; unit: number; total: number; perfectRun: boolean }

export function computeRewards(r: RewardInput): Rewards {
  const none: Rewards = { base: 0, perfect: 0, combo: 0, unit: 0, total: 0, perfectRun: false };
  if (!r.passed) return none;
  const perfectRun = r.answered > 0 && r.mistakes === 0;
  if (r.kind === "practice") {
    const base = (r.practicePaidToday ?? 0) < PRACTICE_SESSIONS_PER_DAY ? BONUS.practice : 0;
    return { ...none, base, total: base, perfectRun };
  }
  if (!r.firstTime) {
    const base = r.replayPaidToday ? 0 : XP.replay;
    return { ...none, base, total: base, perfectRun };
  }
  const base = XP[r.kind];
  const perfect = perfectRun ? BONUS.perfect : 0;
  const combo = Math.max(0, Math.min(MAX_COMBO_BONUS, Math.floor(r.comboBonus)));
  const unit = r.unitComplete ? BONUS.unit : 0;
  return { base, perfect, combo, unit, total: base + perfect + combo + unit, perfectRun };
}
