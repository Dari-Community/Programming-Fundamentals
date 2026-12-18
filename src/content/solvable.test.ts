// Every exercise in every course must be answerable: match boards where each tile has exactly one partner,
// multiple-choice questions with a valid answer and distinct options, fill-ins with real answers.
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { LANGS, type Lesson, type Question, type UnitFile } from "./schema";
import { deriveExercises, isSolvable, plain, solvablePairs } from "../lib/exercises";
import { STROKES } from "../lib/strokes";

const root = join(__dirname, "../../content/courses");
const read = <T,>(p: string): T => JSON.parse(readFileSync(p, "utf8"));
const key = (s: string) => plain(s).replace(/\u200c/g, " ");

function checkQuestion(q: Question, where: string) {
  if (q.type === "mcq") {
    expect(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length, `${where}: answer index`).toBe(true);
    expect(q.options.every((o) => o.trim().length > 0), `${where}: empty option`).toBe(true);
    expect(new Set(q.options.map((o) => o.trim().toLowerCase())).size, `${where}: repeated option ${JSON.stringify(q.options)}`).toBe(q.options.length);
  } else if (q.type === "fill") {
    expect(q.answer.length > 0 && q.answer.every((a) => a.trim().length > 0), `${where}: fill answer`).toBe(true);
  } else if (q.type === "trace") {
    expect(STROKES[q.letter]?.length, `${where}: strokes for ${q.letter}`).toBeGreaterThan(0);
  } else expect(typeof q.answer, `${where}: true/false answer`).toBe("boolean");
}

function checkBoard(pairs: readonly (readonly [string, string])[], where: string) {
  expect(isSolvable(pairs), `${where}: unsolvable board ${JSON.stringify(pairs)}`).toBe(true);
  // each left tile has exactly one right partner on the board, and the other way round
  for (const [a, b] of pairs) {
    expect(pairs.filter(([x]) => key(x) === key(a)).length, `${where}: ${a}`).toBe(1);
    expect(pairs.filter(([, y]) => key(y) === key(b)).length, `${where}: ${b}`).toBe(1);
  }
}

describe("solvablePairs", () => {
  it("drops empty, repeated and two-sided tiles", () => {
    expect(solvablePairs([["a", "1"], ["b", "1"], ["c", ""], ["d", "d"], ["1", "e"], ["f", "2"]])).toEqual([["a", "1"], ["f", "2"]]);
    expect(isSolvable([["a", "1"], ["b", "2"]])).toBe(true);
    expect(isSolvable([["a", "1"], ["A", "2"]])).toBe(false);
    expect(isSolvable([["a", "1"]])).toBe(false);
  });
});

for (const course of readdirSync(root)) {
  describe(`every exercise in ${course} can be answered`, () => {
    const meta = read<{ units: { id: string; lessons: string[] }[]; speech?: string }>(join(root, course, "course.json"));
    for (const lang of LANGS) {
      it(`unit reviews and exams (${lang})`, () => {
        for (const u of meta.units) {
          const f = read<UnitFile>(join(root, course, "units", u.id, `${lang}.json`));
          checkBoard(f.review.pairs, `${course}/${u.id}/${lang} review`);
          expect(f.review.order.every((x) => x.trim().length > 0)).toBe(true);
          f.exam.forEach((q, i) => checkQuestion(q, `${course}/${u.id}/${lang} exam ${i}`));
        }
      });
      it(`lessons: questions and match-the-pairs (${lang})`, () => {
        for (const id of meta.units.flatMap((u) => u.lessons)) {
          const l = read<Lesson>(join(root, course, "lessons", id, `${lang}.json`));
          l.practice.forEach((q, i) => checkQuestion(q, `${course}/${id}/${lang} practice ${i}`));
          if (l.challenge) checkQuestion(l.challenge, `${course}/${id}/${lang} challenge`);
          // the concept list itself must already be a clean board, so nothing silently disappears from the lesson
          if (l.concept.length >= 2) checkBoard(l.concept.map((c) => [c.term, c.meaning] as const), `${course}/${id}/${lang} concepts`);
          for (const d of deriveExercises(id, l, { english: !!meta.speech, speech: true, speaking: true }))
            if (d.kind === "pairs") checkBoard(d.pairs, `${course}/${id}/${lang} pairs`);
        }
      });
    }
  });
}
