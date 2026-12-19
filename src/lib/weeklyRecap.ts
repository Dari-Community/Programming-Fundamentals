// The weekly recap: lessons, minutes, accuracy, the topic learned best and one goal for next week, for the lesson week
// Saturday to Friday. Shown on the home screen from Friday 17:00 (start of the Afghan weekend) until the end of Saturday.
import { addDays } from "./text";
import { levelOf } from "./levels";
import { satWeekStart } from "./heatmap";
import type { StudyLog } from "./studyTime";

export interface RecapSource { history?: Record<string, number>; studyLog?: StudyLog; xp?: number }
/** A topic: a unit of a course, with the correct answers given in it this week. */
export interface RecapTopic { key: string; course: string; unit: string; title?: string; correct: number }
export type RecapGoal =
  /** Learn `minutes` more than this week to reach `level`. */
  | { kind: "moreMinutes"; minutes: number; level: number }
  /** This week's pace already reaches `level` next week. */
  | { kind: "keepPace"; level: number }
  /** No time data to work with: learn on `days` days. */
  | { kind: "days"; days: number }
  /** Nothing learned this week: a gentle start. */
  | { kind: "start"; minutesPerDay: number };
export interface WeeklyRecap {
  weekStart: string; weekEnd: string;
  lessons: number; minutes: number; xp: number; activeDays: number;
  /** Correct / answered as a whole percent, or null when nothing was answered. */
  accuracy: number | null;
  topTopic: RecapTopic | null;
  goal: RecapGoal;
}
/** Maps a recorded `course:item` to its unit (and the unit's title), when the course is loaded. */
export type TopicOf = (course: string, itemId: string) => { unit: string; title?: string } | null;

const ymd = (date: Date | string) => (typeof date === "string" ? date.slice(0, 10) : date.toLocaleDateString("en-CA"));
/** Minutes are rounded up to this step in a goal. */
const STEP = 5;
/** A goal asks for at most this many extra minutes a week; beyond it, aiming for the level is not realistic. */
const MAX_EXTRA = 180;

/** The recap of the Saturday–Friday week that contains `date` (a Date in local time, or YYYY-MM-DD). */
export function getWeeklyRecap(date: Date | string, src: RecapSource, topicOf?: TopicOf): WeeklyRecap {
  const weekStart = satWeekStart(ymd(date)), weekEnd = addDays(weekStart, 6);
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  let lessons = 0, seconds = 0, xp = 0, correct = 0, answered = 0, activeDays = 0;
  const topics = new Map<string, RecapTopic>();
  for (const d of days) {
    const log = src.studyLog?.[d], dx = src.history?.[d] ?? 0;
    xp += dx; lessons += log?.l ?? 0; seconds += log?.s ?? 0; correct += log?.c ?? 0; answered += log?.a ?? 0;
    if (dx > 0 || (log?.l ?? 0) > 0 || (log?.s ?? 0) >= 60) activeDays++;
    for (const [k, n] of Object.entries(log?.u ?? {})) {
      const i = k.indexOf(":"), course = k.slice(0, i), item = k.slice(i + 1);
      const t = topicOf?.(course, item);
      const key = `${course}:${t?.unit ?? item}`;
      const cur = topics.get(key) ?? { key, course, unit: t?.unit ?? item, title: t?.title, correct: 0 };
      cur.correct += n;
      topics.set(key, cur);
    }
  }
  const topTopic = [...topics.values()].sort((a, b) => b.correct - a.correct || a.key.localeCompare(b.key))[0] ?? null;
  const minutes = Math.round(seconds / 60);
  return {
    weekStart, weekEnd, lessons, minutes, xp, activeDays,
    accuracy: answered > 0 ? Math.round((Math.min(correct, answered) / answered) * 100) : null,
    topTopic, goal: goalFor({ minutes, xp, activeDays, totalXp: src.xp ?? 0 }),
  };
}

/**
 * Next week's goal from this week's numbers: at this week's XP per minute, how many more minutes reach the next
 * level? Falls back to a day count when there is no time data, and to a gentle start after an empty week.
 */
export function goalFor(w: { minutes: number; xp: number; activeDays: number; totalXp: number }): RecapGoal {
  if (w.xp <= 0 && w.minutes <= 0) return { kind: "start", minutesPerDay: 10 };
  const lvl = levelOf(w.totalXp), next = lvl.level + 1;
  const toNext = lvl.need - lvl.into;
  if (w.minutes > 0 && w.xp > 0 && lvl.pct < 1) {
    if (w.xp >= toNext) return { kind: "keepPace", level: next };
    const extra = Math.ceil(((toNext - w.xp) / (w.xp / w.minutes)) / STEP) * STEP;
    if (extra <= MAX_EXTRA) return { kind: "moreMinutes", minutes: Math.max(STEP, extra), level: next };
    return { kind: "moreMinutes", minutes: Math.max(STEP, Math.min(60, Math.ceil(w.minutes * 0.25 / STEP) * STEP)), level: 0 };
  }
  return { kind: "days", days: Math.min(7, Math.max(3, w.activeDays + 1)) };
}

/** Which week's recap to show at `now` (local), or null outside Friday 17:00 – end of Saturday. */
export function recapWeekAt(now: Date): string | null {
  const day = now.getDay(), d = now.toLocaleDateString("en-CA");
  if (day === 5 && now.getHours() >= 17) return satWeekStart(d); // Friday evening: the week ending today
  if (day === 6) return addDays(d, -7); // Saturday: the week that ended yesterday
  return null;
}
