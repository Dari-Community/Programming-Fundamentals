import { describe, expect, it } from "vitest";
import { advanceStreak, freezeCovering, streakOn, FREEZE_EVERY } from "./streak";

describe("streak freeze", () => {
  it("counts days in a row", () => {
    expect(advanceStreak({ count: 0, last: "" }, 1, "2026-12-10")).toEqual({ streak: { count: 1, last: "2026-12-10" }, freezes: 1, usedFreeze: false });
    expect(advanceStreak({ count: 3, last: "2026-12-10" }, 1, "2026-12-11").streak.count).toBe(4);
    expect(advanceStreak({ count: 3, last: "2026-12-11" }, 1, "2026-12-11").streak.count).toBe(3);
  });

  it("covers a single missed day with the freeze", () => {
    const r = advanceStreak({ count: 3, last: "2026-12-10" }, 1, "2026-12-12");
    expect(r).toEqual({ streak: { count: 4, last: "2026-12-12" }, freezes: 0, usedFreeze: true });
    // the freeze is gone: the next missed day breaks the streak
    expect(advanceStreak(r.streak, r.freezes, "2026-12-14").streak.count).toBe(1);
  });

  it("does not cover two missed days", () => {
    expect(advanceStreak({ count: 3, last: "2026-12-10" }, 1, "2026-12-13")).toEqual({ streak: { count: 1, last: "2026-12-13" }, freezes: 1, usedFreeze: false });
  });

  it("refills every 7 streak days, and holds at most one", () => {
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
