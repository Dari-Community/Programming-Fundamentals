import { describe, expect, it } from "vitest";
import { grade, isCorrect, levenshtein, typoAllowance } from "./grading";
import type { Question } from "../content/schema";

const fill = (...answer: string[]): Question => ({ type: "fill", prompt: "?", answer });

describe("levenshtein", () => {
  it("counts edits", () => {
    expect(levenshtein("kitten", "sitting")).toBe(3);
    expect(levenshtein("", "abc")).toBe(3);
    expect(levenshtein("same", "same")).toBe(0);
    expect(levenshtein("الگوریتم", "الگوریتن")).toBe(1);
  });
  it("stops early past the limit", () => {
    expect(levenshtein("abcdefgh", "zzzzzzzz", 2)).toBe(3);
  });
});

describe("typo tolerance", () => {
  it("allows one typo up to 6 letters and two after that", () => {
    expect(typoAllowance("brother")).toBe(2);
    expect(typoAllowance("horse")).toBe(1);
    expect(grade(fill("horse"), "hors")).toEqual({ correct: true, almost: true });
    expect(grade(fill("brother"), "brohter")).toEqual({ correct: true, almost: true });
    expect(grade(fill("algorithm"), "algoritm")).toEqual({ correct: true, almost: true });
    expect(grade(fill("horse"), "hrse!")).toEqual({ correct: false, almost: false });
    expect(grade(fill("homework"), "hmwrk")).toEqual({ correct: false, almost: false });
  });
  it("works on Persian and Pashto words", () => {
    expect(grade(fill("الگوریتم"), "الگوریتن").almost).toBe(true);
    expect(grade(fill("کلید"), "کلیت").almost).toBe(true);
  });
  it("is exact for short answers", () => {
    expect(isCorrect(fill("tea"), "tee")).toBe(false);
    expect(isCorrect(fill("if"), "of")).toBe(false);
  });
  it("is exact for numbers, code and acronyms", () => {
    expect(typoAllowance("42")).toBe(0);
    expect(isCorrect(fill("1024"), "1025")).toBe(false);
    expect(isCorrect(fill("O(V+E)"), "O(V+F)")).toBe(false);
    expect(isCorrect(fill("arr[0]"), "arr[1]")).toBe(false);
    expect(isCorrect(fill("LIFO"), "LIFA")).toBe(false);
    expect(isCorrect(fill("savings_total"), "savings_totl")).toBe(false);
  });
  it("still prefers an exact match", () => {
    expect(grade(fill("hors", "horse"), "horse")).toEqual({ correct: true, almost: false });
    expect(grade(fill("hello"), " Hello ")).toEqual({ correct: true, almost: false });
  });
  it("never applies to choice questions", () => {
    expect(grade({ type: "mcq", prompt: "?", options: ["a", "b"], answer: 1 }, "0")).toEqual({ correct: false, almost: false });
  });
});
