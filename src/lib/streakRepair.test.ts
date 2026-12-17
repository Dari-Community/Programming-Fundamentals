// The shield sheet trigger and Streak Repair: eligibility, restore, one-time use, sync, and day boundaries.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  latestBreak, repairBlock, repairedStreak, applyRepair, mergeRepairs, shieldNotice, latestShieldDay, breakDayOf, repairUntil,
  REPAIR_COOLDOWN_DAYS, type StreakBreak,
} from "./streakRepair";
import { advanceStreak, streakOn } from "./streak";
import { addDays, today } from "./text";
import { useStore, freshProgress, streakNow } from "../store";
import { parseProgress, mergeProgress } from "./progress";
import { repairQuestions } from "./repairQuestions";
import type { Course } from "../content";

const st = () => useStore.getState();

describe("shield sheet", () => {
  it("shows while a shield is covering yesterday, once", () => {
    const s = { count: 9, last: "2026-12-10" };
    expect(shieldNotice(s, 1, [], "", "2026-12-12")).toEqual({ day: "2026-12-11", count: 9 });
    expect(shieldNotice(s, 1, [], "2026-12-11", "2026-12-12")).toBeNull(); // already shown
  });
  it("shows after a lesson used the shield (also when it happened on another device)", () => {
    const r = advanceStreak({ count: 9, last: "2026-12-10" }, 1, "2026-12-12");
    expect(r.usedFreeze).toBe(true);
    expect(shieldNotice(r.streak, r.freezes, r.covered, "", "2026-12-12")).toEqual({ day: "2026-12-11", count: 10 });
    // the same save, seen before the lesson, is not shown again after it
    expect(shieldNotice(r.streak, r.freezes, r.covered, "2026-12-11", "2026-12-12")).toBeNull();
  });
  it("is quiet when nothing was missed, when the streak broke, or for old saves", () => {
    expect(shieldNotice({ count: 4, last: "2026-12-11" }, 1, [], "", "2026-12-12")).toBeNull();
    expect(shieldNotice({ count: 4, last: "2026-12-08" }, 1, [], "", "2026-12-12")).toBeNull(); // 3 missed, 1 shield: broken
    expect(shieldNotice({ count: 4, last: "2026-12-11" }, 1, ["2026-11-02"], "", "2026-12-12")).toBeNull();
    expect(latestShieldDay({ count: 4, last: "2026-12-11" }, 1, ["2026-12-10"], "2026-12-12")).toBe("2026-12-10");
  });
  it("counts two covered days as one save", () => {
    expect(shieldNotice({ count: 5, last: "2026-12-09" }, 2, [], "", "2026-12-12")).toEqual({ day: "2026-12-11", count: 5 });
  });
});

describe("repair eligibility", () => {
  const b: StreakBreak = { key: "2026-12-10", count: 12, freezes: 0 };
  it("finds the break the day the streak shows 0", () => {
    expect(latestBreak({ count: 12, last: "2026-12-10" }, 0, "2026-12-11", null)).toBeNull(); // yesterday: still alive
    expect(latestBreak({ count: 12, last: "2026-12-10" }, 0, "2026-12-12", null)).toEqual(b);
    expect(breakDayOf(b)).toBe("2026-12-12");
    expect(repairUntil(b)).toBe("2026-12-13");
    // with one unused-but-not-enough shield the streak shows 0 a day later
    expect(breakDayOf({ ...b, freezes: 1 })).toBe("2026-12-13");
    expect(streakOn({ count: 12, last: "2026-12-10" }, 1, "2026-12-12")).toBe(12);
    expect(streakOn({ count: 12, last: "2026-12-10" }, 1, "2026-12-13")).toBe(0);
  });
  it("is open on the break day and the next, then closes", () => {
    expect(repairBlock(b, [], "2026-12-11")).toBe("early");
    expect(repairBlock(b, [], "2026-12-12")).toBeNull();
    expect(repairBlock(b, [], "2026-12-13")).toBeNull();
    expect(repairBlock(b, [], "2026-12-14")).toBe("expired");
  });
  it("is once per break, has a cooldown, and skips tiny streaks", () => {
    expect(repairBlock(b, [{ key: b.key, count: 12, day: "2026-12-12" }], "2026-12-13")).toBe("done");
    expect(repairBlock(b, [{ key: "2026-12-01", count: 5, day: "2026-12-03" }], "2026-12-12")).toBe("cooldown");
    expect(repairBlock(b, [{ key: "2026-11-01", count: 5, day: addDays("2026-12-12", -REPAIR_COOLDOWN_DAYS) }], "2026-12-12")).toBeNull();
    expect(repairBlock({ ...b, count: 1 }, [], "2026-12-12")).toBe("short");
    expect(repairBlock(null, [], "2026-12-12")).toBe("none");
  });
  it("still finds the break after a lesson restarted the count", () => {
    expect(latestBreak({ count: 1, last: "2026-12-12" }, 0, "2026-12-12", b)).toEqual(b);
    // a run that started before the recorded break is not that break
    expect(latestBreak({ count: 5, last: "2026-12-12" }, 0, "2026-12-12", b)).toBeNull();
  });
});

