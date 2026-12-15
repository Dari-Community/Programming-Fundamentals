import { describe, expect, it } from "vitest";
import { norm, fd } from "./text";
import { isCorrect } from "./grading";
import { pathItems, isUnlocked, currentItemId } from "./path";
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
    for (const id of ["code", "en"] as const) {
      const c = await loadCourse(id, "fa");
      expect(pathItems(getOutline(id, "fa")).map((x) => x.id)).toEqual(pathItems(c).map((x) => x.id));
      const items = pathItems(c);
      expect(items.length).toBe(c.units.reduce((n, u) => n + u.lessons.length + 2, 0));
      const done = new Set([items[0].id]);
      expect(isUnlocked(items, items[1].id, (x) => done.has(x))).toBe(true);
      expect(isUnlocked(items, items[2].id, (x) => done.has(x))).toBe(false);
      expect(currentItemId(items, (x) => done.has(x))).toBe(items[1].id);
    }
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
