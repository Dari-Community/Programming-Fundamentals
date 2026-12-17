import type { CourseOutline, Course } from "../content";
import type { Question } from "../content/schema";
import { shapeExam, tierOf, TIER_RULES, unitExam } from "./curve";

// The learning path: every unit (chapter) is its lessons, then a review, then an exam. Every section
// (a level such as English A1) ends with a final exam over the whole section; the next section stays
// locked until it is passed. A "Jump here" exam (not on the path) covers every unfinished section before
// a locked one; passing it opens that section and marks everything it skipped as passed.
export type PathItem =
  | { kind: "lesson"; id: string; unit: number; chapter: string; section: number; index: number; count: number }
  | { kind: "review"; id: string; unit: number; chapter: string; section: number }
  | { kind: "exam"; id: string; unit: number; chapter: string; section: number; scope?: "final" | "jump"; covers?: string[]; units?: number[] };

export const FINAL_PREFIX = "final-";
export const JUMP_PREFIX = "jump-";
/** Questions in a section final exam and in a jump exam. */
export const FINAL_QUESTIONS = 12;
export const JUMP_QUESTIONS = 16;


// Works on an outline too: every unit has a review and an exam (the content tests check the files exist).
export function pathItems(course: CourseOutline & { unitFiles?: Course["unitFiles"] }): PathItem[] {
  const items: PathItem[] = [];
  const sections = course.sections?.length ? course.sections : [{ id: "all", units: course.units.map((_, i) => i) }];
  const multi = sections.length > 1;
  sections.forEach((sec, section) => {
    sec.units.forEach((unit) => {
      const u = course.units[unit];
      u.lessons.forEach((id, index) => items.push({ kind: "lesson", id, unit, chapter: u.id, section, index, count: u.lessons.length }));
      if (!course.unitFiles || course.unitFiles[u.id]) {
        items.push({ kind: "review", id: `review-${u.id}`, unit, chapter: u.id, section });
        items.push({ kind: "exam", id: `exam-${u.id}`, unit, chapter: u.id, section });
      }
    });
    // A course with one section needs no section final: its last unit exam already closes it.
    if (multi) {
      const last = sec.units[sec.units.length - 1];
      items.push({ kind: "exam", id: `${FINAL_PREFIX}${sec.id}`, unit: last, chapter: course.units[last].id, section, scope: "final", units: [...sec.units] });
    }
  });
  return items;
}

/**
 * Whether each path item counts as done. An item is done when it is in the completed list, or when a later
 * item on the path is: units restructured after a learner passed them (new reviews, new lessons inserted
 * before their position) never lock them out of where they already were.
 */
export function doneChecker(items: PathItem[], completed: Iterable<string>): (id: string) => boolean {
  const set = new Set(completed);
  let furthest = -1;
  items.forEach((it, i) => { if (set.has(it.id)) furthest = i; });
  const before = new Set(items.slice(0, Math.max(0, furthest)).map((it) => it.id));
  return (id: string) => set.has(id) || before.has(id);
}

export const currentItemId = (items: PathItem[], done: (id: string) => boolean) => items.find((it) => !done(it.id))?.id ?? null;

export function isUnlocked(items: PathItem[], id: string, done: (id: string) => boolean) {
  const i = items.findIndex((it) => it.id === id);
  return i <= 0 || items.slice(0, i).every((it) => done(it.id));
}

/** Whether a whole section is open (every item before it is done). */
export function sectionUnlocked(items: PathItem[], section: number, done: (id: string) => boolean) {
  const first = items.find((it) => it.section === section);
  return !first || isUnlocked(items, first.id, done);
}

/** The jump exam for a locked section: it covers every unfinished item in the sections before it. */
export function jumpItem(course: CourseOutline, items: PathItem[], targetSection: number, done: (id: string) => boolean): PathItem | null {
  const sec = course.sections?.[targetSection];
  if (!sec || targetSection === 0) return null;
  const covered = items.filter((it) => it.section < targetSection);
  const covers = covered.filter((it) => !done(it.id)).map((it) => it.id);
  if (!covers.length) return null;
  const units = [...new Set(covered.filter((it) => !done(it.id)).map((it) => it.unit))];
  const last = units[units.length - 1];
  return { kind: "exam", id: `${JUMP_PREFIX}${sec.id}`, unit: last, chapter: course.units[last].id, section: targetSection - 1, scope: "jump", covers, units };
}

/** Find a path item by id, including the jump exams that are not drawn on the path. */
export function findItem(course: CourseOutline, items: PathItem[], id: string, done: (id: string) => boolean): PathItem | null {
  const hit = items.find((it) => it.id === id);
  if (hit) return hit;
  if (!id.startsWith(JUMP_PREFIX)) return null;
  const target = course.sections?.findIndex((s) => `${JUMP_PREFIX}${s.id}` === id) ?? -1;
  return target > 0 ? jumpItem(course, items, target, done) : null;
}

/** Pick `n` items spread evenly over a list (keeps the order; stable, so a retry asks the same questions). */
function spread<T>(list: T[], n: number): T[] {
  if (list.length <= n) return list;
  return Array.from({ length: n }, (_, i) => list[Math.floor((i * list.length) / n)]);
}

/**
 * The questions of an exam. A unit exam asks its unit's questions (lib/curve: harder units mostly ask sentence and
 * text questions); a section final and a jump exam draw from the exams of every unit they cover, spread evenly so each
 * unit is tested, and keep the share of sentence questions the section's level asks for. Final-exam questions keep
 * their ids (mistakes come back in reviews); jump questions have none, so failing a jump changes nothing.
 */
export function examQuestions(course: Course, it: PathItem): { q: Question; id?: string }[] {
  if (it.kind !== "exam") return [];
  if (!it.scope) return unitExam(course, it.unit);
  const units = it.units ?? [it.unit];
  // Round-robin over the units so every unit gets at least one question before any unit gets a second.
  const perUnit = units.map((u) => unitExam(course, u));
  const pool: { q: Question; id?: string }[] = [];
  for (let round = 0; perUnit.some((qs) => qs.length > round); round++) for (const qs of perUnit) if (qs[round]) pool.push(qs[round]);
  const n = it.scope === "final" ? FINAL_QUESTIONS : JUMP_QUESTIONS;
  const share = TIER_RULES[tierOf(course, units[units.length - 1])].examShare;
  const picked = units.length >= n ? spread(perUnit.map((qs) => (share > 0 ? qs[qs.length - 1] : qs[0])).filter(Boolean), n) : shapeExam(pool, n, share);
  return it.scope === "jump" ? picked.map(({ q }) => ({ q })) : picked;
}
