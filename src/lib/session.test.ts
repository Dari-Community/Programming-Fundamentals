import { describe, expect, it } from "vitest";
import { outOfHearts, recordAnswer, sessionOutcome, startStats, type SessionStats } from "./session";
import { MAX_HEARTS, XP } from "../store";
import type { PathItem } from "./path";

const lesson: PathItem = { kind: "lesson", id: "variables", unit: 0, chapter: "chapter-01", section: 0, index: 0, count: 3 };
const review: PathItem = { kind: "review", id: "review-chapter-01", unit: 0, chapter: "chapter-01", section: 0 };
const exam: PathItem = { kind: "exam", id: "exam-chapter-01", unit: 0, chapter: "chapter-01", section: 0 };
const play = (answers: boolean[], opts = {}) => answers.reduce<SessionStats>((s, ok) => recordAnswer(s, ok, opts).stats, startStats(0));

describe("lesson session", () => {
  it("starts with full hearts", () => {
    expect(startStats(0)).toMatchObject({ hearts: MAX_HEARTS, answered: 0 });
  });

  it("ends the session when the hearts reach zero", () => {
    const wrong = Array(MAX_HEARTS - 1).fill(false);
    expect(outOfHearts(play(wrong, { question: true }))).toBe(false);
    const s = play([...wrong, true, false], { question: true });
    expect(s.hearts).toBe(0);
    expect(outOfHearts(s)).toBe(true);
    expect(play([...wrong, false, false]).hearts).toBe(0); // never below zero
  });

  it("asks a wrong question again, but not in exams", () => {
    expect(recordAnswer(startStats(0), false, { question: true }).retry).toBe(true);
    expect(recordAnswer(startStats(0), false).retry).toBe(false); // match tiles and order steps
    const examAnswer = recordAnswer(startStats(0), false, { exam: true, question: true });
    expect(examAnswer.retry).toBe(false);
    expect(examAnswer.stats.hearts).toBe(MAX_HEARTS);
  });

  it("awards lesson XP on finishing, and less on a replay", () => {
    const s = play([true, false, true], { question: true });
    expect(sessionOutcome(lesson, s, { alreadyDone: false, unitLessons: [] })).toEqual({ passed: true, accuracy: 67, earned: XP.lesson, extra: [] });
    expect(sessionOutcome(lesson, s, { alreadyDone: true, unitLessons: [] }).earned).toBe(XP.replay);
  });

  it("passes exams only at the pass mark", () => {
    expect(sessionOutcome(exam, play([true, true, true, false], { exam: true }), { alreadyDone: false, unitLessons: [] })).toMatchObject({ passed: true, earned: XP.exam });
    expect(sessionOutcome(exam, play([true, false, false], { exam: true }), { alreadyDone: false, unitLessons: [] })).toMatchObject({ passed: false, earned: 0 });
  });

  it("opens the unit after a clean review", () => {
    const lessons = ["a", "b"];
    expect(sessionOutcome(review, play([true, false, true]), { alreadyDone: false, unitLessons: lessons })).toMatchObject({ earned: XP.review, extra: lessons });
    expect(sessionOutcome(review, play([false, false, false, true]), { alreadyDone: false, unitLessons: lessons }).extra).toEqual([]);
  });
});

describe("jump exam", () => {
  const jump: PathItem = { kind: "exam", id: "jump-s2", unit: 3, chapter: "chapter-04", section: 0, scope: "jump", covers: ["a", "b", "exam-chapter-04"] };
  it("passing marks every skipped item as passed", () => {
    expect(sessionOutcome(jump, play([true, true, true, true]), { alreadyDone: false, unitLessons: [] }).extra).toEqual(["a", "b", "exam-chapter-04"]);
  });
  it("failing opens nothing and costs no hearts", () => {
    const s = play([false, false, true], { exam: true });
    expect(s.hearts).toBe(MAX_HEARTS);
    const o = sessionOutcome(jump, s, { alreadyDone: false, unitLessons: [] });
    expect(o.passed).toBe(false);
    expect(o.extra).toEqual([]);
  });
});
