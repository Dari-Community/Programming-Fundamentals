import { describe, expect, it } from "vitest";
import {
  BEATS, beatMs, beatName, currentStep, isDone, isReady, isStreakMilestone, levelValue, reached, sequenceReducer, startSequence,
  stepsFor, weekFromSaturday, type SequenceAction, type SequenceState,
} from "./sequence";
import { isWinterSeason, winterActive } from "./season";
import { makeFlakes } from "./Snow";
import { averageOf, recordAccuracy } from "./accuracy";
import { CELEBRATE_TEXT, celebrateFor } from "../i18n/celebrate";

const run = (o: Partial<Parameters<typeof stepsFor>[0]> = {}) => ({ passed: true, xp: 15, streakMoment: null, ...o } as Parameters<typeof stepsFor>[0]);
const go = (s: SequenceState, ...acts: SequenceAction["type"][]) => acts.reduce((x, type) => sequenceReducer(x, { type }), s);

describe("which steps a finished run shows", () => {
  it("a failed run shows no sequence (the try-again screen instead)", () => {
    expect(stepsFor(run({ passed: false, streakMoment: "daily" }))).toEqual([]);
  });
  it("the first lesson of the day: results, XP into the level, then the streak", () => {
    expect(stepsFor(run({ streakMoment: "daily" }))).toEqual(["results", "progress", "streak"]);
  });
  it("a later lesson the same day: no streak step", () => {
    expect(stepsFor(run({ streakMoment: null }))).toEqual(["results", "progress"]);
  });
  it("a milestone day still shows the streak step (the bigger version)", () => {
    expect(stepsFor(run({ streakMoment: "milestone" }))).toEqual(["results", "progress", "streak"]);
  });
  it("a run with no XP (replay, unpaid practice) skips the progress step", () => {
    expect(stepsFor(run({ xp: 0 }))).toEqual(["results"]);
    expect(stepsFor(run({ xp: 0, streakMoment: "daily" }))).toEqual(["results", "streak"]);
  });
  it("a run that was already counted only shows the results", () => {
    expect(stepsFor(run({ duplicate: true, streakMoment: "daily" }))).toEqual(["results"]);
  });
});

describe("streak milestones", () => {
  it("7, 30, 100 and 365 days get the extra bursts", () => {
    expect([7, 30, 100, 365].every(isStreakMilestone)).toBe(true);
    expect([1, 6, 8, 29, 50, 364].some(isStreakMilestone)).toBe(false);
  });
});

describe("the sequence state machine", () => {
  const steps = stepsFor(run({ streakMoment: "daily" }));

  it("starts on the first beat of the results step; timers play the beats in order", () => {
    let s = startSequence(steps);
    expect(currentStep(s)).toBe("results");
    expect(beatName(s)).toBe("enter");
    expect(beatMs(s)).toBeGreaterThan(0);
    const seen = [beatName(s)];
    while (!isReady(s)) { s = go(s, "tick"); seen.push(beatName(s)); }
    expect(seen).toEqual(BEATS.results.map(([b]) => b));
    expect(beatMs(s)).toBe(0); // the last beat waits for the button
    expect(go(s, "tick")).toBe(s);
  });

  it("every beat takes 0.3-0.85 s (snappy, never a long wait)", () => {
    for (const track of Object.values(BEATS)) for (const [name, ms] of track) if (name !== "ready") { expect(ms).toBeGreaterThanOrEqual(300); expect(ms).toBeLessThanOrEqual(850); }
  });

  it("a tap skips the beat that is playing, one at a time", () => {
    const s = go(startSequence(steps), "skip");
    expect(beatName(s)).toBe("tile1");
    expect(reached(s, "enter")).toBe(true);
    expect(reached(s, "tile2")).toBe(false);
  });

  it("the button first finishes the step's beats, then moves to the next step", () => {
    let s = go(startSequence(steps), "next");
    expect(currentStep(s)).toBe("results");
    expect(isReady(s)).toBe(true);
    s = go(s, "next");
    expect(currentStep(s)).toBe("progress");
    expect(beatName(s)).toBe("fly");
    s = go(s, "next", "next");
    expect(currentStep(s)).toBe("streak");
    expect(beatName(s)).toBe("ember");
    s = go(s, "next", "next");
    expect(isDone(s)).toBe(true);
    expect(currentStep(s)).toBeNull();
    expect(go(s, "next", "tick", "skip")).toBe(s);
  });

  it("the streak step lights the flame before the number rolls, and stamps today last", () => {
    const order = BEATS.streak.map(([b]) => b);
    expect(order.indexOf("squash")).toBeLessThan(order.indexOf("ignite"));
    expect(order.indexOf("ignite")).toBeLessThan(order.indexOf("roll"));
    expect(order.indexOf("roll")).toBeLessThan(order.indexOf("label"));
    expect(order.indexOf("week")).toBeLessThan(order.indexOf("stamp"));
  });

  it("milestone days play the burst beat; normal days do not", () => {
    const normal = go(startSequence(steps), "next", "next", "next", "next");
    const big = go(startSequence(steps, { milestone: true }), "next", "next", "next", "next");
    expect(currentStep(big)).toBe("streak");
    const walk = (s: SequenceState) => { const b: string[] = []; while (!isReady(s)) { s = go(s, "tick"); b.push(beatName(s)!); } return b; };
    expect(walk(normal)).not.toContain("burst");
    expect(walk(big)).toContain("burst");
  });

  it("reduced motion opens every step on its final beat, and the button still moves step by step", () => {
    let s = startSequence(steps, { instant: true });
    expect(currentStep(s)).toBe("results");
    expect(isReady(s)).toBe(true);
    expect(reached(s, "tile3")).toBe(true);
    s = go(s, "next");
    expect(currentStep(s)).toBe("progress");
    expect(isReady(s)).toBe(true);
    s = go(s, "next");
    expect(currentStep(s)).toBe("streak");
    expect(isReady(s)).toBe(true);
    expect(isDone(go(s, "next"))).toBe(true);
  });

  it("an empty sequence is done at once", () => {
    expect(isDone(startSequence([]))).toBe(true);
  });
});

