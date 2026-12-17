// Questions the learner got wrong, so reviews can bring them back first.
import type { Course } from "../content";
import type { Question } from "../content/schema";
import { generatedQuestions } from "./curve";

export const MAX_MISTAKES = 200;

/** A stable id for a question: `<lesson id>#c` for the challenge, `<lesson id>#<n>` for practice, `<exam id>#<n>` for exams. */
export const questionId = (itemId: string, key: number | "c") => `${itemId}#${key}`;

/** Add (or move to the newest end) a wrong question; the oldest drop off past MAX_MISTAKES. */
export function addMistake(list: readonly string[], id: string): string[] {
  return [...list.filter((x) => x !== id), id].slice(-MAX_MISTAKES);
}

export function removeMistake(list: readonly string[], id: string): string[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list];
}

/** Every question of one unit (lessons, exam and the curve's sentence questions), by question id. */
export function unitQuestions(course: Course, unit: number): Map<string, Question> {
  const u = course.units[unit], out = new Map<string, Question>();
  for (const id of u.lessons) {
    const l = course.lessons[id];
    if (!l) continue;
    if (l.challenge) out.set(questionId(id, "c"), l.challenge);
    l.practice.forEach((q, i) => out.set(questionId(id, i), q));
  }
  course.unitFiles[u.id]?.exam.forEach((q, i) => out.set(questionId(`exam-${u.id}`, i), q));
  // Sentence and text questions the difficulty curve adds to harder units (lib/curve).
  for (const g of generatedQuestions(course, unit)) out.set(g.id, g.q);
  return out;
}

/** The unit's questions the learner got wrong, newest mistake first, at most `max`. */
export function reviewQuestions(course: Course, unit: number, mistakes: readonly string[], max = 5): { id: string; q: Question }[] {
  const pool = unitQuestions(course, unit);
  return [...mistakes].reverse().filter((id) => pool.has(id)).slice(0, max).map((id) => ({ id, q: pool.get(id)! }));
}
