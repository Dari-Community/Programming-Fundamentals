import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { CourseSchema, LessonSchema, UnitFileSchema, LANGS, type Lesson } from "./schema";
import { deriveExercises, oneSentence, wordsOf } from "../lib/exercises";

// Word-order items: every one shows what to build (its Dari or Pashto prompt), and holds one sentence with one
// valid order. The bank is only that sentence's words, never words borrowed from another phrase.
const root = join(__dirname, "../../content");
const read = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const opts = { english: true, speech: true, speaking: true };

for (const course of readdirSync(join(root, "courses"))) {
  const meta = CourseSchema.parse(read(join(root, "courses", course, "course.json")));
  describe(`word order: ${course}`, () => {
    for (const lang of LANGS) {
      it(`every derived word-order item has a prompt and one sentence (${lang})`, () => {
        for (const id of meta.units.flatMap((u) => u.lessons)) {
          const l = LessonSchema.parse(read(join(root, "courses", course, "lessons", id, `${lang}.json`)));
          for (const d of deriveExercises(id, l, opts)) {
            if (d.kind !== "arrange") continue;
            expect(d.phrase.meaning.trim(), `${id}/${lang}: missing prompt`).not.toBe("");
            expect(oneSentence(d.phrase.text), `${id}/${lang}: "${d.phrase.text}" is more than one sentence`).toBe(true);
            expect(d.extra, `${id}/${lang}: words from another sentence`).toEqual([]);
            expect(d.words.join(" ")).toBe(wordsOf(d.phrase.text).join(" "));
          }
        }
      });
      it(`every unit-review order item has a prompt (${lang})`, () => {
        for (const u of meta.units) {
          const r = UnitFileSchema.parse(read(join(root, "courses", course, "units", u.id, `${lang}.json`))).review;
          expect(r.orderTitle.trim(), `${u.id}/${lang}: missing prompt`).not.toBe("");
          expect(r.order.length).toBeGreaterThanOrEqual(2);
          if (course === "en") expect(oneSentence(r.order.join(" ")), `${u.id}/${lang}: ${r.order.join(" ")}`).toBe(true);
          else expect(new Set(r.order).size, `${u.id}/${lang}: repeated step makes two valid orders`).toBe(r.order.length);
        }
      });
    }
  });
}

describe("word-order guards", () => {
  const lesson = (phrases: { text: string; meaning: string }[]) =>
    ({ title: "t", duration: 1, lead: "", concept: [], sections: [{ title: "s", body: "", phrases }], practice: [] }) as unknown as Lesson;
  it("skips a phrase with no prompt instead of showing a bare bank", () => {
    const d = deriveExercises("x", lesson([{ text: "Thank you very much.", meaning: " " }]), opts);
    expect(d.some((x) => x.kind === "arrange")).toBe(false);
  });
  it("never builds a word-order item from two sentences", () => {
    const d = deriveExercises("x", lesson([{ text: "The plan is cheap. Moreover, it is fast.", meaning: "م" }]), opts);
    expect(d.some((x) => x.kind === "arrange")).toBe(false);
  });
  it("knows abbreviations are not sentence ends", () => {
    expect(oneSentence("Dear Mr. Karimi,")).toBe(true);
    expect(oneSentence("Good morning, teacher.")).toBe(true);
    expect(oneSentence("Hi. Thank you.")).toBe(false);
  });
});
