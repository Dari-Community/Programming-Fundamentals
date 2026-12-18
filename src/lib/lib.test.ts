import { describe, expect, it } from "vitest";
import { norm, fd } from "./text";
import { isCorrect } from "./grading";
import { pathItems, isUnlocked, currentItemId, doneChecker, sectionUnlocked, jumpItem, findItem, examQuestions, JUMP_QUESTIONS, FINAL_QUESTIONS } from "./path";
import { getOutline, loadCourse, peekCourse } from "../content";

describe("answers", () => {
  it("ignores digit script, yeh/kaf forms and spacing", () => {
    expect(norm("  كتاب  ۱۲ ")).toBe(norm("کتاب 12"));
    expect(norm("می\u200cخواهم")).toBe(norm("می خواهم"));
    expect(fd(2026)).toBe("۲۰۲۶");
  });
  it("grades every question type", () => {
    expect(isCorrect({ type: "mcq", prompt: "?", options: ["a", "b"], answer: 1 }, "1")).toBe(true);
    expect(isCorrect({ type: "tf", prompt: "?", answer: false }, "false")).toBe(true);
    expect(isCorrect({ type: "fill", prompt: "?", answer: ["hello"] }, " Hello ")).toBe(true);
  });
});

describe("path", () => {
  it("builds lessons, review and exam for each unit and unlocks in order", async () => {
    for (const id of ["code", "en", "ds", "abc"] as const) {
      const c = await loadCourse(id, "fa");
      expect(pathItems(getOutline(id, "fa")).map((x) => x.id)).toEqual(pathItems(c).map((x) => x.id));
      const items = pathItems(c);
      const finals = c.sections.length > 1 ? c.sections.length : 0;
      expect(items.length).toBe(c.units.reduce((n, u) => n + u.lessons.length + 2, 0) + finals);
      const done = new Set([items[0].id]);
      expect(isUnlocked(items, items[1].id, (x) => done.has(x))).toBe(true);
      expect(isUnlocked(items, items[2].id, (x) => done.has(x))).toBe(false);
      expect(currentItemId(items, (x) => done.has(x))).toBe(items[1].id);
    }
  });
});

describe("sections", () => {
  it("every chapter has exactly three lessons and every section ends with its final exam", async () => {
    for (const id of ["code", "en", "ds"] as const) {
      const c = await loadCourse(id, "fa");
      for (const u of c.units) expect(u.lessons.length, u.id).toBe(3);
      const items = pathItems(c);
      c.sections.forEach((sec, si) => {
        const last = items.filter((it) => it.section === si).pop()!;
        expect(last.id).toBe(`final-${sec.id}`);
        expect(examQuestions(c, last).length).toBe(Math.min(FINAL_QUESTIONS, sec.units.length * 9));
      });
    }
  });
  it("locks a section until the one before it is finished, and a jump opens it", async () => {
    const c = await loadCourse("en", "fa");
    const items = pathItems(c);
    const none = doneChecker(items, []);
    expect(sectionUnlocked(items, 0, none)).toBe(true);
    expect(sectionUnlocked(items, 1, none)).toBe(false);
    const jump = jumpItem(c, items, 2, none)!;
    expect(jump.kind === "exam" && jump.scope).toBe("jump");
    const covers = jump.kind === "exam" ? jump.covers! : [];
    expect(covers).toEqual(items.filter((it) => it.section < 2).map((it) => it.id));
    expect(examQuestions(c, jump).length).toBe(JUMP_QUESTIONS);
    expect(examQuestions(c, jump).every((q) => q.id === undefined)).toBe(true); // failing a jump records nothing
    const after = doneChecker(items, covers);
    expect(sectionUnlocked(items, 2, after)).toBe(true);
    expect(currentItemId(items, after)).toBe(items.find((it) => it.section === 2)!.id);
    expect(findItem(c, items, jump.id, none)?.id).toBe(jump.id);
    // a jump from section 1 covers only what is not done yet
    const partial = doneChecker(items, items.filter((it) => it.section === 0).map((it) => it.id));
    const j2 = jumpItem(c, items, 2, partial)!;
    expect(j2.kind === "exam" && j2.covers!.every((id) => items.find((it) => it.id === id)!.section === 1)).toBe(true);
  });
  it("keeps learners where they were when chapters are restructured", async () => {
    const c = await loadCourse("en", "fa");
    const items = pathItems(c);
    const lesson = items.filter((it) => it.kind === "lesson")[10];
    const done = doneChecker(items, [lesson.id]);
    expect(items.slice(0, items.indexOf(lesson)).every((it) => done(it.id))).toBe(true);
    expect(currentItemId(items, done)).toBe(items[items.indexOf(lesson) + 1].id);
  });
});

describe("content loading", () => {
  it("loads each course and language lazily, once", async () => {
    expect(peekCourse("code", "ps")).toBeUndefined();
    const [a, b] = await Promise.all([loadCourse("code", "ps"), loadCourse("code", "ps")]);
    expect(a).toBe(b);
    expect(peekCourse("code", "ps")).toBe(a);
    for (const u of a.units) for (const id of u.lessons) expect(a.lessons[id], id).toBeDefined();
    expect(Object.keys(a.unitFiles).sort()).toEqual(a.units.map((u) => u.id).sort());
  });
});
