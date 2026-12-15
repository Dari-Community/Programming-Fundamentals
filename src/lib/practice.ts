// Practice-hub sessions, built only from lessons the learner has finished.
import type { Course } from "../content";
import type { Question } from "../content/schema";
import type { Step } from "../exercises/common";
import { unitQuestions } from "./mistakes";
import { dueCards, difficultCards, type Deck } from "./srs";
import { phrasesOf, wordsOf, type Phrase } from "./exercises";
import { shuffle } from "./text";

export type PracticeMode = "mistakes" | "hard" | "flashcards" | "quick" | "listening" | "speaking";
export const PRACTICE_MODES: PracticeMode[] = ["mistakes", "hard", "flashcards", "quick", "listening", "speaking"];

interface State { completed: readonly string[]; srs: Deck; mistakes: readonly string[] }

export function courseQuestions(course: Course): Map<string, Question> {
  const all = new Map<string, Question>();
  course.units.forEach((_, u) => unitQuestions(course, u).forEach((q, id) => all.set(id, q)));
  return all;
}
const doneLessons = (course: Course, s: State) => course.units.flatMap((u) => u.lessons).filter((id) => s.completed.includes(id) && course.lessons[id]);
export const cardId = (course: Course, term: string) => `card:${course.id}:${term}`;

function concepts(course: Course, s: State) {
  const seen = new Set<string>();
  return doneLessons(course, s).flatMap((id) => course.lessons[id].concept).filter((c) => (seen.has(c.term) ? false : (seen.add(c.term), true)));
}
function phrases(course: Course, s: State): Phrase[] {
  const seen = new Set<string>();
  return doneLessons(course, s).flatMap((id) => phrasesOf(course.lessons[id])).filter((p) => { const n = wordsOf(p.text).length; return n >= 2 && n <= 9 && !seen.has(p.text) && !!seen.add(p.text); });
}

/** Ids of questions due for review in this course: spaced-repetition cards first, then older mistakes. */
export function dueQuestionIds(course: Course, s: State, day: string, limit = 10): string[] {
  const pool = courseQuestions(course);
  const due = dueCards(s.srs, day, 200).filter((id) => pool.has(id));
  const legacy = [...s.mistakes].reverse().filter((id) => pool.has(id) && !s.srs[id] && !due.includes(id));
  return [...due, ...legacy].slice(0, limit);
}

/** How many items each mode can offer right now (0 = nothing to practise). */
export function practiceCounts(course: Course, s: State, day: string, opts: { speech: boolean; speaking: boolean }): Record<PracticeMode, number> {
  const pool = courseQuestions(course);
  const english = !!course.speech;
  return {
    mistakes: dueQuestionIds(course, s, day, 99).length,
    hard: difficultCards(s.srs, 99).filter((id) => pool.has(id)).length,
    flashcards: concepts(course, s).length,
    quick: doneLessons(course, s).length ? Math.min(8, [...pool.keys()].filter((id) => doneLessons(course, s).some((l) => id.startsWith(`${l}#`))).length) : 0,
    listening: english && opts.speech ? phrases(course, s).length : 0,
    speaking: english && opts.speaking ? phrases(course, s).length : 0,
  };
}

export function buildPractice(mode: PracticeMode, course: Course, s: State, day: string): Step[] {
  const pool = courseQuestions(course);
  const q = (ids: string[]): Step[] => ids.map((id) => ({ kind: "question", q: pool.get(id)!, id }));
  switch (mode) {
    case "mistakes": return q(dueQuestionIds(course, s, day, 10));
    case "hard": return q(difficultCards(s.srs, 99).filter((id) => pool.has(id)).slice(0, 8));
    case "quick": {
      const done = doneLessons(course, s);
      return q(shuffle([...pool.keys()].filter((id) => done.some((l) => id.startsWith(`${l}#`)))).slice(0, 8));
    }
    case "flashcards": {
      const all = concepts(course, s);
      const due = new Set(dueCards(s.srs, day, 999));
      const fresh = all.filter((c) => !s.srs[cardId(course, c.term)]);
      const ordered = [...all.filter((c) => due.has(cardId(course, c.term))), ...shuffle(fresh)];
      return ordered.slice(0, 10).map((c) => ({ kind: "flash", id: cardId(course, c.term), front: c.term, back: `${c.emoji} ${c.meaning}`, english: !!course.speech }));
    }
    case "listening": return shuffle(phrases(course, s)).slice(0, 6).map((p, i) => ({ kind: "listen", id: `practice#listen${i}`, phrase: p }));
    case "speaking": return shuffle(phrases(course, s)).slice(0, 5).map((p, i) => ({ kind: "speak", id: `practice#speak${i}`, phrase: p }));
  }
}
