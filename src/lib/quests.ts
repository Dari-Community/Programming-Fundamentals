// Daily quests and weekly challenges, picked by date (the same for everyone on that day) and driven by real activity.
import type { CourseId } from "../content/schema";
import { hash } from "./text";

export type Metric = "lessons" | "xp" | "correct" | "words" | "combo" | "code" | "ds" | "perfect" | "days";
export interface Quest { id: string; metric: Metric; target: number; xp: number; gems: number; only?: CourseId[] }

export const DAILY_POOL: readonly Quest[] = [
  { id: "d-lessons2", metric: "lessons", target: 2, xp: 10, gems: 5 },
  { id: "d-lessons3", metric: "lessons", target: 3, xp: 15, gems: 8 },
  { id: "d-xp50", metric: "xp", target: 50, xp: 10, gems: 5 },
  { id: "d-xp100", metric: "xp", target: 100, xp: 15, gems: 10 },
  { id: "d-correct10", metric: "correct", target: 10, xp: 10, gems: 5 },
  { id: "d-correct20", metric: "correct", target: 20, xp: 15, gems: 8 },
  { id: "d-words10", metric: "words", target: 10, xp: 10, gems: 6, only: ["en"] },
  { id: "d-combo5", metric: "combo", target: 5, xp: 10, gems: 6 },
  { id: "d-combo10", metric: "combo", target: 10, xp: 15, gems: 10 },
  { id: "d-code1", metric: "code", target: 1, xp: 10, gems: 5, only: ["code"] },
  { id: "d-ds1", metric: "ds", target: 1, xp: 10, gems: 5, only: ["ds"] },
  { id: "d-ds2", metric: "ds", target: 2, xp: 15, gems: 8, only: ["ds"] },
  { id: "d-perfect1", metric: "perfect", target: 1, xp: 10, gems: 6 },
];
export const WEEKLY_POOL: readonly Quest[] = [
  { id: "w-lessons15", metric: "lessons", target: 15, xp: 50, gems: 30 },
  { id: "w-xp400", metric: "xp", target: 400, xp: 50, gems: 30 },
  { id: "w-days5", metric: "days", target: 5, xp: 60, gems: 35 },
  { id: "w-perfect5", metric: "perfect", target: 5, xp: 50, gems: 30 },
  { id: "w-combo15", metric: "combo", target: 15, xp: 40, gems: 25 },
  { id: "w-correct100", metric: "correct", target: 100, xp: 50, gems: 30 },
];
export const DAILY_COUNT = 3;
export const WEEKLY_COUNT = 2;

/** Pick `n` quests with different metrics, the same on every device for this key (a date or week). */
export function pickQuests(pool: readonly Quest[], key: string, course: CourseId, n: number): string[] {
  const fit = pool.filter((q) => !q.only || q.only.includes(course));
  const ranked = [...fit].sort((a, b) => hash(`${key}:${a.id}`) - hash(`${key}:${b.id}`));
  const out: Quest[] = [];
  for (const q of ranked) if (out.length < n && !out.some((x) => x.metric === q.metric)) out.push(q);
  return out.map((q) => q.id);
}

/** Today's quests fit for this course: a quest only for another course (picked before the learner switched)
 *  is swapped for a fitting one, unless it was already claimed. */
export function fitQuests(pool: readonly Quest[], ids: readonly string[], claimed: readonly string[], key: string, course: CourseId, n: number): string[] {
  const wrong = (id: string) => { const q = questById(id); return !!q?.only && !q.only.includes(course) && !claimed.includes(id); };
  if (!ids.some(wrong)) return [...ids];
  const keep = ids.filter((id) => !wrong(id));
  const metrics = new Set(keep.map((id) => questById(id)?.metric));
  const fresh = pickQuests(pool.filter((q) => !metrics.has(q.metric) && !keep.includes(q.id)), key, course, n - keep.length);
  return [...keep, ...fresh];
}

export const questById = (id: string) => DAILY_POOL.find((q) => q.id === id) ?? WEEKLY_POOL.find((q) => q.id === id);

export type Counters = Partial<Record<Metric, number>>;
export interface QuestView { quest: Quest; value: number; done: boolean; claimed: boolean; pct: number }

export function questViews(ids: readonly string[], counters: Counters, claimed: readonly string[]): QuestView[] {
  return ids.map(questById).filter((q): q is Quest => !!q).map((quest) => {
    const value = Math.min(quest.target, Math.max(0, counters[quest.metric] ?? 0));
    return { quest, value, done: value >= quest.target, claimed: claimed.includes(quest.id), pct: value / quest.target };
  });
}

/** Can this quest be claimed now? Only when it is one of today's (or this week's), finished, and not yet claimed. */
export function canClaim(id: string, ids: readonly string[], counters: Counters, claimed: readonly string[]): boolean {
  const q = questById(id);
  return !!q && ids.includes(id) && !claimed.includes(id) && (counters[q.metric] ?? 0) >= q.target;
}
