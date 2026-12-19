import { describe, expect, it } from "vitest";
import { getWeeklyRecap, goalFor, recapWeekAt } from "./weeklyRecap";
import { addRun, type StudyLog } from "./studyTime";
import { levelOf, xpAtLevel } from "./levels";

const min = (m: number) => m * 60;
// Week Saturday 2026-12-12 … Friday 2026-12-18, plus days just outside it.
const log: StudyLog = {
  "2026-12-11": { s: min(50), l: 4, c: 40, a: 40, u: { "code:old": 40 } }, // Friday before: not this week
  "2026-12-12": { s: min(20), l: 2, c: 18, a: 20, u: { "code:py-1": 10, "en:en-a1-3": 8 } },
  "2026-12-15": { s: min(15), l: 1, c: 9, a: 12, u: { "code:py-2": 9 } },
  "2026-12-18": { s: min(5) + 40, l: 0 }, // old entry without answers
  "2026-12-19": { s: min(30), l: 3, c: 30, a: 30 }, // next week
};
const history = { "2026-12-11": 100, "2026-12-12": 40, "2026-12-15": 20, "2026-12-18": 10, "2026-12-19": 60 };

describe("getWeeklyRecap", () => {
  it("sums the Saturday–Friday week that holds the date", () => {
    for (const d of ["2026-12-12", "2026-12-15", "2026-12-18"]) {
      const r = getWeeklyRecap(d, { history, studyLog: log, xp: 500 });
      expect(r).toMatchObject({ weekStart: "2026-12-12", weekEnd: "2026-12-18", lessons: 3, minutes: 41, xp: 70, activeDays: 3, accuracy: 84 });
    }
    expect(getWeeklyRecap(new Date(2026, 11, 18, 18, 0), { studyLog: log }).weekStart).toBe("2026-12-12");
    expect(getWeeklyRecap("2026-12-19", { studyLog: log }).weekStart).toBe("2026-12-19");
  });
  it("picks the unit with the most correct answers, grouping items by unit when the course is known", () => {
    const byItem = getWeeklyRecap("2026-12-15", { studyLog: log });
    expect(byItem.topTopic).toMatchObject({ course: "code", unit: "py-1", correct: 10 });
    const unitOf = (c: string) => (c === "code" ? { unit: "python-basics", title: "Python basics" } : null);
    expect(getWeeklyRecap("2026-12-15", { studyLog: log }, unitOf).topTopic).toEqual({ key: "code:python-basics", course: "code", unit: "python-basics", title: "Python basics", correct: 19 });
  });
  it("copes with an empty week", () => {
    const r = getWeeklyRecap("2026-12-01", { studyLog: log, history });
    expect(r).toMatchObject({ lessons: 0, minutes: 0, accuracy: null, topTopic: null, goal: { kind: "start" } });
    expect(getWeeklyRecap("2026-12-15", {}).goal.kind).toBe("start");
  });
  it("counts runs recorded by addRun", () => {
    let l = addRun({}, "2026-12-14", { kind: "lesson", passed: true, correct: 8, answered: 10, itemId: "py-3", course: "code" });
    l = addRun(l, "2026-12-14", { kind: "practice", passed: true, correct: 5, answered: 5, course: "code" });
    l = addRun(l, "2026-12-14", { kind: "exam", passed: false, correct: 3, answered: 10, itemId: "exam-u1", course: "code" });
    expect(l["2026-12-14"]).toEqual({ s: 0, l: 1, c: 16, a: 25, u: { "code:py-3": 8, "code:exam-u1": 3 } });
    expect(getWeeklyRecap("2026-12-14", { studyLog: l })).toMatchObject({ lessons: 1, accuracy: 64 });
  });
});

describe("next week's goal", () => {
  it("asks for the extra minutes this week's pace needs to reach the next level", () => {
    const xp = xpAtLevel(6) + 10; // level 6, 10 XP in
    const lvl = levelOf(xp);
    const toNext = lvl.need - lvl.into;
    // 60 minutes earned 60 XP: 1 XP a minute, so the missing XP is the missing minutes (rounded up to 5).
    const g = goalFor({ minutes: 60, xp: 60, activeDays: 4, totalXp: xp });
    if (toNext > 60) expect(g).toEqual({ kind: "moreMinutes", minutes: Math.ceil((toNext - 60) / 5) * 5, level: 7 });
    else expect(g).toEqual({ kind: "keepPace", level: 7 });
  });
  it("says keep the pace when this week's XP already covers the next level", () => {
    const xp = xpAtLevel(3) + 1, lvl = levelOf(xp);
    expect(goalFor({ minutes: 30, xp: lvl.need, activeDays: 3, totalXp: xp })).toEqual({ kind: "keepPace", level: lvl.level + 1 });
  });
  it("falls back to a modest minutes goal when the level is far away", () => {
    const g = goalFor({ minutes: 10, xp: 2, activeDays: 1, totalXp: xpAtLevel(20) });
    expect(g).toMatchObject({ kind: "moreMinutes", level: 0 });
  });
  it("falls back to active days when no time was recorded", () => {
    expect(goalFor({ minutes: 0, xp: 40, activeDays: 2, totalXp: 300 })).toEqual({ kind: "days", days: 3 });
  });
});

describe("when the recap shows", () => {
  it("from Friday 17:00 until the end of Saturday, local time", () => {
    expect(recapWeekAt(new Date(2026, 11, 18, 16, 59))).toBeNull();
    expect(recapWeekAt(new Date(2026, 11, 18, 17, 0))).toBe("2026-12-12");
    expect(recapWeekAt(new Date(2026, 11, 19, 0, 30))).toBe("2026-12-12");
    expect(recapWeekAt(new Date(2026, 11, 19, 23, 59))).toBe("2026-12-12");
    expect(recapWeekAt(new Date(2026, 11, 20, 0, 0))).toBeNull();
    expect(recapWeekAt(new Date(2026, 11, 16, 18, 0))).toBeNull();
  });
});
