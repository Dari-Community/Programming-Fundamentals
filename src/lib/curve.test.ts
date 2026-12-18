// The difficulty curve: harder units have the material they need, every generated item can be answered,
// the top tier is mostly sentences and short texts, and difficulty only rises through a course.
import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { loadCourse } from "../content";
import { LANGS, UnitMoreSchema } from "../content/schema";
import { atLeastSentence, changedSlot, lessonExercises, sizeOfStep, tierOf, unitExam, unitGenerated, sentenceShare, GAP } from "./curve";
import { isCorrect } from "./grading";
import { deriveExercises, wordsOf } from "./exercises";
import { questionId } from "./mistakes";
import { examQuestions, pathItems } from "./path";
import type { Step } from "../exercises/common";
import type { Course } from "../content";

const root = join(__dirname, "../../content/courses");
const COURSES = ["en", "code", "ds"] as const;

/** The lesson exercises as they were before the curve (0.11.3), to check that beginners get exactly the same. */
function before(c: Course, lessonId: string, o: { speech: boolean; speaking: boolean }): Step[] {
  const lesson = c.lessons[lessonId], steps: Step[] = [];
  if (lesson.challenge) steps.push({ kind: "question", q: lesson.challenge, id: questionId(lessonId, "c") });
  const derived = deriveExercises(lessonId, lesson, { english: !!c.speech, speech: o.speech, speaking: o.speaking });
  const pairs = derived.find((d) => d.kind === "pairs");
  if (pairs) steps.push(pairs);
  const practice: Step[] = lesson.practice.map((q, i) => ({ kind: "question", q, id: questionId(lessonId, i) }));
  const half = Math.ceil(practice.length / 2);
  steps.push(...practice.slice(0, half));
  for (const d of derived) if (d.kind === "arrange" || d.kind === "listen") steps.push(d);
  steps.push(...practice.slice(half));
  for (const d of derived) if (d.kind === "speak") steps.push(d);
  return steps;
}
const isGenerated = (s: Step) => ("id" in s && typeof s.id === "string" && s.id.includes("~")) || s.kind === "reorder"
  || (s.kind === "question" && !s.id?.includes("#") && (!!s.q.passage || !!s.q.sentence || !!s.q.quote)) || (s.kind === "arrange" && s.extra.length > 0);

describe("beginners stay easy (tiers 0 and 1)", { timeout: 60_000 }, () => {
  for (const id of [...COURSES, "abc"] as const) for (const lang of LANGS) {
    it(`${id} (${lang}): lessons and exams are exactly as before, with nothing generated`, async () => {
      const c = await loadCourse(id, lang);
      const easy = c.units.map((_, i) => i).filter((i) => tierOf(c, i) <= 1);
      expect(easy.length).toBeGreaterThan(0);
      for (const o of [{ speech: true, speaking: true }, { speech: false, speaking: false }])
        for (const i of easy) c.units[i].lessons.forEach((l, k) => {
          const now = lessonExercises(c, l, i, k, o);
          expect(now, `${id}/${l}`).toEqual(before(c, l, o));
          expect(now.filter(isGenerated), `${id}/${l}`).toEqual([]);
        });
      for (const i of easy) {
        const u = c.units[i];
        const old = (c.unitFiles[u.id]?.exam ?? []).map((q, n) => ({ q, id: questionId(`exam-${u.id}`, n) }));
        expect(unitExam(c, i), `${id}/${u.id} exam`).toEqual(old);
        expect(unitGenerated(c, i).questions.length + unitGenerated(c, i).steps.length, `${id}/${u.id}`).toBe(0);
      }
      // Section finals of beginner sections draw only on the units' own exam questions.
      const items = pathItems(c);
      for (const it of items) if (it.kind === "exam" && it.scope === "final" && (it.units ?? []).every((u) => tierOf(c, u) <= 1))
        for (const x of examQuestions(c, it)) expect(x.id?.includes("~"), it.id).toBeFalsy();
    });
  }
  it("English: A1 and the first A2 section are tiers 0–1; texts from B2; typed sentences and reordering only at C1", async () => {
    const c = await loadCourse("en", "fa");
    for (const s of c.sections) for (const u of s.units) {
      const t = tierOf(c, u), uid = c.units[u].id;
      if (s.level === "A1") expect(t, uid).toBe(0);
      if (s.level === "B1") expect(t, uid).toBe(2);
      if (s.level === "B2") expect(t, uid).toBe(3);
      if (s.level === "C1") expect(t, uid).toBe(4);
      const g = unitGenerated(c, u);
      if (s.level !== "B2" && s.level !== "C1") expect(g.questions.some((q) => !!q.q.passage), uid).toBe(false);
      if (s.level !== "C1") {
        expect(g.questions.some((q) => !!q.q.sentence), uid).toBe(false);
        expect(g.steps.some((x) => x.kind === "reorder"), uid).toBe(false);
      }
    }
    expect(tierOf(c, c.sections.find((s) => s.level === "A2")!.units[0])).toBe(1);
  });
});

describe("children's alphabet (Pre-A1)", () => {
  it("every unit stays at words: tier 0, nothing generated, the unit's own exams", async () => {
    for (const lang of LANGS) {
      const c = await loadCourse("abc", lang);
      c.units.forEach((u, i) => {
        expect(tierOf(c, i), u.id).toBe(0);
        expect(unitGenerated(c, i).questions.length + unitGenerated(c, i).steps.length, u.id).toBe(0);
      });
    }
  });
});

