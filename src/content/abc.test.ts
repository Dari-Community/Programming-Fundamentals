// The children's alphabet course (under 6): one letter per lesson, met big and small with one picture word, then only
// taps (2 choices, 3 at most) and finger tracing whose help goes down from full help to none. Nothing to read, type
// or translate, letters that look or sound alike kept apart until the end, and every step stays at letter level.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CourseSchema, LANGS, LessonSchema, UnitFileSchema, type Question } from "./schema";
import { loadCourse } from "./index";
import { lessonExercises, sizeOfStep, tierOf } from "../lib/curve";
import { STROKES } from "../lib/strokes";
import { BIG_CHOICE } from "../exercises/Question";

const root = join(__dirname, "../../content/courses/abc");
const read = <T,>(p: string): T => JSON.parse(readFileSync(p, "utf8"));
const meta = CourseSchema.parse(read(join(root, "course.json")));
const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const lesson = (id: string, lang: string) => LessonSchema.parse(read(join(root, "lessons", id, `${lang}.json`)));
const unitFile = (id: string, lang: string) => UnitFileSchema.parse(read(join(root, "units", id, `${lang}.json`)));
const letterUnits = meta.units.filter((u) => u.id !== "abc-final");
const letterLessons = letterUnits.flatMap((u) => u.lessons.filter((l) => !l.endsWith("-play")));
const LOOK_ALIKE = ["bdpq", "BDPR", "mnhu", "MNW", "ijl", "EF"];
const words = (s: string) => s.trim().split(/\s+/).length;
const isTrace = (q: Question): q is Extract<Question, { type: "trace" }> => q.type === "trace";

