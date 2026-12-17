import { describe, it, expect } from "vitest";
import { alternativeFor, altKinds } from "./alternatives";
import { grade } from "../lib/grading";

const pool = [
  { text: "Good morning", meaning: "صبح بخیر" },
  { text: "How are you?", meaning: "حالت چطور است؟" },
  { text: "See you later", meaning: "بعداً می‌بینمت" },
  { text: "Thank you", meaning: "ممنون" },
];
const step = { kind: "listen" as const, id: "en-1#listen", phrase: { text: "Nice to meet you", meaning: "از دیدنت خوشحالم" } };
const txt = { writeIntro: "w", chooseIntro: "c" };

describe("can't listen now", () => {
  it("offers every way when there are enough phrases", () => {
    expect(altKinds(step.phrase, pool)).toEqual(["arrange", "write", "choose", "connect"]);
  });
  it("rotates the way it asks", () => {
    const kinds = [0, 1, 2, 3].map((n) => { const s = alternativeFor(step, pool, txt, n); return s.kind === "question" ? s.q.type : s.kind; });
    expect(new Set(kinds).size).toBe(4);
  });
  it("choose has the phrase as its answer and write accepts it", () => {
    const c = alternativeFor(step, pool, txt, 2);
    expect(c.kind).toBe("question");
    if (c.kind === "question" && c.q.type === "mcq") expect(c.q.options[c.q.answer]).toBe("Nice to meet you");
    const w = alternativeFor(step, pool, txt, 1);
    if (w.kind === "question") expect(grade(w.q, "nice to meet you").correct).toBe(true);
  });
  it("connect pairs include the phrase", () => {
    const p = alternativeFor(step, pool, txt, 3);
    expect(p.kind).toBe("pairs");
    if (p.kind === "pairs") expect(p.pairs[0][0]).toBe("Nice to meet you");
  });
  it("falls back to word order with no other phrases", () => {
    expect(alternativeFor(step, [], txt, 3).kind).toMatch(/arrange|question/);
  });
});
