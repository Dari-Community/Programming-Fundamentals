// The learning calendar's heatmap: how green a day is (minutes learned), which days a shield saved, which were missed,
// and the month / 12-week grids. Pure functions; the drawing is in components/StreakCalendar.
import { addDays } from "./text";
import type { StudyLog } from "./studyTime";

/**
 * Minutes needed for each green level (1 to 5). Level 1 is any learning under 5 minutes, also a day with XP or a
 * finished lesson but no time recorded (days from before time was tracked). Daily goals are 5 to 20 minutes, so
 * meeting a goal lands on levels 2 to 3, and only long sessions reach 4 and 5.
 */
export const LEVEL_MINUTES = [0, 5, 15, 30, 60] as const;
export const LEVELS = LEVEL_MINUTES.length;
/** Below this many seconds, with no XP and no finished run, a day does not count as learned (a lesson opened and left). */
export const MIN_ACTIVE_SECONDS = 60;

/** The green level for seconds learned on a day that had activity: 1 to LEVELS. */
export function levelFor(seconds: number): number {
  const min = Math.max(0, seconds) / 60;
  let lvl = 1;
  for (let i = 1; i < LEVEL_MINUTES.length; i++) if (min >= LEVEL_MINUTES[i]) lvl = i + 1;
  return lvl;
}

export type DayState = "active" | "freeze" | "missed" | "pending" | "before" | "future";
export interface DayInfo { day: string; state: DayState; level: number; seconds: number; xp: number; lessons: number }
export interface HeatSource { history?: Record<string, number>; studyLog?: StudyLog; shieldDays?: readonly string[] }

/** The first day the learner has anything recorded (days before it are blank, not missed). */
export function firstDay(src: HeatSource, today: string): string {
  let first = today;
  for (const [d, xp] of Object.entries(src.history ?? {})) if (xp > 0 && d < first) first = d;
  for (const [d, v] of Object.entries(src.studyLog ?? {})) if ((v.s > 0 || v.l > 0) && d < first) first = d;
  for (const d of src.shieldDays ?? []) if (d && d < first) first = d;
  return first;
}

/** What one day shows: green by minutes, blue when a shield saved it, gray when missed, blank in the future. */
export function dayInfo(day: string, src: HeatSource, today: string, first = firstDay(src, today)): DayInfo {
  const xp = src.history?.[day] ?? 0;
  const log = src.studyLog?.[day];
  const seconds = log?.s ?? 0, lessons = log?.l ?? 0;
  const base = { day, seconds, xp, lessons, level: 0 };
  if (day > today) return { ...base, state: "future" };
  if (xp > 0 || lessons > 0 || seconds >= MIN_ACTIVE_SECONDS) return { ...base, state: "active", level: levelFor(seconds) };
  if (src.shieldDays?.includes(day)) return { ...base, state: "freeze" };
  if (day === today) return { ...base, state: "pending" };
  if (day < first) return { ...base, state: "before" };
  return { ...base, state: "missed" };
}

/** Day of the week, 0 = Sunday … 6 = Saturday, of a YYYY-MM-DD date (local calendar). */
export function weekday(day: string): number {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d).getDay();
}
/** Weeks start on Saturday (Afghan calendar convention). */
export const WEEK_START = 6;
/** The Saturday that starts the week of `day`. */
export const satWeekStart = (day: string) => addDays(day, -((weekday(day) - WEEK_START + 7) % 7));

/** A month (`YYYY-MM`) as week rows of 7 cells (Saturday first), null outside the month. */
export function monthWeeks(month: string): (string | null)[][] {
  const [y, m] = month.split("-").map(Number);
  const first = `${month}-01`;
  const len = new Date(y, m, 0).getDate();
  const lead = (weekday(first) - WEEK_START + 7) % 7;
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let i = 0; i < len; i++) cells.push(addDays(first, i));
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

/** The month `n` months after `month` (YYYY-MM). */
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  const x = new Date(y, m - 1 + n, 1);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}`;
}

/** Months the calendar can show, oldest first: from the learner's first month (at most 12 back) to this month. */
export function calendarMonths(first: string, today: string, max = 12): string[] {
  const now = today.slice(0, 7);
  let from = first.slice(0, 7) < now ? first.slice(0, 7) : now;
  if (from < addMonths(now, -(max - 1))) from = addMonths(now, -(max - 1));
  const out: string[] = [];
  for (let m = from; m <= now; m = addMonths(m, 1)) out.push(m);
  return out;
}

/** The last `weeks` weeks as columns of 7 days (Saturday first), oldest column first, ending with this week. */
export function lastWeeks(today: string, weeks = 12): string[][] {
  const start = addDays(satWeekStart(today), -7 * (weeks - 1));
  return Array.from({ length: weeks }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d)));
}

/** Totals for a set of days (the month header). */
export function totals(days: readonly DayInfo[]) {
  return days.reduce((t, d) => ({ active: t.active + (d.state === "active" ? 1 : 0), seconds: t.seconds + d.seconds, xp: t.xp + d.xp }), { active: 0, seconds: 0, xp: 0 });
}
