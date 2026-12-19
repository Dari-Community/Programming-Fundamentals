// The two questions of a Streak Repair: quick and beginner-safe. Only multiple-choice and true/false questions (no
// typing, no lesson challenges), taken from lessons the learner has finished, earliest lessons first; one may be a past mistake. The pick
// depends only on the break, so closing and reopening the repair never deals easier questions.
import type { Course } from "../content";
import type { Question } from "../content/schema";
import { courseQuestions } from "./practice";
import { REPAIR_QUESTIONS } from "./streakRepair";

export interface RepairQuestion { id: string; q: Question }

const quick = (q: Question) => q.type === "tf" || q.type === "mcq";
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

export function repairQuestions(course: Course, completed: readonly string[], mistakes: readonly string[], seed: string, n = REPAIR_QUESTIONS): RepairQuestion[] {
  const pool = courseQuestions(course);
  const lessons = course.units.flatMap((u) => u.lessons);
  const done = lessons.filter((id) => completed.includes(id));
  // Finished lessons, earliest first; a learner with none here (another course) gets the first lesson's questions.
  const from = done.length ? done : lessons.slice(0, 1);
  const byLesson = (ids: string[]) => ids.flatMap((l) => [...pool.entries()].filter(([id, q]) => id.startsWith(`${l}#`) && !id.endsWith("#c") && quick(q)));
  const easy = byLesson(from.slice(0, 8));
  const pickFrom = <T,>(list: T[], salt: string) => (list.length ? list[hash(seed + salt) % list.length] : undefined);
  const out: RepairQuestion[] = [];
  // One past mistake (still a quick type) when there is one, from the finished lessons.
  const missed = byLesson(from).filter(([id]) => mistakes.includes(id));
  const m = pickFrom(missed, ":m");
  if (m) out.push({ id: m[0], q: m[1] });
  for (let k = 0; out.length < n && k < easy.length * 2; k++) {
    const e = pickFrom(easy, `:${k}`);
    if (e && !out.some((x) => x.id === e[0])) out.push({ id: e[0], q: e[1] });
  }
  // Very short pools: take what is there in order.
  for (const [id, q] of easy) if (out.length < n && !out.some((x) => x.id === id)) out.push({ id, q });
  return out.slice(0, n);
}