describe("restore", () => {
  const b: StreakBreak = { key: "2026-12-10", count: 12, freezes: 0 };
  it("gives the exact old streak back, and today's lesson continues it as usual", () => {
    const r = repairedStreak({ count: 12, last: "2026-12-10" }, b, "2026-12-12");
    expect(r).toEqual({ count: 12, last: "2026-12-11" });
    expect(streakOn(r, 0, "2026-12-12")).toBe(12);
    expect(advanceStreak(r, 0, "2026-12-12").streak.count).toBe(13);
  });
  it("joins a run already restarted since the break", () => {
    expect(repairedStreak({ count: 1, last: "2026-12-12" }, b, "2026-12-12")).toEqual({ count: 13, last: "2026-12-12" });
    expect(repairedStreak({ count: 2, last: "2026-12-13" }, b, "2026-12-13")).toEqual({ count: 14, last: "2026-12-13" });
  });
});

describe("repair in the store", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  const at = (iso: string) => vi.setSystemTime(new Date(iso));
  it("restores once, can't be repeated or stacked, and doesn't count as a streak day", () => {
    at("2026-12-12T10:00:00");
    st().reset();
    useStore.setState({ streak: { count: 12, last: "2026-12-10" }, freezes: 0, bestStreak: 12, repairs: [], lastBreak: null });
    expect(streakNow(st())).toBe(0);
    const xp = st().xp;
    expect(st().repairStreak()).toBe(true);
    expect(streakNow(st())).toBe(12);
    expect(st().xp).toBe(xp);
    expect(st().history[today()] ?? 0).toBe(0);
    expect(st().repairStreak()).toBe(false); // one per break
    expect(st().repairs.length).toBe(1);
    // the next break within the cooldown can't be repaired
    useStore.setState({ streak: { count: 15, last: "2026-12-14" } });
    at("2026-12-17T10:00:00");
    expect(streakNow(st())).toBe(0);
    expect(st().repairStreak()).toBe(false);
  });
  it("remembers the break when a lesson restarts the count, and joins the runs", () => {
    at("2026-12-12T10:00:00");
    st().reset();
    useStore.setState({ streak: { count: 12, last: "2026-12-10" }, freezes: 0, bestStreak: 12, repairs: [], lastBreak: null });
    st().complete("x", 10);
    expect(st().streak).toEqual({ count: 1, last: "2026-12-12" });
    expect(st().lastBreak).toEqual({ key: "2026-12-10", count: 12, freezes: 0 });
    expect(st().repairStreak()).toBe(true);
    expect(st().streak).toEqual({ count: 13, last: "2026-12-12" });
    expect(st().bestStreak).toBe(13);
  });
  it("closes after the window", () => {
    at("2026-12-14T10:00:00");
    st().reset();
    useStore.setState({ streak: { count: 12, last: "2026-12-10" }, freezes: 0, repairs: [], lastBreak: null });
    expect(st().repairStreak()).toBe(false);
    expect(streakNow(st())).toBe(0);
  });
});

describe("repair across devices", () => {
  const b: StreakBreak = { key: "2026-12-10", count: 12, freezes: 0 };
  it("a repair made offline survives a merge with a device that started over", () => {
    // A repaired on the 12th (no lesson yet); B, offline, did a lesson on the 12th and restarted at 1.
    const a = parseProgress({ ...freshProgress(), streak: { count: 12, last: "2026-12-11" }, repairs: [{ key: b.key, count: 12, day: "2026-12-12" }], updatedAt: 5 });
    const bb = parseProgress({ ...freshProgress(), streak: { count: 1, last: "2026-12-12" }, lastBreak: b, updatedAt: 6 });
    const m = mergeProgress(a, bb);
    expect(m.streak).toEqual({ count: 13, last: "2026-12-12" });
    expect(m.repairs.length).toBe(1);
    // merging again changes nothing (the repair is applied once)
    expect(mergeProgress(m, bb).streak).toEqual({ count: 13, last: "2026-12-12" });
    expect(mergeProgress(m, a).streak).toEqual({ count: 13, last: "2026-12-12" });
  });
  it("a repair on one device is applied to the other's still-broken copy", () => {
    expect(applyRepair({ count: 12, last: "2026-12-10" }, { key: b.key, count: 12, day: "2026-12-13" })).toEqual({ count: 12, last: "2026-12-12" });
  });
  it("does not join a run that started long after the repair", () => {
    expect(applyRepair({ count: 2, last: "2026-12-20" }, { key: b.key, count: 12, day: "2026-12-12" })).toEqual({ count: 2, last: "2026-12-20" });
  });
  it("keeps one record per break", () => {
    const r = mergeRepairs([{ key: "2026-12-10", count: 12, day: "2026-12-13" }], [{ key: "2026-12-10", count: 12, day: "2026-12-12" }]);
    expect(r).toEqual([{ key: "2026-12-10", count: 12, day: "2026-12-12" }]);
  });
  it("shows the offer and the shield sheet once across devices", () => {
    const a = parseProgress({ ...freshProgress(), repairOffered: "2026-12-10", shieldSeen: "2026-12-01" });
    const c = parseProgress({ ...freshProgress(), repairOffered: "", shieldSeen: "2026-12-05" });
    const m = mergeProgress(a, c);
    expect(m.repairOffered).toBe("2026-12-10");
    expect(m.shieldSeen).toBe("2026-12-05");
  });
});

