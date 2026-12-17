import { describe, expect, it } from "vitest";
import { upcomingItems, buildPack, OFFLINE_LESSONS, OFFLINE_MAX_ITEMS } from "./offline";
import { pathItems, doneChecker, type PathItem } from "./path";
import { loadCourse } from "../content";

const lesson = (id: string, unit = 0): PathItem => ({ kind: "lesson", id, unit, chapter: `u${unit}`, section: 0, index: 0, count: 3 });
const review = (unit: number): PathItem => ({ kind: "review", id: `review-u${unit}`, unit, chapter: `u${unit}`, section: 0 });
const exam = (unit: number): PathItem => ({ kind: "exam", id: `exam-u${unit}`, unit, chapter: `u${unit}`, section: 0 });

describe("offline lessons: which ones to keep ready", () => {
  const items: PathItem[] = [lesson("a"), lesson("b"), lesson("c"), review(0), exam(0), lesson("d", 1), lesson("e", 1), lesson("f", 1), review(1), exam(1), lesson("g", 2), lesson("h", 2)];

  it("starts at the learner's current item and keeps the next lessons with the reviews and exams between them", () => {
    const done = doneChecker(items, ["a", "b"]);
    const up = upcomingItems(items, done, 5).map((it) => it.id);
    expect(up[0]).toBe("c");
    expect(up).toEqual(["c", "review-u0", "exam-u0", "d", "e", "f", "review-u1", "exam-u1", "g"]);
    expect(up.filter((id) => /^[a-h]$/.test(id))).toHaveLength(5);
  });
  it("never includes finished items, and stops at the end of the course", () => {
    const done = doneChecker(items, ["a", "b", "c", "review-u0", "exam-u0", "d", "e", "f", "review-u1", "exam-u1"]);
    expect(upcomingItems(items, done).map((it) => it.id)).toEqual(["g", "h"]);
    const all = doneChecker(items, items.map((it) => it.id));
    expect(upcomingItems(items, all)).toEqual([]);
  });
  it("caps the number of items", () => {
    const many = Array.from({ length: 40 }, (_, i) => (i % 2 ? review(i) : lesson(`l${i}`, i)));
    const up = upcomingItems(many, doneChecker(many, []), 30, OFFLINE_MAX_ITEMS);
    expect(up).toHaveLength(OFFLINE_MAX_ITEMS);
  });
  it("saves real lessons (and the unit files reviews and exams need) for a new learner", async () => {
    const course = await loadCourse("code", "fa");
    const pack = buildPack(course, "fa", [], 123);
    const lessonIds = pack.items.filter((id) => course.lessons[id]);
    expect(lessonIds.length).toBeGreaterThanOrEqual(Math.min(OFFLINE_LESSONS, 5));
    for (const id of lessonIds) expect(pack.lessons[id]).toBe(course.lessons[id]);
    expect(pack.items[0]).toBe(pathItems(course)[0].id);
    for (const id of pack.items.filter((x) => x.startsWith("exam-") || x.startsWith("review-"))) {
      expect(pack.unitFiles[id.replace(/^(exam|review)-/, "")]).toBeDefined();
    }
    expect(JSON.parse(JSON.stringify(pack))).toEqual(pack); // storable as plain data
  });
});

describe("offline lessons: storage cap", () => {
  it("drops items from the end until the saved copy fits, keeping the first", async () => {
    const { trimPack } = await import("./offline");
    const big = "x".repeat(1000);
    const lessons = Object.fromEntries(["a", "b", "c", "d"].map((id) => [id, { title: big } as never]));
    const p = { course: "code" as const, lang: "fa" as const, savedAt: 1, items: ["a", "b", "c", "d"], lessons, unitFiles: {} };
    const t = trimPack(p, 2500);
    expect(t.items).toEqual(["a", "b"]);
    expect(Object.keys(t.lessons)).toEqual(["a", "b"]);
    expect(trimPack(p, 10).items).toEqual(["a"]);
    expect(trimPack(p, 1e9)).toBe(p);
  });
});
