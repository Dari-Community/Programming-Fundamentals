// The lesson-end sequence as a small, pure state machine: which steps a finished run shows, the beats inside each
// step (the little moments that play one after another), and how timers, taps and the main button move through them.
// The screen (EndSequence.tsx) only renders `state` and dispatches; everything that decides "what shows when" is here
// so it can be tested without a browser.

/** results: the score screen. progress: XP flies into the level counter. streak: the daily flame lights up. */
export type Step = "results" | "progress" | "streak";

export interface SequenceInput {
  passed: boolean;
  /** XP this run earned (0 for a replay or practice that pays nothing). */
  xp: number;
  /** What the store decided about the streak for this run: the first lesson of the day grows it ("daily"), a milestone
   * day (7, 30, 100, 365…) shows the bigger version ("milestone"), anything else shows no streak step. */
  streakMoment: "daily" | "milestone" | null;
  /** A run the store had already counted (a double finish): only the results. */
  duplicate?: boolean;
}

/** The steps a finished run shows, in order. A failed run keeps the plain "try again" screen (no steps). */
export function stepsFor(run: SequenceInput): Step[] {
  if (!run.passed) return [];
  if (run.duplicate) return ["results"];
  const steps: Step[] = ["results"];
  if (run.xp > 0) steps.push("progress");
  if (run.streakMoment) steps.push("streak");
  return steps;
}

/** Streak milestones that get the extra bursts. */
export const STREAK_MILESTONES = [7, 30, 100, 365] as const;
export const isStreakMilestone = (days: number) => (STREAK_MILESTONES as readonly number[]).includes(days);

/** The beats of each step and how long each plays (ms) before the next starts. The last beat ("ready") waits for the button. */
export const BEATS = {
  results: [["enter", 650], ["tile1", 330], ["tile2", 330], ["tile3", 420], ["ready", 0]],
  progress: [["fly", 820], ["count", 700], ["fill", 820], ["line", 380], ["ready", 0]],
  streak: [["ember", 650], ["squash", 330], ["ignite", 650], ["roll", 620], ["label", 330], ["week", 450], ["stamp", 520], ["ready", 0]],
  milestone: [["ember", 650], ["squash", 330], ["ignite", 650], ["roll", 620], ["label", 330], ["week", 450], ["stamp", 520], ["burst", 760], ["ready", 0]],
} as const satisfies Record<string, readonly (readonly [string, number])[]>;

export type BeatTrack = keyof typeof BEATS;
export type Beat = (typeof BEATS)[BeatTrack][number][0];

export interface SequenceState {
  steps: Step[];
  /** Index into steps; steps.length once the sequence is over. */
  step: number;
  /** Index of the beat playing in the current step. */
  beat: number;
  /** Milestone days use the longer streak track. */
  milestone: boolean;
  /** Reduced motion: every step opens on its final beat. */
  instant: boolean;
}

export type SequenceAction =
  /** The current beat's timer ran out. */
  | { type: "tick" }
  /** A tap on the screen: skip the beat that is playing. */
  | { type: "skip" }
  /** The main button (or Enter / back): finish the step's beats if any are left, otherwise go to the next step. */
  | { type: "next" };

export function trackOf(s: Pick<SequenceState, "steps" | "step" | "milestone">): BeatTrack {
  const step = s.steps[s.step];
  return step === "streak" && s.milestone ? "milestone" : step ?? "results";
}
const lastBeat = (s: SequenceState) => BEATS[trackOf(s)].length - 1;

export function startSequence(steps: Step[], { milestone = false, instant = false } = {}): SequenceState {
  const s: SequenceState = { steps, step: 0, beat: 0, milestone, instant };
  return instant && steps.length ? { ...s, beat: lastBeat(s) } : s;
}

export const isDone = (s: SequenceState) => s.step >= s.steps.length;
export const currentStep = (s: SequenceState): Step | null => s.steps[s.step] ?? null;
export const beatName = (s: SequenceState): Beat | null => (isDone(s) ? null : BEATS[trackOf(s)][s.beat][0]);
export const isReady = (s: SequenceState) => !isDone(s) && s.beat >= lastBeat(s);
/** How long the current beat plays before the next one (0 = waits for the button, or the sequence is over). */
export const beatMs = (s: SequenceState) => (isDone(s) ? 0 : BEATS[trackOf(s)][s.beat][1]);
/** Has the step reached (or passed) the named beat? The screen shows each piece from its beat onwards. */
export function reached(s: SequenceState, name: Beat): boolean {
  if (isDone(s)) return true;
  const i = BEATS[trackOf(s)].findIndex(([b]) => b === name);
  return i >= 0 && s.beat >= i;
}

export function sequenceReducer(s: SequenceState, a: SequenceAction): SequenceState {
  if (isDone(s)) return s;
  const last = lastBeat(s);
  switch (a.type) {
    case "tick":
    case "skip":
      return s.beat < last ? { ...s, beat: s.beat + 1 } : s;
    case "next": {
      if (s.beat < last) return { ...s, beat: last };
      const next = { ...s, step: s.step + 1, beat: 0 };
      return next.instant && !isDone(next) ? { ...next, beat: lastBeat(next) } : next;
    }
  }
}

// ---------- the level counter ("24.6 → 24.7") ----------

/** A level and the share of the way to the next one as one number with a decimal: level 24, 60 % of the way = 24.6. */
export function levelValue(info: { level: number; pct: number }): number {
  return Math.floor((info.level + Math.min(0.999, Math.max(0, info.pct))) * 10) / 10;
}

// ---------- the week row ----------

/** The seven days (YYYY-MM-DD) of the week that holds `day`, Saturday first, as weeks are counted in Afghanistan. */
export function weekFromSaturday(day: string): string[] {
  const [y, m, d] = day.split("-").map(Number);
  const wd = new Date(y, m - 1, d).getDay(); // 0 = Sunday … 6 = Saturday
  const back = (wd + 1) % 7;
  return Array.from({ length: 7 }, (_, i) => new Date(y, m - 1, d - back + i).toLocaleDateString("en-CA"));
}
