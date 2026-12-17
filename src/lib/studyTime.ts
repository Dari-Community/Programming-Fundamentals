// Time spent learning, per local day, for the learning calendar's heatmap.
//
// A clock counts while a lesson, practice, exam or review is open AND the app is visible AND the learner did something
// in the last minute (a tap, a key, a scroll). Hidden, backgrounded or idle time is never counted. The counted time is
// split at local midnight (DST-safe), added to `studyLog` in the synced progress every 30 seconds and whenever the
// app is hidden or the run closes. Two devices merge by taking the larger value per day, like the XP history.
import { addDays } from "./text";

/** Learning stops counting after this long without a tap, key or scroll. */
export const IDLE_MS = 60_000;
/** Days of study time kept. */
export const STUDY_DAYS = 400;
/** A day can never hold more than 24 hours. */
const MAX_DAY_SECONDS = 86_400;

/**
 * One day of learning: `s` seconds of active learning, `l` lessons/reviews/exams passed, and from finished runs `c`
 * correct answers out of `a` answered, with `u` correct answers per path item (`course:item`, for the weekly recap).
 */
export interface StudyDay { s: number; l: number; c?: number; a?: number; u?: Record<string, number> }
/** Path items kept per day in `u`. */
const MAX_ITEMS_PER_DAY = 24;
export type StudyLog = Record<string, StudyDay>;
/** The calendar day (YYYY-MM-DD) a moment falls on. */
export type DayOf = (ms: number) => string;

/** The device's own calendar day. */
export const localDay: DayOf = (ms) => new Date(ms).toLocaleDateString("en-CA");
/** The calendar day in a given IANA time zone (tests, and anywhere the zone must be explicit). */
export function dayIn(timeZone: string): DayOf {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
  return (ms) => f.format(ms);
}

/** Split the time span [a, b) into milliseconds per calendar day. Works in any zone, also across DST changes. */
export function splitByDay(a: number, b: number, dayOf: DayOf = localDay): Record<string, number> {
  const out: Record<string, number> = {};
  let s = a;
  while (s < b) {
    const d = dayOf(s);
    let e = b;
    if (dayOf(b - 1) !== d) {
      // The first millisecond of the next day: dayOf(lo) is d, dayOf(hi) is not.
      let lo = s, hi = b - 1;
      while (hi - lo > 1) { const m = Math.floor((lo + hi) / 2); if (dayOf(m) === d) lo = m; else hi = m; }
      e = hi;
    }
    out[d] = (out[d] ?? 0) + (e - s);
    s = e;
  }
  return out;
}

export interface StudyClock {
  /** A lesson/practice/exam/review opened or closed. */
  setStudying(on: boolean, t?: number): void;
  /** The app became visible or hidden (backgrounded, screen off, other tab). */
  setVisible(on: boolean, t?: number): void;
  /** The learner did something (tap, key, scroll). */
  activity(t?: number): void;
  /** Whether time is being counted right now (studying, visible, not idle). */
  counting(t?: number): boolean;
  /** Whole seconds counted per day since the last take; the remainder stays for the next take. */
  take(t?: number): Record<string, number>;
}

