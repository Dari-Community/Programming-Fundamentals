import { describe, expect, it } from "vitest";
import { REMINDER_IDS, atLocal, fillMessage, pickVariant, planReminders } from "./streakReminders";
import { EXTRA_TEXT } from "../i18n/extra";
import { widgetValues } from "./widgetValues";

const at = (day: string, h: number, m = 0) => atLocal(day, [h, m]);
const kinds = (p: ReturnType<typeof planReminders>) => p.map((r) => r.kind);

describe("streak reminders", () => {
  it("plans nothing before the first lesson", () => {
    expect(planReminders({ streak: { count: 0, last: "" }, freezes: 1 }, at("2026-12-17", 10))).toEqual([]);
  });

  it("reminds at 19:00 and 21:30 when the streak is at risk today", () => {
    const p = planReminders({ streak: { count: 5, last: "2026-12-16" }, freezes: 0 }, at("2026-12-17", 10));
    expect(kinds(p)).toEqual(["evening", "lastCall", "comeback1", "comeback3"]);
    expect(p[0].at).toEqual(at("2026-12-17", 19));
    expect(p[1].at).toEqual(at("2026-12-17", 21, 30));
    expect(p[0].n).toBe(5);
    expect(p[2].at).toEqual(at("2026-12-18", 18, 30)); // one day missed
    expect(p[3].at).toEqual(at("2026-12-20", 18, 30)); // three days missed
    expect(p.map((r) => r.id)).toEqual([REMINDER_IDS.evening, REMINDER_IDS.lastCall, REMINDER_IDS.comeback1, REMINDER_IDS.comeback3]);
  });

  it("skips reminders whose time has passed (only the last call is left at 20:00)", () => {
    const p = planReminders({ streak: { count: 5, last: "2026-12-16" }, freezes: 0 }, at("2026-12-17", 20));
    expect(kinds(p)).toEqual(["lastCall", "comeback1", "comeback3"]);
  });

  it("moves the reminders to tomorrow once today's lesson is done", () => {
    const p = planReminders({ streak: { count: 6, last: "2026-12-17" }, freezes: 0 }, at("2026-12-17", 18));
    expect(p[0]).toMatchObject({ kind: "evening", n: 6 });
    expect(p[0].at).toEqual(at("2026-12-18", 19));
    expect(p[1].at).toEqual(at("2026-12-18", 21, 30));
    expect(p[2].at).toEqual(at("2026-12-19", 18, 30));
  });

  it("sends only comebacks when the streak is already lost", () => {
    const p = planReminders({ streak: { count: 9, last: "2026-12-14" }, freezes: 0 }, at("2026-12-17", 9));
    expect(kinds(p)).toEqual(["comeback3"]); // the 1-day hello was on the 16th
    expect(planReminders({ streak: { count: 9, last: "2026-12-01" }, freezes: 0 }, at("2026-12-17", 9))).toEqual([]);
  });

  it("keeps protecting a streak a shield is covering", () => {
    const p = planReminders({ streak: { count: 4, last: "2026-12-15" }, freezes: 1 }, at("2026-12-17", 9));
    expect(kinds(p)).toContain("evening");
  });

  it("has every message in Dari, Pashto and English, with no other app's name", () => {
    for (const lang of ["fa", "ps", "en"] as const) {
      const n = EXTRA_TEXT[lang].notif;
      for (const k of ["evening", "lastCall", "comeback1", "comeback3"] as const) {
        expect(n[k].length).toBeGreaterThan(0);
        for (const [title, body] of n[k]) { expect(title.trim()).not.toBe(""); expect(body.trim()).not.toBe(""); }
      }
      expect(JSON.stringify(n)).not.toMatch(/duo/i);
    }
  });

  it("fills the numbers and picks the same message all day", () => {
    expect(fillMessage("{n} → {m}", 6, String)).toBe("6 → 7");
    expect(pickVariant(["a", "b", "c"], "2026-12-17")).toBe(pickVariant(["a", "b", "c"], "2026-12-17"));
  });
});

describe("home-screen widget values", () => {
  it("carries the streak with its date, and the best combo", () => {
    const v = widgetValues({ streak: { count: 12, last: "2026-12-17" }, freezes: 1, bestCombo: 15, language: "ps" }, { streakLabel: "S", comboLabel: "C", comboWord: "W" });
    expect(v).toEqual({ streak: 12, streakLast: "2026-12-17", freezes: 1, combo: 15, comboWord: "W", lang: "ps", streakLabel: "S", comboLabel: "C" });
  });
});
