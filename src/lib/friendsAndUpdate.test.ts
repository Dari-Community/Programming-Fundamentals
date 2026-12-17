import { describe, expect, it } from "vitest";
import { MAX_FRIEND_STREAKS, canStartMore, checkinDay, friendAtRisk, friendStreakOn, nextFriendStreak, type FriendStreak } from "./friendStreakRules";
import { laterAllows, storeUrlFor, updateNeed, LATER_MS } from "./appUpdate";
import { planReminders, atLocal, fillMessage } from "./streakReminders";
import { EXTRA_TEXT } from "../i18n/extra";

const fs = (o: Partial<FriendStreak>): FriendStreak => ({ id: "1", status: "active", friendId: "f", name: "Sara", username: null, avatar: null, level: 1,
  count: 3, best: 3, lastDay: "2026-12-16", meDone: false, friendDone: false, invitedByMe: true, ...o });

describe("friend streaks", () => {
  it("grow by one for each day both friends learned, and start again after a gap", () => {
    expect(nextFriendStreak({ count: 0, lastDay: null }, "2026-12-17")).toEqual({ count: 1, lastDay: "2026-12-17" });
    expect(nextFriendStreak({ count: 4, lastDay: "2026-12-16" }, "2026-12-17")).toEqual({ count: 5, lastDay: "2026-12-17" });
    expect(nextFriendStreak({ count: 5, lastDay: "2026-12-17" }, "2026-12-17")).toEqual({ count: 5, lastDay: "2026-12-17" }); // same day twice
    expect(nextFriendStreak({ count: 9, lastDay: "2026-12-14" }, "2026-12-17")).toEqual({ count: 1, lastDay: "2026-12-17" }); // broken
    expect(nextFriendStreak({ count: 1, lastDay: "2026-12-31" }, "2027-01-01").count).toBe(2); // across the year
  });
  it("show 0 once a day passed without both", () => {
    expect(friendStreakOn({ count: 4, lastDay: "2026-12-16" }, "2026-12-17")).toBe(4);
    expect(friendStreakOn({ count: 4, lastDay: "2026-12-15" }, "2026-12-17")).toBe(0);
    expect(friendStreakOn({ count: 4, lastDay: null }, "2026-12-17")).toBe(0);
  });
  it("are capped at 5", () => {
    expect(MAX_FRIEND_STREAKS).toBe(5);
    expect(canStartMore([fs({}), fs({}), fs({}), fs({})])).toBe(true);
    expect(canStartMore([fs({}), fs({}), fs({}), fs({}), fs({})])).toBe(false);
  });
  it("report only today or yesterday", () => {
    expect(checkinDay("2026-12-17", "2026-12-17")).toBe("2026-12-17");
    expect(checkinDay("2026-12-16", "2026-12-17")).toBe("2026-12-16");
    expect(checkinDay("2026-12-10", "2026-12-17")).toBeNull();
    expect(checkinDay("", "2026-12-17")).toBeNull();
  });
  it("pick the longest living friend streak for the reminder", () => {
    const list = [fs({ name: "A", count: 2 }), fs({ name: "B", count: 7 }), fs({ name: "C", count: 9, lastDay: "2026-12-10" }), fs({ name: "D", status: "pending", count: 20 })];
    expect(friendAtRisk(list, "2026-12-17")).toEqual({ name: "B", count: 7 });
    expect(friendAtRisk([], "2026-12-17")).toBeNull();
  });
  it("add '<friend> is waiting for you' to tonight's reminders", () => {
    const now = atLocal("2026-12-17", [10, 0]);
    const p = planReminders({ streak: { count: 5, last: "2026-12-16" }, freezes: 0 }, now, [fs({ name: "Sara", count: 4 })]);
    const f = p.find((r) => r.kind === "friend")!;
    expect(f).toMatchObject({ n: 4, friend: "Sara" });
    expect(f.at).toEqual(atLocal("2026-12-17", [20, 15]));
    const [title] = EXTRA_TEXT.en.friends.notif[0];
    expect(fillMessage(title, f.n, String, f.friend)).toBe("🤝 Sara is waiting for you!");
    for (const l of ["fa", "ps", "en"] as const) expect(JSON.stringify(EXTRA_TEXT[l].friends)).not.toMatch(/duo/i);
  });
});

describe("update prompt", () => {
  it("asks when a newer build exists and forces it below the minimum", () => {
    expect(updateNeed(1000, { latest_code: 1000, min_code: 0 })).toBe("none");
    expect(updateNeed(902, { latest_code: 1000, min_code: 0 })).toBe("optional");
    expect(updateNeed(902, { latest_code: 1000, min_code: 950 })).toBe("required");
    expect(updateNeed(1100, { latest_code: 1000, min_code: 0 })).toBe("none");
    expect(updateNeed(902, null)).toBe("none"); // offline / no table
    expect(updateNeed(NaN, { latest_code: 1000, min_code: 0 })).toBe("none");
  });
  it("lets 'Later' rest for a day per version", () => {
    const now = 1_800_000_000_000;
    expect(laterAllows(null, 1000, now)).toBe(true);
    expect(laterAllows({ code: 1000, at: now - 1000 }, 1000, now)).toBe(false);
    expect(laterAllows({ code: 1000, at: now - LATER_MS }, 1000, now)).toBe(true);
    expect(laterAllows({ code: 1000, at: now }, 1100, now)).toBe(true); // a newer version asks again
  });
  it("opens the MyAppKhana page in the learner's language", () => {
    expect(storeUrlFor("https://myappkhana.com/fa/app/barfi", "ps")).toBe("https://myappkhana.com/ps/app/barfi");
    expect(storeUrlFor("https://myappkhana.com/fa/app/barfi", "fa")).toBe("https://myappkhana.com/fa/app/barfi");
    expect(storeUrlFor("https://example.com/x", "ps")).toBe("https://example.com/x");
  });
});
