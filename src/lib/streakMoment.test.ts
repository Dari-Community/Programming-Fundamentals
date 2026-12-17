import { beforeEach, describe, expect, it } from "vitest";
import { streakMoment } from "./streakMoment";
import { useStore, type RunResult } from "../store";
import { today, addDays } from "./text";

describe("the daily streak moment", () => {
  const d = "2026-12-16";
  it("shows when the streak grows, once per day", () => {
    expect(streakMoment({ passed: true, streakBefore: 4, streakAfter: 5, streakMilestone: null }, "", d)).toBe("daily");
    expect(streakMoment({ passed: true, streakBefore: 4, streakAfter: 5, streakMilestone: null }, d, d)).toBeNull();
    expect(streakMoment({ passed: true, streakBefore: 4, streakAfter: 5, streakMilestone: null }, "2026-12-15", d)).toBe("daily");
  });
  it("gives way to the milestone celebration on milestone days, and never shows for no growth or a failed run", () => {
    expect(streakMoment({ passed: true, streakBefore: 6, streakAfter: 7, streakMilestone: 7 }, "", d)).toBe("milestone");
    expect(streakMoment({ passed: true, streakBefore: 5, streakAfter: 5, streakMilestone: null }, "", d)).toBeNull();
    expect(streakMoment({ passed: false, streakBefore: 4, streakAfter: 5, streakMilestone: null }, "", d)).toBeNull();
  });

  describe("in the store (works offline: only local progress)", () => {
    beforeEach(() => { localStorage.clear(); useStore.getState().reset(); useStore.setState({ sessions: [], pendingRuns: [], streakShown: "", profile: { name: "T", level: null, reason: null, goal: 1 } }); });
    const run = (p: Partial<RunResult> = {}): RunResult => ({ sessionId: "s1", kind: "lesson", itemId: "variables", course: "code", passed: true, correct: 6, answered: 6, mistakes: 0, maxCombo: 6, comboBonus: 0, ...p });

    it("triggers on the first lesson of the day only", () => {
      useStore.setState({ streak: { count: 4, last: addDays(today(), -1) } });
      const first = useStore.getState().finishRun(run());
      expect(first.streakBefore).toBe(4);
      expect(first.streakAfter).toBe(5);
      expect(first.streakMoment).toBe("daily");
      expect(useStore.getState().streakShown).toBe(today());
      const second = useStore.getState().finishRun(run({ sessionId: "s2", itemId: "loops" }));
      expect(second.streakMoment).toBeNull();
      // Even if the streak were reset and grew again the same day, the moment does not repeat.
      useStore.setState({ streak: { count: 0, last: "" } });
      expect(useStore.getState().finishRun(run({ sessionId: "s3", itemId: "if" })).streakMoment).toBeNull();
    });
    it("shows the milestone instead of the daily moment and keeps its gems", () => {
      useStore.setState({ streak: { count: 6, last: addDays(today(), -1) } });
      const r = useStore.getState().finishRun(run());
      expect(r.streakMoment).toBe("milestone");
      expect(r.streakMilestone).toBe(7);
      expect(r.milestoneGems).toBeGreaterThan(0);
    });
    it("queues finished runs until a cloud save, once each", () => {
      useStore.getState().finishRun(run());
      useStore.getState().finishRun(run());
      const q = useStore.getState().pendingRuns;
      expect(q).toHaveLength(1);
      expect(q[0]).toMatchObject({ id: "s1", day: today(), item: "variables" });
      useStore.getState().markSynced(q[0].at);
      expect(useStore.getState().pendingRuns).toHaveLength(0);
    });
  });
});
