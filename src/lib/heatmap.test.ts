import { describe, expect, it } from "vitest";
import { LEVELS, calendarMonths, dayInfo, firstDay, lastWeeks, levelFor, monthWeeks, satWeekStart, weekday, type HeatSource } from "./heatmap";

const min = (m: number) => m * 60;

describe("green level", () => {
  it("maps minutes to 5 levels: <5, 5–15, 15–30, 30–60, 60+", () => {
    expect(LEVELS).toBe(5);
    expect([0, 1, 4.9, 5, 14.9, 15, 29, 30, 59, 60, 240].map((m) => levelFor(min(m)))).toEqual([1, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
  });
});

describe("day classification", () => {
  const today = "2026-12-18";
  const src: HeatSource = {
    history: { "2026-12-01": 20, "2026-12-10": 15, "2026-12-12": 0 },
    studyLog: { "2026-12-10": { s: min(22), l: 2 }, "2026-12-11": { s: min(40), l: 1 }, "2026-12-13": { s: 20, l: 0 }, "2026-12-18": { s: min(3), l: 0 } },
    shieldDays: ["2026-12-05", "2026-12-10"],
  };
  const st = (d: string) => dayInfo(d, src, today);
  it("greens a learned day by its minutes", () => {
    expect(st("2026-12-10")).toMatchObject({ state: "active", level: 3, xp: 15, lessons: 2, seconds: min(22) });
    expect(st("2026-12-11")).toMatchObject({ state: "active", level: 4 });
  });
  it("uses the lowest green for a past day with activity but no time recorded", () => {
    expect(st("2026-12-01")).toMatchObject({ state: "active", level: 1, seconds: 0 });
  });
  it("shows shield days in blue, unless the learner also learned", () => {
    expect(st("2026-12-05").state).toBe("freeze");
    expect(st("2026-12-10").state).toBe("active");
  });
  it("marks past days without learning as missed (also a few idle seconds)", () => {
    expect(st("2026-12-12").state).toBe("missed");
    expect(st("2026-12-13").state).toBe("missed");
  });
  it("today is never missed; future days are blank; days before the first activity are blank", () => {
    expect(st("2026-12-18")).toMatchObject({ state: "active", level: 1 });
    expect(dayInfo("2026-12-18", { history: {} }, today).state).toBe("pending");
    expect(st("2026-12-19").state).toBe("future");
    expect(st("2026-11-30").state).toBe("before");
    expect(firstDay(src, today)).toBe("2026-12-01");
  });
});

describe("grids", () => {
  it("weeks start on Saturday", () => {
    expect(weekday("2026-12-19")).toBe(6);
    expect(satWeekStart("2026-12-18")).toBe("2026-12-12");
    expect(satWeekStart("2026-12-19")).toBe("2026-12-19");
  });
  it("lays out a month Saturday-first with blanks around it", () => {
    const w = monthWeeks("2026-12"); // 1 December 2026 is a Tuesday
    expect(w[0]).toEqual([null, null, null, "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"]);
    expect(w.flat().filter(Boolean)).toHaveLength(31);
    expect(w.every((r) => r.length === 7)).toBe(true);
    expect(monthWeeks("2027-02").flat().filter(Boolean)).toHaveLength(28);
  });
  it("lists months from the first activity (at most 12) to now", () => {
    expect(calendarMonths("2026-10-20", "2026-12-18")).toEqual(["2026-10", "2026-11", "2026-12"]);
    expect(calendarMonths("2026-12-18", "2026-12-18")).toEqual(["2026-12"]);
    expect(calendarMonths("2024-01-01", "2026-12-18")).toHaveLength(12);
    expect(calendarMonths("2025-11-02", "2026-01-05")).toEqual(["2025-11", "2025-12", "2026-01"]);
  });
  it("the 12-week strip ends with this week", () => {
    const s = lastWeeks("2026-12-18");
    expect(s).toHaveLength(12);
    expect(s[11][0]).toBe("2026-12-12");
    expect(s[11]).toContain("2026-12-18");
    expect(s[0][0]).toBe("2026-09-26");
  });
});
