import type { Course } from "../content";

// The learning path: every unit is its lessons, then a review, then an exam.
export type PathItem =
  | { kind: "lesson"; id: string; unit: number; chapter: string; index: number; count: number }
  | { kind: "review" | "exam"; id: string; unit: number; chapter: string };

export function pathItems(course: Course): PathItem[] {
  const items: PathItem[] = [];
  course.units.forEach((u, unit) => {
    u.lessons.forEach((id, index) => items.push({ kind: "lesson", id, unit, chapter: u.id, index, count: u.lessons.length }));
    if (course.unitFiles[u.id]) {
      items.push({ kind: "review", id: `review-${u.id}`, unit, chapter: u.id });
      items.push({ kind: "exam", id: `exam-${u.id}`, unit, chapter: u.id });
    }
  });
  return items;
}

export const currentItemId = (items: PathItem[], done: (id: string) => boolean) => items.find((it) => !done(it.id))?.id ?? null;

export function isUnlocked(items: PathItem[], id: string, done: (id: string) => boolean) {
  const i = items.findIndex((it) => it.id === id);
  return i <= 0 || items.slice(0, i).every((it) => done(it.id));
}