describe("difficulty curve", { timeout: 60_000 }, () => {
  for (const id of COURSES) {
    it(`${id}: tier starts at 0, rises steadily unit by unit and reaches the top`, async () => {
      const c = await loadCourse(id, "fa");
      const tiers = c.units.map((_, u) => tierOf(c, u));
      expect(tiers[0]).toBe(0);
      expect(Math.max(...tiers)).toBe(4);
      tiers.forEach((t, i) => { if (i) expect(t - tiers[i - 1], `${id} unit ${c.units[i].id}`).toBeGreaterThanOrEqual(0); });
      tiers.forEach((t, i) => { if (i) expect(t - tiers[i - 1], `${id} unit ${c.units[i].id}`).toBeLessThanOrEqual(1); });
    });

    it(`${id}: every unit from tier 2 has a valid more.json`, async () => {
      const c = await loadCourse(id, "fa");
      c.units.forEach((u, i) => {
        if (tierOf(c, i) < 2) return;
        const p = join(root, id, "units", u.id, "more.json");
        expect(existsSync(p), `${id}/${u.id} more.json`).toBe(true);
        const raw = JSON.parse(readFileSync(p, "utf8"));
        const parsed = UnitMoreSchema.safeParse(raw);
        expect(parsed.success, `${id}/${u.id}: ${parsed.success ? "" : parsed.error.message}`).toBe(true);
        const m = parsed.data!;
        expect((m.sentences?.length ?? 0) >= 2, `${id}/${u.id} sentences`).toBe(true);
        expect(!!m.reading, `${id}/${u.id} reading`).toBe(true);
        // English: each wrong version changes exactly one word, the same one, so the gap item can be built.
        if (id === "en") for (const s of m.sentences ?? []) {
          const text = s.text as string;
          const slots = (s.wrong as string[]).map((w) => changedSlot(text, w));
          expect(slots.every((x) => x >= 0 && x === slots[0]), `${id}/${u.id}: ${text}`).toBe(true);
        }
      });
    });

    for (const lang of LANGS) {
      it(`${id} (${lang}): every generated question can be answered`, async () => {
        const c = await loadCourse(id, lang);
        c.units.forEach((u, i) => {
          const { questions, steps } = unitGenerated(c, i);
          if (tierOf(c, i) >= 2) expect(questions.length, `${id}/${u.id}`).toBeGreaterThan(0);
          const ids = new Set<string>();
          for (const g of questions) {
            const where = `${id}/${u.id}/${lang} ${g.id}`;
            expect(ids.has(g.id), `${where} repeated id`).toBe(false);
            ids.add(g.id);
            const q = g.q;
            expect(q.prompt.trim().length > 0, where).toBe(true);
            if (q.type === "mcq") {
              expect(q.options.length, where).toBeGreaterThanOrEqual(3);
              expect(q.answer >= 0 && q.answer < q.options.length, where).toBe(true);
              expect(q.options.every((o) => o.trim().length > 0), where).toBe(true);
              expect(new Set(q.options.map((o) => o.trim().toLowerCase())).size, `${where} ${JSON.stringify(q.options)}`).toBe(q.options.length);
              expect(isCorrect(q, String(q.answer)), where).toBe(true);
              if (q.quote?.includes(GAP)) expect(isCorrect(q, String((q.answer + 1) % q.options.length)), where).toBe(false);
            } else if (q.type === "fill") {
              expect(q.answer.length > 0 && q.answer.every((a) => a.trim().length > 0), where).toBe(true);
              expect(isCorrect(q, q.answer[0]), where).toBe(true);
              expect(!!q.quote, `${where} shows what to translate`).toBe(true);
            }
          }
          for (const s of steps) {
            if (s.kind === "arrange") {
              expect(s.words.join(" "), s.id).toBe(wordsOf(s.phrase.text).join(" "));
              expect(s.extra.length, s.id).toBeGreaterThan(0);
            }
            if (s.kind === "reorder") expect(s.sentences.length, s.id).toBeGreaterThanOrEqual(3);
          }
        });
      });
    }

    it(`${id}: top-tier lessons and exams are mostly sentences and short texts`, async () => {
      const c = await loadCourse(id, "fa");
      const top = c.units.map((_, i) => i).filter((i) => tierOf(c, i) === 4);
      expect(top.length).toBeGreaterThan(0);
      let strong = 0, all = 0;
      for (const i of top) {
        expect(sentenceShare(unitExam(c, i)), `${id}/${c.units[i].id} exam`).toBeGreaterThanOrEqual(0.7);
        c.units[i].lessons.forEach((l, k) => {
          const sizes = lessonExercises(c, l, i, k, { speech: true, speaking: true }).map(sizeOfStep).filter((s) => s !== null);
          all += sizes.length;
          strong += sizes.filter((s) => atLeastSentence(s!)).length;
        });
      }
      expect(strong / all, `${id} top-tier lesson share`).toBeGreaterThanOrEqual(0.7);
    });

    it(`${id}: sentence work grows from the first tier to the last`, async () => {
      const c = await loadCourse(id, "fa");
      const share = (t: number) => {
        const us = c.units.map((_, i) => i).filter((i) => tierOf(c, i) === t);
        return us.reduce((n, i) => n + sentenceShare(unitExam(c, i)), 0) / Math.max(1, us.length);
      };
      expect(share(4)).toBeGreaterThan(share(0));
      expect(share(4)).toBeGreaterThanOrEqual(share(2));
    });
  }
});
