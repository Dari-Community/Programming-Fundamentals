import { describe, expect, it } from "vitest";
import { advanceStreak, crossedMilestone, freezeCovering, streakOn, FREEZE_EVERY, STREAK_MILESTONES } from "./streak";

describe("streak freeze", () => {
  it("counts days in a row", () => {
    expect(advanceStreak({ count: 0, last: "" }, 1, "2026-12-10")).toEqual({ streak: { count: 1, last: "2026-12-10" }, freezes: 1, usedFreeze: false, covered: [] });
    expect(advanceStreak({ count: 3, last: "2026-12-10" }, 1, "2026-12-11").streak.count).toBe(4);
    expect(advanceStreak({ count: 3, last: "2026-12-11" }, 1, "2026-12-11").streak.count).toBe(3);
  });

  it("covers a single missed day with the freeze", () => {
    const r = advanceStreak({ count: 3, last: "2026-12-10" }, 1, "2026-12-12");
    expect(r).toEqual({ streak: { count: 4, last: "2026-12-12" }, freezes: 0, usedFreeze: true, covered: ["2026-12-11"] });
    // the freeze is gone: the next missed day breaks the streak
    expect(advanceStreak(r.streak, r.freezes, "2026-12-14").streak.count).toBe(1);
  });

  it("does not cover two missed days", () => {
    expect(advanceStreak({ count: 3, last: "2026-12-10" }, 1, "2026-12-13")).toEqual({ streak: { count: 1, last: "2026-12-13" }, freezes: 1, usedFreeze: false, covered: [] });
  });

  it("refills to one shield every 7 streak days", () => {
    expect(advanceStreak({ count: FREEZE_EVERY - 1, last: "2026-12-10" }, 0, "2026-12-11").freezes).toBe(1);
    expect(advanceStreak({ count: 4, last: "2026-12-10" }, 0, "2026-12-11").freezes).toBe(0);
    expect(advanceStreak({ count: 13, last: "2026-12-10" }, 1, "2026-12-11").freezes).toBe(1);
  });

  it("shows the streak alive while the freeze is covering yesterday", () => {
    const s = { count: 5, last: "2026-12-10" };
    expect(streakOn(s, 1, "2026-12-11")).toBe(5);
    expect(streakOn(s, 1, "2026-12-12")).toBe(5);
    expect(freezeCovering(s, 1, "2026-12-12")).toBe(true);
    expect(streakOn(s, 0, "2026-12-12")).toBe(0);
    expect(streakOn(s, 1, "2026-12-13")).toBe(0);
    expect(streakOn({ count: 0, last: "" }, 1, "2026-12-13")).toBe(0);
  });
});

describe("bought shields and milestones", () => {
  it("two shields cover two missed days", () => {
    const r = advanceStreak({ count: 10, last: "2026-12-10" }, 2, "2026-12-13");
    expect(r).toMatchObject({ streak: { count: 11 }, freezes: 0, usedFreeze: true, covered: ["2026-12-11", "2026-12-12"] });
    expect(streakOn({ count: 10, last: "2026-12-10" }, 2, "2026-12-13")).toBe(10);
  });
  it("the weekly refill never takes a bought shield away", () => {
    expect(advanceStreak({ count: 6, last: "2026-12-10" }, 2, "2026-12-11").freezes).toBe(2);
  });
  it("finds the milestone crossed", () => {
    expect(crossedMilestone(2, 3)).toBe(3);
    expect(crossedMilestone(6, 7)).toBe(7);
    expect(crossedMilestone(7, 8)).toBeNull();
    expect(crossedMilestone(0, 1)).toBeNull();
    expect(crossedMilestone(364, 365)).toBe(365);
    expect(STREAK_MILESTONES).toEqual([3, 7, 14, 30, 50, 100, 365]);
  });
});
