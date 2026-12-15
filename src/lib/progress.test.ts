import { describe, expect, it } from "vitest";
import { makeBackup, mergeProgress, parseBackup, parseProgress } from "./progress";
import type { SyncedProgress } from "../store";

const base = (p: Partial<SyncedProgress>): SyncedProgress => parseProgress(p);

describe("mergeProgress", () => {
  const local = base({
    language: "fa", course: "code", completed: ["a", "b"], xp: 120, streak: { count: 4, last: "2026-12-14" }, bestStreak: 6,
    profile: { name: "Wali", level: 0, reason: 1, goal: 1 }, today: { date: "2026-12-14", xp: 20 }, mistakes: ["a#0", "b#1"], freezes: 0, updatedAt: 2000,
  });
  const cloud = base({
    language: "ps", course: "en", completed: ["b", "c"], xp: 90, streak: { count: 9, last: "2026-12-12" }, bestStreak: 9,
    profile: { name: "Old name", level: 0, reason: 1, goal: 2 }, today: { date: "2026-12-14", xp: 40 }, mistakes: ["c#2", "a#0"], freezes: 1, updatedAt: 1000,
  });

  it("unites lessons and keeps the larger XP and best streak", () => {
    const m = mergeProgress(local, cloud);
    expect(new Set(m.completed)).toEqual(new Set(["a", "b", "c"]));
    expect(m.xp).toBe(120);
    expect(m.bestStreak).toBe(9);
  });

  it("takes the streak from the later day, with its freeze", () => {
    const m = mergeProgress(local, cloud);
    expect(m.streak).toEqual({ count: 4, last: "2026-12-14" });
    expect(m.freezes).toBe(0);
    const tie = mergeProgress(local, { ...cloud, streak: { count: 7, last: "2026-12-14" } });
    expect(tie.streak.count).toBe(7);
    expect(tie.freezes).toBe(1);
  });

  it("takes profile and settings from the newer copy", () => {
    expect(mergeProgress(local, cloud)).toMatchObject({ language: "fa", course: "code", profile: { name: "Wali" }, updatedAt: 2000 });
    const newerCloud = { ...cloud, updatedAt: 3000 };
    expect(mergeProgress(local, newerCloud)).toMatchObject({ language: "ps", course: "en", profile: { name: "Old name" }, updatedAt: 3000 });
    expect(mergeProgress(local, { ...newerCloud, profile: null }).profile?.name).toBe("Wali");
  });

  it("keeps the larger XP for the same day, and the later day otherwise", () => {
    expect(mergeProgress(local, cloud).today).toEqual({ date: "2026-12-14", xp: 40 });
    expect(mergeProgress(local, { ...cloud, today: { date: "2026-12-10", xp: 99 } }).today).toEqual({ date: "2026-12-14", xp: 20 });
  });

  it("unites mistakes without duplicates", () => {
    const m = mergeProgress(local, cloud);
    expect(m.mistakes.sort()).toEqual(["a#0", "b#1", "c#2"]);
  });

  it("is the same whichever copy comes first", () => {
    const ab = mergeProgress(local, cloud), ba = mergeProgress(cloud, local);
    expect({ ...ab, completed: ab.completed.sort(), mistakes: ab.mistakes.sort() }).toEqual({ ...ba, completed: ba.completed.sort(), mistakes: ba.mistakes.sort() });
  });

  it("merges into an empty device without losing anything", () => {
    const empty = base({});
    const m = mergeProgress(empty, cloud);
    expect(m).toMatchObject({ completed: ["b", "c"], xp: 90, profile: { name: "Old name" }, language: "ps" });
  });
});

describe("backup files", () => {
  const p = base({ language: "ps", completed: ["x"], xp: 7, profile: { name: "Aida", level: null, reason: null, goal: 0 } });
  it("round-trips", () => {
    expect(parseBackup(JSON.stringify(makeBackup(p)))).toEqual(p);
  });
  it("accepts a raw saved state and fills missing fields", () => {
    const r = parseBackup(JSON.stringify({ state: { completed: ["y"], xp: 3 }, version: 1 }));
    expect(r).toMatchObject({ completed: ["y"], xp: 3, language: null, freezes: 1, mistakes: [] });
  });
  it("rejects files that are not Barfi progress", () => {
    expect(() => parseBackup("{oops")).toThrow("not-json");
    expect(() => parseBackup(JSON.stringify({ hello: 1 }))).toThrow("not-barfi");
    expect(() => parseBackup(JSON.stringify({ app: "barfi", progress: { completed: "nope" } }))).toThrow();
    expect(() => parseBackup(JSON.stringify({ completed: [], xp: -5 }))).toThrow();
  });
});
