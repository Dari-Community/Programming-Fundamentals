import { beforeEach, describe, expect, it } from "vitest";
import { parseInviteCode, inviteCodeFromLocation, inviteLink, isInviteCode, shouldShowInvitePopup, invitePopupSeen, markInvitePopupSeen,
  nudgeState, recordNudge, loadNudgeLog, savePendingInvite, pendingInvite, clearPendingInvite, deviceId, CODE_ALPHABET } from "./invite";
import { cohortZones, cohortMove, cohortNextLeague } from "./cohorts";
import { cohortResult } from "./leaderboard";
import { BUDDY_TEXT } from "../i18n/buddies";

beforeEach(() => localStorage.clear());

describe("invite codes", () => {
  it("accepts a code typed in any case, with spaces or dashes", () => {
    expect(parseInviteCode("k7m2qx")).toBe("K7M2QX");
    expect(parseInviteCode(" K7M-2QX ")).toBe("K7M2QX");
    expect(parseInviteCode("k7m 2qx")).toBe("K7M2QX");
  });
  it("accepts Persian and Arabic-Indic digits", () => {
    expect(parseInviteCode("K۷M۲QX")).toBe("K7M2QX");
    expect(parseInviteCode("K٧M٢QX")).toBe("K7M2QX");
  });
  it("reads the code out of a pasted invite link", () => {
    expect(parseInviteCode("https://barfiaf.vercel.app/i/K7M2QX")).toBe("K7M2QX");
    expect(parseInviteCode("Join me! https://barfiaf.vercel.app/i/k7m2qx/")).toBe("K7M2QX");
    expect(parseInviteCode("https://barfiaf.vercel.app/?invite=K7M2QX")).toBe("K7M2QX");
  });
  it("rejects wrong lengths and look-alike characters (0, O, 1, I, L)", () => {
    for (const bad of ["", "K7M2Q", "K7M2QXX", "K0M2QX", "KOM2QX", "K1M2QX", "KIM2QX", "KLM2QX", "K7M2Q!", null, undefined]) expect(parseInviteCode(bad as string)).toBeNull();
    expect(CODE_ALPHABET).not.toMatch(/[01OIL]/);
    expect(isInviteCode("K7M2QX")).toBe(true);
  });
  it("builds the public link and finds the code in the page address", () => {
    expect(inviteLink("K7M2QX")).toBe("https://barfiaf.vercel.app/i/K7M2QX");
    expect(inviteCodeFromLocation("/i/K7M2QX", "")).toBe("K7M2QX");
    expect(inviteCodeFromLocation("/i/k7m2qx/", "")).toBe("K7M2QX");
    expect(inviteCodeFromLocation("/barfi/i/K7M2QX", "", "/barfi/")).toBe("K7M2QX");
    expect(inviteCodeFromLocation("/", "?invite=K7M2QX")).toBe("K7M2QX");
    expect(inviteCodeFromLocation("/i/K7M2QX/extra", "")).toBeNull();
    expect(inviteCodeFromLocation("/auth/app", "?code=abc")).toBeNull();
  });
  it("keeps a pending invite through sign-in", () => {
    savePendingInvite("K7M2QX");
    expect(pendingInvite()).toBe("K7M2QX");
    clearPendingInvite();
    expect(pendingInvite()).toBeNull();
  });
  it("keeps one random device id", () => {
    const a = deviceId();
    expect(a).toMatch(/^[0-9a-f]{32}$/);
    expect(deviceId()).toBe(a);
  });
});

describe("invite popup at level 2", () => {
  const base = { userId: "u1", level: 2, code: "K7M2QX", seen: false };
  it("shows from level 2 when signed in and the backend gave a code", () => {
    expect(shouldShowInvitePopup(base)).toBe(true);
    expect(shouldShowInvitePopup({ ...base, level: 5 })).toBe(true);
    expect(shouldShowInvitePopup({ ...base, level: 1 })).toBe(false);
    expect(shouldShowInvitePopup({ ...base, userId: null })).toBe(false);
    expect(shouldShowInvitePopup({ ...base, code: null })).toBe(false);
  });
  it("shows only once per account", () => {
    expect(invitePopupSeen("u1")).toBe(false);
    markInvitePopupSeen("u1");
    expect(invitePopupSeen("u1")).toBe(true);
    expect(shouldShowInvitePopup({ ...base, seen: invitePopupSeen("u1") })).toBe(false);
    expect(invitePopupSeen("u2")).toBe(false);
  });
});