describe("children's alphabet course", () => {
  it("is read aloud in English: six units of four or five letters and a final unit over the whole alphabet", () => {
    expect(meta.speech).toBe("en-US");
    expect(meta.units.map((u) => u.id)).toEqual(["abc-1", "abc-2", "abc-3", "abc-4", "abc-5", "abc-6", "abc-final"]);
    expect(meta.sections?.map((s) => s.level.fa)).toEqual(["Pre-A1"]);
    for (const u of letterUnits) {
      const letters = u.lessons.filter((l) => !l.endsWith("-play"));
      expect(letters.length, u.id).toBeGreaterThanOrEqual(4);
      expect(letters.length, u.id).toBeLessThanOrEqual(5);
      expect(u.lessons.at(-1), u.id).toBe(`${u.id}-play`);
    }
    expect(letterLessons).toEqual(ABC.map((x) => `abc-${x.toLowerCase()}`));
  });

  for (const lang of LANGS) {
    it(`meets each letter once, big then small, with one picture word that starts with it (${lang})`, () => {
      for (const x of ABC) {
        const l = lesson(`abc-${x.toLowerCase()}`, lang);
        expect(l.sections.length, x).toBe(1);
        const m = l.sections[0].letter!;
        expect(m, x).toBeDefined();
        expect([m.upper, m.lower], x).toEqual([x, x.toLowerCase()]);
        expect(m.emoji, x).toMatch(/\p{Extended_Pictographic}/u);
        expect(words(m.word), x).toBe(1);
        if (x === "X") expect(m.word, x).toContain("x");
        else expect(m.word.startsWith(x.toLowerCase()), m.word).toBe(true);
        expect(words(l.sections[0].text), x).toBeLessThanOrEqual(8);
        expect(l.concept, x).toEqual([]); // no word lists, so no word-meaning match board
      }
    });

    it(`keeps every letter lesson short: meet, listen, trace, picture, small letter (${lang})`, () => {
      for (const id of letterLessons) {
        const l = lesson(id, lang), x = id.slice(4).toUpperCase(), p = l.practice;
        expect(1 + p.length, id).toBeGreaterThanOrEqual(5);
        expect(1 + p.length, id).toBeLessThanOrEqual(8);
        // the first exercise: hear the letter and tap it
        expect(p[0].type === "mcq" && p[0].speak === x && p[0].options[p[0].answer] === x, id).toBe(true);
        // big letter work comes before anything small
        const firstSmall = p.findIndex((q) => (isTrace(q) && q.letter === x.toLowerCase()) || (q.type === "mcq" && q.options.includes(x.toLowerCase())));
        const firstBigTrace = p.findIndex((q) => isTrace(q) && q.letter === x);
        expect(firstBigTrace, id).toBeGreaterThanOrEqual(0);
        expect(firstSmall, id).toBeGreaterThan(firstBigTrace);
        // a picture to tap: two pictures, no words
        const pic = p.find((q) => q.type === "mcq" && q.options.every((o) => /\p{Extended_Pictographic}/u.test(o)));
        expect(pic, id).toBeDefined();
      }
    });

    it(`asks nothing to read, type or translate: only taps on letters and pictures, and tracing (${lang})`, () => {
      const all: [string, Question][] = [];
      for (const u of meta.units) {
        for (const id of u.lessons) lesson(id, lang).practice.forEach((q) => all.push([id, q]));
        unitFile(u.id, lang).exam.forEach((q) => all.push([`exam-${u.id}`, q]));
      }
      for (const [where, q] of all) {
        expect(["mcq", "trace"], where).toContain(q.type);
        expect(words(q.prompt), `${where}: ${q.prompt}`).toBeLessThanOrEqual(6);
        expect(q.prompt, where).toMatch(/\p{Extended_Pictographic}/u); // an icon next to every instruction
        expect(q.speak, `${where}: something to hear`).toBeTruthy();
        if (q.type === "mcq") {
          expect(q.options.length, where).toBeGreaterThanOrEqual(2);
          expect(q.options.length, where).toBeLessThanOrEqual(3);
          for (const o of q.options) expect(BIG_CHOICE.test(o), `${where}: ${o}`).toBe(true);
          expect(q.passage, where).toBeUndefined();
        }
      }
    });

    it(`starts with two choices and never offers look-alike letters together before the final unit (${lang})`, () => {
      meta.units.forEach((u, ui) => {
        for (const id of u.lessons) for (const q of lesson(id, lang).practice) {
          if (q.type !== "mcq") continue;
          if (ui < 3) expect(q.options.length, id).toBe(2);
          if (u.id === "abc-final") continue;
          for (const g of LOOK_ALIKE) expect(q.options.filter((o) => g.includes(o)).length, `${id}: ${q.options}`).toBeLessThanOrEqual(1);
        }
      });
    });

    it(`traces every letter, big and small, at least three times with less help each time (${lang})`, () => {
      const order = meta.units.flatMap((u) => u.lessons); // the order of the path
      const levels = new Map<string, number[]>();
      for (const id of order) for (const q of lesson(id, lang).practice) if (isTrace(q)) levels.set(q.letter, [...(levels.get(q.letter) ?? []), q.level]);
      for (const x of [...ABC, ...ABC.map((y) => y.toLowerCase())]) {
        const ls = levels.get(x) ?? [];
        expect(STROKES[x], x).toBeDefined();
        expect(ls.length, `${x}: ${ls}`).toBeGreaterThanOrEqual(3);
        expect(ls, x).toEqual([...ls].sort());
        expect(new Set(ls), x).toEqual(new Set([1, 2, 3]));
      }
      // in each letter lesson: full help, then some help, for the big and then the small letter
      for (const id of letterLessons) {
        const x = id.slice(4).toUpperCase();
        const t = lesson(id, lang).practice.filter(isTrace).map((q) => `${q.letter}${q.level}`);
        expect(t, id).toEqual([`${x}1`, `${x}2`, `${x.toLowerCase()}1`, `${x.toLowerCase()}2`]);
      }
    });

    it(`writes without help in each unit's play lesson and all through the final unit (${lang})`, () => {
      for (const u of letterUnits) {
        const traces = lesson(`${u.id}-play`, lang).practice.filter(isTrace);
        const letters = u.lessons.filter((l) => !l.endsWith("-play")).map((l) => l.slice(4).toUpperCase());
        expect(traces.map((q) => q.letter), u.id).toEqual(letters);
        for (const q of traces) expect(q.level, u.id).toBe(3);
      }
      const final = meta.units.find((u) => u.id === "abc-final")!;
      const traces = final.lessons.flatMap((id) => lesson(id, lang).practice.filter(isTrace));
      for (const q of traces) expect(q.level).toBe(3);
      expect(traces.map((q) => q.letter).sort().join("")).toBe(ABC.join("").toLowerCase());
    });

    it(`keeps reviews and exams short and gentle (${lang})`, () => {
      for (const u of meta.units) {
        const f = unitFile(u.id, lang);
        expect(f.exam.length, u.id).toBeLessThanOrEqual(8);
        expect(f.review.order.length, u.id).toBeLessThanOrEqual(4);
        expect(ABC.join("")).toContain(f.review.order.join(""));
        for (const [letter, pic] of f.review.pairs) { expect(letter).toMatch(/^[A-Z]$/); expect(pic).toMatch(/\p{Extended_Pictographic}/u); }
      }
    });
  }

  it("stays at letter level on the difficulty curve: only taps and tracing, nothing derived or generated", async () => {
    for (const lang of LANGS) {
      const c = await loadCourse("abc", lang);
      c.units.forEach((u, i) => {
        expect(tierOf(c, i), u.id).toBe(0);
        u.lessons.forEach((id, k) => {
          for (const o of [{ speech: true, speaking: true }, { speech: false, speaking: false }]) {
            const steps = lessonExercises(c, id, i, k, o);
            expect(steps.length, id).toBe(c.lessons[id].practice.length);
            for (const s of steps) {
              expect(s.kind, id).toBe("question");
              expect(sizeOfStep(s), id).toBe("word");
            }
          }
        });
      });
    }
  });
});
