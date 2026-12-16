import { describe, expect, it } from "vitest";
import { enqueueRun, clearSynced, reconcile, MAX_QUEUE, type QueuedRun } from "./offlineQueue";
import { freshProgress, type SyncedProgress } from "../store";
import { mergeProgress } from "./progress";

const run = (p: Partial<QueuedRun> = {}): QueuedRun => ({ id: "s1", day: "2026-12-14", item: "variables", xp: 15, at: 1000, ...p });
const progress = (p: Partial<SyncedProgress> = {}): SyncedProgress => ({ ...freshProgress(), ...p });

describe("runs finished offline", () => {
  it("queues each run once and drops the oldest past the limit", () => {
    let q = enqueueRun([], run());
    q = enqueueRun(q, run());
    expect(q).toHaveLength(1);
    for (let i = 0; i < MAX_QUEUE + 5; i++) q = enqueueRun(q, run({ id: `x${i}`, at: i }));
    expect(q).toHaveLength(MAX_QUEUE);
    expect(q[q.length - 1].id).toBe(`x${MAX_QUEUE + 4}`);
  });
  it("forgets only the runs a cloud save already contains", () => {
    const q = [run({ id: "a", at: 10 }), run({ id: "b", at: 20 }), run({ id: "c", at: 30 })];
    expect(clearSynced(q, 20).map((r) => r.id)).toEqual(["c"]);
  });
  it("changes nothing when the merged progress already holds the runs (no double counting)", () => {
    const p = progress({ completed: ["variables"], xp: 40, history: { "2026-12-14": 40 }, streak: { count: 3, last: "2026-12-14" } });
    expect(reconcile(p, [run()])).toBe(p);
    expect(reconcile(p, [])).toBe(p);
  });
  it("puts back a lesson, its XP and the streak day when an older cloud copy won the merge", () => {
    // Offline on Monday 14th the learner finished a lesson (streak 3 → 4). Meanwhile the cloud copy says streak 3 on the 13th.
    const cloud = progress({ completed: ["intro"], xp: 100, history: { "2026-12-13": 20 }, streak: { count: 3, last: "2026-12-13" }, today: { date: "2026-12-13", xp: 20 }, updatedAt: 5 });
    const local = progress({ completed: ["intro", "variables"], xp: 115, history: { "2026-12-13": 20, "2026-12-14": 15 }, streak: { count: 4, last: "2026-12-14" }, today: { date: "2026-12-14", xp: 15 }, updatedAt: 4 });
    // The regular merge already keeps it...
    const merged = mergeProgress(local, cloud);
    expect(merged.streak).toEqual({ count: 4, last: "2026-12-14" });
    expect(reconcile(merged, [run()])).toBe(merged);
    // ...and if a copy without it ever wins (for example the device saved over by an old backup), the queue restores it once.
    const fixed = reconcile(cloud, [run()]);
    expect(fixed.completed).toContain("variables");
    expect(fixed.history["2026-12-14"]).toBe(15);
    expect(fixed.xp).toBe(115);
    expect(fixed.streak).toEqual({ count: 4, last: "2026-12-14" });
    expect(fixed.bestStreak).toBe(4);
    expect(reconcile(fixed, [run()])).toBe(fixed); // idempotent
  });
  it("adds up several offline days in order and lets a shield cover a missed day", () => {
    const base = progress({ streak: { count: 5, last: "2026-12-10" }, freezes: 1 });
    const q = [run({ id: "a", day: "2026-12-12", xp: 10 }), run({ id: "b", day: "2026-12-13", xp: 12, item: "loops" }), run({ id: "c", day: "2026-12-13", xp: 3, item: undefined })];
    const out = reconcile(base, q);
    expect(out.streak).toEqual({ count: 7, last: "2026-12-13" });
    expect(out.shieldDays).toContain("2026-12-11");
    expect(out.history).toMatchObject({ "2026-12-12": 10, "2026-12-13": 15 });
    expect(out.xp).toBe(25);
  });
});
