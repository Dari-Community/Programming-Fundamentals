// The derived exercises and practice sessions must stay true to the real course content.
import { describe, expect, it } from "vitest";
import { loadCourse } from "../content";
import { deriveExercises, arrangementCorrect, phrasesOf, plain, sameSentence } from "./exercises";
import { buildPractice, practiceCounts, courseQuestions, dueQuestionIds } from "./practice";
import { recordInDeck } from "./srs";

describe("derived exercises over every real lesson", () => {
  for (const id of ["en", "code", "dsa"] as const) for (const lang of ["fa", "ps"] as const) {
    it(`${id}/${lang}: pairs are unique and English steps come from the lesson's phrases`, async () => {
      const c = await loadCourse(id, lang);
      for (const [lessonId, lesson] of Object.entries(c.lessons)) {
        const d = deriveExercises(lessonId, lesson, { english: !!c.speech, speech: true, speaking: true });
        const texts = phrasesOf(lesson).map((p) => p.text);
        for (const x of d) {
          if (x.kind === "pairs") {
            expect(new Set(x.pairs.map((p) => plain(p[0]))).size).toBe(x.pairs.length);
            expect(new Set(x.pairs.map((p) => plain(p[1]))).size).toBe(x.pairs.length);
          } else {
            expect(id).toBe("en");
            expect(texts).toContain(x.phrase.text);
            if (x.kind === "arrange") {
              expect(arrangementCorrect(x.words, x.phrase.text)).toBe(true);
              for (const w of x.extra) expect(x.words.map(plain)).not.toContain(plain(w));
            } else expect(sameSentence(x.phrase.text, x.phrase.text).ok).toBe(true);
          }
        }
      }
    });
  }
});

describe("practice sessions", () => {
  it("use only finished lessons and due cards", async () => {
    const c = await loadCourse("en", "fa");
    const none = { completed: [], srs: {}, mistakes: [] };
    expect(Object.values(practiceCounts(c, none, "2026-12-15", { speech: true, speaking: true })).every((n) => n === 0)).toBe(true);
    const first = c.units[0].lessons[0];
    let srs = recordInDeck({}, `${first}#0`, false, "2026-12-15");
    srs = recordInDeck(srs, "not-a-question", false, "2026-12-15");
    const s = { completed: [first], srs, mistakes: [] };
    const counts = practiceCounts(c, s, "2026-12-15", { speech: true, speaking: false });
    expect(counts.mistakes).toBe(1);
    expect(counts.speaking).toBe(0);
    expect(counts.flashcards).toBeGreaterThan(0);
    expect(dueQuestionIds(c, s, "2026-12-15")).toEqual([`${first}#0`]);
    const quick = buildPractice("quick", c, s, "2026-12-15");
    const pool = courseQuestions(c);
    for (const step of quick) { expect(step.kind).toBe("question"); if (step.kind === "question") expect(step.id?.startsWith(`${first}#`)).toBe(true); }
    expect(pool.size).toBeGreaterThan(100);
    const cards = buildPractice("flashcards", c, s, "2026-12-15");
    expect(cards.every((x) => x.kind === "flash")).toBe(true);
  });
});