describe("level counter", () => {
  it("reads a level and the way to the next as one decimal number", () => {
    expect(levelValue({ level: 24, pct: 0.6 })).toBe(24.6);
    expect(levelValue({ level: 24, pct: 0.67 })).toBe(24.6);
    expect(levelValue({ level: 3, pct: 0 })).toBe(3);
    expect(levelValue({ level: 3, pct: 1 })).toBe(3.9);
  });
});

describe("week row", () => {
  it("starts on Saturday and ends on Friday", () => {
    const w = weekFromSaturday("2026-12-17"); // a Thursday
    expect(w).toHaveLength(7);
    expect(w[0]).toBe("2026-12-12");
    expect(new Date(2026, 11, 12).getDay()).toBe(6);
    expect(w[6]).toBe("2026-12-18");
    expect(w).toContain("2026-12-17");
  });
  it("a Saturday starts its own week; a Friday ends it", () => {
    expect(weekFromSaturday("2026-12-19")[0]).toBe("2026-12-19");
    expect(weekFromSaturday("2026-12-25")[6]).toBe("2026-12-25");
  });
  it("crosses month and year ends", () => {
    expect(weekFromSaturday("2027-01-01")).toEqual(["2026-12-26", "2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01"]);
  });
});

describe("winter season window", () => {
  const d = (y: number, m: number, day: number) => new Date(y, m - 1, day, 12);
  it("is on from 1 December 2026 to 28 February 2027", () => {
    expect(isWinterSeason(d(2026, 11, 30))).toBe(false);
    expect(isWinterSeason(d(2026, 12, 1))).toBe(true);
    expect(isWinterSeason(d(2026, 12, 31))).toBe(true);
    expect(isWinterSeason(d(2027, 1, 15))).toBe(true);
    expect(isWinterSeason(d(2027, 2, 28))).toBe(true);
    expect(isWinterSeason(d(2027, 3, 1))).toBe(false);
    expect(isWinterSeason(d(2027, 7, 1))).toBe(false);
  });
  it("covers the first and last minute of the window and leap days", () => {
    expect(isWinterSeason(new Date(2026, 11, 1, 0, 0))).toBe(true);
    expect(isWinterSeason(new Date(2027, 1, 28, 23, 59))).toBe(true);
    expect(isWinterSeason(new Date(2028, 1, 29, 12))).toBe(true);
    expect(isWinterSeason(new Date(2026, 10, 30, 23, 59))).toBe(false);
  });
  it("the settings switch turns it off", () => {
    expect(winterActive(false, d(2027, 1, 10))).toBe(true);
    expect(winterActive(true, d(2027, 1, 10))).toBe(false);
    expect(winterActive(false, d(2027, 5, 10))).toBe(false);
  });
  it("keeps the snow light: a few flakes, more on bigger screens, never more than the cap", () => {
    let seed = 1;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const phone = makeFlakes(360, 780, rnd), big = makeFlakes(1920, 1080, rnd);
    expect(phone.length).toBeGreaterThanOrEqual(8);
    expect(phone.length).toBeLessThanOrEqual(20);
    expect(big.length).toBeGreaterThan(phone.length);
    expect(big.length).toBeLessThanOrEqual(34);
    expect(phone.every((f) => f.x >= 0 && f.x <= 360 && f.y >= 0 && f.y <= 780 && f.vy > 0)).toBe(true);
  });
});

describe("average accuracy", () => {
  it("averages a course's recent runs", () => {
    expect(averageOf([])).toBe(0);
    expect(averageOf([90, 92])).toBe(91);
    recordAccuracy("test-course", 80);
    expect(recordAccuracy("test-course", 100)).toBe(90);
    expect(recordAccuracy("other", 70)).toBe(70);
  });
});

describe("texts", () => {
  it("Dari, Pashto and English have the same keys, and Persian/Pashto fall back to Dari", () => {
    const keys = (o: object) => Object.keys(o).sort();
    expect(keys(CELEBRATE_TEXT.ps)).toEqual(keys(CELEBRATE_TEXT.fa));
    expect(keys(CELEBRATE_TEXT.en)).toEqual(keys(CELEBRATE_TEXT.fa));
    expect(celebrateFor("xx")).toBe(CELEBRATE_TEXT.fa);
    for (const t of Object.values(CELEBRATE_TEXT)) { expect(t.weekdays).toHaveLength(7); expect(t.nice("Mina")).toContain("Mina"); }
  });
});
