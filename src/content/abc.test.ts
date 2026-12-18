// The children's alphabet course: all 26 letters, each with its big and small form, its sound and three picture
// words in Dari and Pashto; short items only (no sentences); and a final unit that covers the whole alphabet.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CourseSchema, LANGS, type Lesson, type Question, type UnitFile } from "./schema";

const root = join(__dirname, "../../content/courses/abc");
const read = <T,>(p: string): T => JSON.parse(readFileSync(p, "utf8"));
const meta = CourseSchema.parse(read(join(root, "course.json")));
const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const lessons = (lang: string) => meta.units.flatMap((u) => u.lessons.map((id) => read<Lesson>(join(root, "lessons", id, `${lang}.json`))));
const questions = (l: Lesson): Question[] => [...(l.challenge ? [l.challenge] : []), ...l.practice];
const letterIn = (q: Question) => [q.prompt, q.speak ?? "", ...(q.type === "mcq" ? [q.options[q.answer]] : [])].join(" ");

describe("children's alphabet course", () => {
  it("is read aloud in English and has five letter units and a final unit", () => {
    expect(meta.speech).toBe("en-US");
    expect(meta.units.map((u) => u.id)).toEqual(["abc-1", "abc-2", "abc-3", "abc-4", "abc-5", "abc-final"]);
    expect(meta.sections?.map((s) => s.level.fa)).toEqual(["Pre-A1"]);
  });

  for (const lang of LANGS) {
    it(`teaches every letter big and small, with three picture words (${lang})`, () => {
      const sections = lessons(lang).flatMap((l) => l.sections);
      for (const x of ABC) {
        const s = sections.find((sec) => sec.title === `${x} ${x.toLowerCase()}`);
        expect(s, x).toBeDefined();
        expect(s!.text, x).toContain(x.toLowerCase());
        const words = (s!.phrases ?? []).slice(1);
        expect(words.length, x).toBeGreaterThanOrEqual(3);
        for (const w of words) {
          // the picture (emoji) and the word's meaning in Dari or Pashto
          expect(w.meaning, `${x}: ${w.text}`).toMatch(/\p{Extended_Pictographic}|\u20E3/u);
          expect(w.meaning, `${x}: ${w.text}`).toMatch(/[\u0600-\u06FF]/);
          if (x === "X") expect(w.text.toLowerCase(), w.text).toContain("x");
          else expect(w.text.toLowerCase().startsWith(x.toLowerCase()), w.text).toBe(true);
        }
      }
    });

    it(`uses words and letters only, never sentences (${lang})`, () => {
      for (const l of lessons(lang)) {
        for (const p of l.sections.flatMap((s) => s.phrases ?? [])) expect(p.text.split(/\s+/).length, p.text).toBeLessThanOrEqual(3);
        for (const q of questions(l)) {
          if (q.speak) expect(q.speak.split(/\s+/).length, q.speak).toBeLessThanOrEqual(3);
          if (q.type === "mcq") for (const o of q.options) expect(o.split(/\s+/).length, o).toBeLessThanOrEqual(3);
          if (q.type === "fill") expect(q.answer.every((a) => /^[a-z]$/.test(a)), q.prompt).toBe(true);
        }
      }
    });

    it(`the final unit covers all 26 letters (${lang})`, () => {
      const final = meta.units.find((u) => u.id === "abc-final")!;
      const ls = final.lessons.map((id) => read<Lesson>(join(root, "lessons", id, `${lang}.json`)));
      const exam = read<UnitFile>(join(root, "units", "abc-final", `${lang}.json`)).exam;
      const text = [...ls.flatMap(questions), ...exam].map(letterIn).join(" ");
      for (const x of ABC) expect(text.includes(x) || text.includes(`«${x.toLowerCase()}»`), x).toBe(true);
    });

    it(`each unit review puts its letters in alphabet order (${lang})`, () => {
      for (const u of meta.units) {
        const order = read<UnitFile>(join(root, "units", u.id, `${lang}.json`)).review.order;
        expect(order.join(""), u.id).toBe([...order].sort().join(""));
        expect(ABC.join("")).toContain(order.join(""));
      }
    });
  }
});