/** A pure clock: time comes from `now`, so tests drive it by hand. */
export function createStudyClock(opts: { now?: () => number; idleMs?: number; dayOf?: DayOf; visible?: boolean } = {}): StudyClock {
  const now = opts.now ?? Date.now, idle = opts.idleMs ?? IDLE_MS, dayOf = opts.dayOf ?? localDay;
  let studying = false, visible = opts.visible ?? true;
  let mark = 0, lastActive = 0;
  const pending: Record<string, number> = {};
  const on = () => studying && visible;
  // Count from `mark` to `t`, but never past a minute after the last activity.
  const accrue = (t: number) => {
    if (on()) {
      const end = Math.min(t, lastActive + idle);
      if (end > mark) for (const [d, ms] of Object.entries(splitByDay(mark, end, dayOf))) pending[d] = (pending[d] ?? 0) + ms;
    }
    mark = Math.max(mark, t);
  };
  const start = (t: number) => { mark = t; lastActive = t; };
  return {
    setStudying(v, t = now()) { accrue(t); const was = on(); studying = v; if (!was && on()) start(t); },
    setVisible(v, t = now()) { accrue(t); const was = on(); visible = v; if (!was && on()) start(t); },
    activity(t = now()) { accrue(t); lastActive = Math.max(lastActive, t); },
    counting(t = now()) { return on() && t - lastActive < idle; },
    take(t = now()) {
      accrue(t);
      const out: Record<string, number> = {};
      for (const [d, ms] of Object.entries(pending)) {
        const s = Math.floor(ms / 1000);
        if (s > 0) out[d] = s;
        pending[d] = ms - s * 1000;
        if (pending[d] === 0) delete pending[d];
      }
      return out;
    },
  };
}

/** Add seconds and finished runs to the log, dropping days older than STUDY_DAYS before `day`. */
export function addStudy(log: StudyLog | undefined, add: Record<string, Partial<StudyDay>>, day: string): StudyLog {
  const from = addDays(day, -STUDY_DAYS);
  const out: StudyLog = {};
  for (const [d, v] of Object.entries(log ?? {})) if (d >= from) out[d] = v;
  for (const [d, v] of Object.entries(add)) {
    if (d < from) continue;
    const cur = out[d] ?? { s: 0, l: 0 };
    out[d] = { ...cur, s: Math.min(MAX_DAY_SECONDS, cur.s + Math.max(0, Math.floor(v.s ?? 0))), l: cur.l + Math.max(0, Math.floor(v.l ?? 0)) };
  }
  return out;
}

/** A finished run (from the store's finishRun): counts its answers, its item and, when passed, one lesson. */
export function addRun(log: StudyLog | undefined, day: string,
  r: { kind: string; passed: boolean; correct: number; answered: number; itemId?: string; course: string }): StudyLog {
  const out = addStudy(log, { [day]: { l: r.passed && r.kind !== "practice" ? 1 : 0 } }, day);
  const cur = out[day];
  const correct = Math.max(0, Math.floor(r.correct || 0)), answered = Math.max(correct, Math.floor(r.answered || 0));
  const u = { ...(cur.u ?? {}) };
  if (r.itemId && correct > 0) {
    const k = `${r.course}:${r.itemId}`;
    if (k in u || Object.keys(u).length < MAX_ITEMS_PER_DAY) u[k] = (u[k] ?? 0) + correct;
  }
  out[day] = { ...cur, c: (cur.c ?? 0) + correct, a: (cur.a ?? 0) + answered, ...(Object.keys(u).length ? { u } : {}) };
  return out;
}

const mergeDay = (x: StudyDay, v: StudyDay): StudyDay => {
  const out: StudyDay = { s: Math.max(x.s, v.s), l: Math.max(x.l, v.l) };
  if (x.c != null || v.c != null) out.c = Math.max(x.c ?? 0, v.c ?? 0);
  if (x.a != null || v.a != null) out.a = Math.max(x.a ?? 0, v.a ?? 0);
  if (x.u || v.u) {
    const u = { ...(x.u ?? {}) };
    for (const [k, n] of Object.entries(v.u ?? {})) u[k] = Math.max(u[k] ?? 0, n);
    out.u = u;
  }
  return out;
};

/** Two devices' logs: the larger value per day (each device only ever adds). */
export function mergeStudy(a: StudyLog | undefined, b: StudyLog | undefined): StudyLog {
  const out: StudyLog = { ...(a ?? {}) };
  for (const [d, v] of Object.entries(b ?? {})) {
    const x = out[d];
    out[d] = x ? mergeDay(x, v) : v;
  }
  return Object.fromEntries(Object.entries(out).sort(([x], [y]) => (x < y ? 1 : -1)).slice(0, STUDY_DAYS));
}