describe("day boundaries and time zones", () => {
  const orig = process.env.TZ;
  afterEach(() => { vi.useRealTimers(); process.env.TZ = orig; });
  const b: StreakBreak = { key: "2026-12-10", count: 12, freezes: 0 };
  it("uses the learner's local calendar day, not UTC (Kabul, UTC+4:30)", () => {
    process.env.TZ = "Asia/Kabul";
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-13T19:25:00Z")); // 23:55 on the 13th in Kabul, last repair day
    expect(today()).toBe("2026-12-13");
    expect(repairBlock(b, [], today())).toBeNull();
    vi.setSystemTime(new Date("2026-12-13T19:35:00Z")); // 00:05 on the 14th in Kabul (still the 13th in UTC)
    expect(today()).toBe("2026-12-14");
    expect(repairBlock(b, [], today())).toBe("expired");
  });
  it("behaves the same behind UTC (Los Angeles, UTC-8)", () => {
    process.env.TZ = "America/Los_Angeles";
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-14T07:30:00Z")); // 23:30 on the 13th in LA, already the 14th in UTC
    expect(today()).toBe("2026-12-13");
    expect(repairBlock(b, [], today())).toBeNull();
  });
  it("counts calendar days across a daylight-saving change", () => {
    process.env.TZ = "America/New_York";
    const dst: StreakBreak = { key: "2026-03-07", count: 5, freezes: 0 }; // clocks go forward on 8 March 2026
    expect(breakDayOf(dst)).toBe("2026-03-09");
    expect(repairUntil(dst)).toBe("2026-03-10");
    expect(latestBreak({ count: 5, last: "2026-03-07" }, 0, "2026-03-09", null)).toEqual(dst);
    expect(latestBreak({ count: 5, last: "2026-03-07" }, 0, "2026-03-08", null)).toBeNull();
  });
});

describe("repair questions", () => {
  const q = (i: number, type: "tf" | "mcq" | "fill") => (type === "tf" ? { type, prompt: `q${i}`, answer: true } : type === "mcq" ? { type, prompt: `q${i}`, options: ["a", "b"], answer: 0 } : { type, prompt: `q${i}`, answer: ["x"] });
  const course = {
    id: "code", units: [{ id: "u1", lessons: ["l1", "l2", "l3"] }],
    lessons: {
      l1: { practice: [q(1, "fill"), q(2, "tf"), q(3, "mcq")], challenge: q(4, "tf") },
      l2: { practice: [q(5, "tf"), q(6, "fill")] },
      l3: { practice: [q(7, "mcq")] },
    },
    unitFiles: { u1: { exam: [q(8, "tf"), q(9, "tf"), q(10, "tf")] } },
  } as unknown as Course;
  it("picks two quick questions from finished lessons, never typing, challenges or exams", () => {
    const got = repairQuestions(course, ["l1", "l2"], [], "2026-12-10");
    expect(got.length).toBe(2);
    for (const g of got) {
      expect(["tf", "mcq"]).toContain(g.q.type);
      expect(g.id.startsWith("l1#") || g.id.startsWith("l2#")).toBe(true);
      expect(g.id.endsWith("#c")).toBe(false);
    }
    expect(new Set(got.map((g) => g.id)).size).toBe(2);
  });
  it("includes a past mistake, and deals the same questions for the same break", () => {
    const got = repairQuestions(course, ["l1", "l2"], ["l2#0"], "2026-12-10");
    expect(got[0].id).toBe("l2#0");
    expect(repairQuestions(course, ["l1", "l2"], ["l2#0"], "2026-12-10")).toEqual(got);
  });
  it("falls back to the first lesson when nothing in this course is finished", () => {
    const got = repairQuestions(course, [], [], "k");
    expect(got.map((g) => g.id).sort()).toEqual(["l1#1", "l1#2"]);
  });
});