describe("nudge limit in the app", () => {
  const b = { id: "f1", practicedToday: false, nudgedToday: false };
  it("offers a nudge only to a buddy who has not practiced and was not nudged today", () => {
    expect(nudgeState(b, {}, "2026-12-18")).toBe("ready");
    expect(nudgeState({ ...b, practicedToday: true }, {}, "2026-12-18")).toBe("practiced");
    expect(nudgeState({ ...b, nudgedToday: true }, {}, "2026-12-18")).toBe("sent");
  });
  it("remembers today's nudges on this device and forgets old days", () => {
    let log = recordNudge({}, "f1", "2026-12-17");
    expect(nudgeState(b, log, "2026-12-17")).toBe("sent");
    expect(nudgeState(b, log, "2026-12-18")).toBe("ready");
    log = recordNudge(log, "f2", "2026-12-18");
    expect(log).toEqual({ f2: "2026-12-18" });
    expect(loadNudgeLog()).toEqual({ f2: "2026-12-18" });
  });
  it("survives broken saved data", () => {
    localStorage.setItem("barfi-nudges-sent", "[1,2]");
    expect(loadNudgeLog()).toEqual({});
    localStorage.setItem("barfi-nudges-sent", "{oops");
    expect(loadNudgeLog()).toEqual({});
  });
});

describe("league cohorts", () => {
  it("promotes the top 3 with enough XP and demotes the bottom 3 of a full cohort", () => {
    expect(cohortZones(12, "silver")).toEqual({ promote: 3, demote: 3 });
    expect(cohortZones(8, "silver")).toEqual({ promote: 3, demote: 0 });
    expect(cohortZones(12, "bronze").demote).toBe(0);
    expect(cohortZones(12, "diamond").promote).toBe(0);
    expect(cohortZones(2, "gold").promote).toBe(1);
    expect(cohortMove(3, 12, "silver", 200)).toBe("up");
    expect(cohortMove(3, 12, "silver", 20)).toBe("stay");
    expect(cohortMove(4, 12, "silver", 200)).toBe("stay");
    expect(cohortMove(10, 12, "silver", 200)).toBe("down");
    expect(cohortMove(5, 12, "silver", 0)).toBe("down");
    expect(cohortMove(12, 12, "bronze", 0)).toBe("stay");
    expect(cohortNextLeague("gold", 1, 11, 300)).toBe("sapphire");
    expect(cohortNextLeague("diamond", 1, 11, 300)).toBe("diamond");
    expect(cohortNextLeague("bronze", 11, 11, 0)).toBe("bronze");
  });
  it("turns the server's cohort into a ranked table with the learner marked", () => {
    const rows = [
      { cohort_id: "c", user_id: "b", xp: 120, display_name: "Bano", avatar: null, level: 3 },
      { cohort_id: "c", user_id: "a", xp: 300, display_name: "Ahmad", avatar: null, level: 4 },
      { cohort_id: "c", user_id: "me", xp: 120, display_name: "", avatar: null, level: 2 },
    ];
    const r = cohortResult(rows, "me", "2026-12-14", "silver");
    if (r.status !== "ok") throw new Error("not ok");
    expect(r.cohort).toBe(true);
    expect(r.rows.map((x) => [x.user_id, x.rank])).toEqual([["a", 1], ["b", 2], ["me", 3]]);
    expect(r.myRank).toBe(3);
    expect(r.rows[2]).toMatchObject({ me: true, name: "—" });
  });
});

describe("texts", () => {
  it("has every study buddy text in Dari, Pashto and English", () => {
    const keys = Object.keys(BUDDY_TEXT.en).sort();
    expect(Object.keys(BUDDY_TEXT.fa).sort()).toEqual(keys);
    expect(Object.keys(BUDDY_TEXT.ps).sort()).toEqual(keys);
    expect(BUDDY_TEXT.fa.prize).toContain("۲۰۰");
    expect(BUDDY_TEXT.ps.prize).toContain("۲۰۰");
    expect(BUDDY_TEXT.en.prize).toContain("200");
  });
});
