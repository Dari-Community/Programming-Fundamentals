// Deferred invites (lib/deferredInvite.ts): the clipboard line, the device hint, matching the invite page's pending
// claim, and the first-launch flow that turns either into a pending invite.
import { describe, expect, it } from "vitest";
import { clipboardLine, inviteFromClipboard, parseAndroidUA, screenKey, scoreClaim, pickClaim, findDeferredInvite, deviceHint, CLAIM_TTL_MS, type Claim, type DeviceHint } from "./deferredInvite";
import { parseInviteCode } from "./invite";

const T1 = "0123456789abcdef0123456789abcdef", T2 = "fedcba9876543210fedcba9876543210", T3 = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const NOW = Date.parse("2026-12-19T08:00:00Z");
const ago = (min: number) => new Date(NOW - min * 60_000).toISOString();
const PHONE: DeviceHint = { model: "sm a145f", os: "14", screen: "412x915@2.63", lang: "fa-AF", tz: "Asia/Kabul" };

describe("invite codes and the clipboard line", () => {
  it("reads codes typed, pasted or linked (Persian digits, dashes, lower case)", () => {
    expect(parseInviteCode("k7m-2qx")).toBe("K7M2QX");
    expect(parseInviteCode("K7M۲QX")).toBe("K7M2QX");
    expect(parseInviteCode("https://barfiaf.vercel.app/i/K7M2QX?t=" + T1)).toBe("K7M2QX");
    expect(parseInviteCode("K7M2Q0")).toBeNull(); // 0 is not in the alphabet
  });

  it("the line the invite page copies gives back the code and token", () => {
    const line = clipboardLine("https://barfiaf.vercel.app", "K7M2QX", T1);
    expect(inviteFromClipboard(line)).toEqual({ code: "K7M2QX", token: T1 });
    expect(inviteFromClipboard("look: https://barfiaf.vercel.app/i/k7m2qx and more")).toEqual({ code: "K7M2QX", token: null });
    expect(inviteFromClipboard("https://barfiaf.vercel.app/i/K7M2QX?t=not-a-token")).toEqual({ code: "K7M2QX", token: null });
  });

  it("ignores clipboards with no invite in them", () => {
    for (const t of [null, "", "hello", "K7M2QX", "https://example.com/x/K7M2QX", "https://barfiaf.vercel.app/i/K7M2Q"]) expect(inviteFromClipboard(t)).toBeNull();
  });
});

describe("the device hint", () => {
  it("reads the model and Android version from the app's WebView user agent", () => {
    expect(parseAndroidUA("Mozilla/5.0 (Linux; Android 14; SM-A145F Build/UP1A.231005.007; wv) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36"))
      .toEqual({ model: "sm a145f", os: "14" });
    expect(parseAndroidUA("Mozilla/5.0 (Linux; Android 9; Redmi Note 7) AppleWebKit/537.36")).toEqual({ model: "redmi note 7", os: "9" });
  });

  it("knows nothing from a reduced or non-Android user agent", () => {
    expect(parseAndroidUA("Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36")).toEqual({});
    expect(parseAndroidUA("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toEqual({});
  });

  it("writes the screen the same way in portrait and landscape", () => {
    expect(screenKey(412, 915, 2.625)).toBe("412x915@2.63");
    expect(screenKey(915, 412, 2.625)).toBe("412x915@2.63");
    expect(screenKey(0, 0, 1)).toBeUndefined();
  });

  it("prefers client hints (Chrome hides the model in its user agent)", async () => {
    const nav = { userAgent: "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36", language: "fa-AF",
      userAgentData: { getHighEntropyValues: async () => ({ model: "SM-A145F", platformVersion: "14.0.0" }) } } as unknown as Navigator;
    const h = await deviceHint(nav, { width: 412, height: 915 }, 2.625);
    expect(h).toMatchObject({ model: "sm a145f", os: "14", screen: "412x915@2.63", lang: "fa-AF" });
  });
});

describe("matching the invite page's claim", () => {
  const claim = (token: string, code: string, hint: DeviceHint, min = 10): Claim => ({ token, code, hint, createdAt: ago(min) });

  it("takes the claim made by the same phone", () => {
    expect(pickClaim(PHONE, [claim(T1, "K7M2QX", PHONE)], NOW)?.token).toBe(T1);
    // The browser could not tell the model (reduced UA, no client hints): the screen and the rest still match.
    expect(pickClaim(PHONE, [claim(T1, "K7M2QX", { screen: PHONE.screen, lang: "fa-IR", tz: "Asia/Kabul" })], NOW)?.code).toBe("K7M2QX");
  });

  it("never takes a claim on the shared IP address alone, or from another phone", () => {
    expect(scoreClaim(PHONE, {})).toBe(-1);
    expect(scoreClaim(PHONE, { lang: "fa", tz: "Asia/Kabul" })).toBe(-1);
    expect(pickClaim(PHONE, [claim(T1, "K7M2QX", { ...PHONE, model: "pixel 8" })], NOW)).toBeNull();
    expect(pickClaim(PHONE, [claim(T1, "K7M2QX", { ...PHONE, screen: "360x800@3" })], NOW)).toBeNull();
    expect(pickClaim(PHONE, [claim(T1, "K7M2QX", { ...PHONE, os: "11" })], NOW)).toBeNull();
  });

  it("drops expired claims and bad rows", () => {
    expect(pickClaim(PHONE, [claim(T1, "K7M2QX", PHONE, CLAIM_TTL_MS / 60_000 + 1)], NOW)).toBeNull();
    expect(pickClaim(PHONE, [claim("short", "K7M2QX", PHONE), claim(T2, "nope", PHONE)], NOW)).toBeNull();
  });

  it("prefers the better match, and picks nobody when two friends' codes fit equally", () => {
    const weak = claim(T1, "AAAAAA", { screen: PHONE.screen }, 5), strong = claim(T2, "K7M2QX", PHONE, 60);
    expect(pickClaim(PHONE, [weak, strong], NOW)?.code).toBe("K7M2QX");
    expect(pickClaim(PHONE, [claim(T1, "AAAAAA", PHONE, 5), claim(T2, "K7M2QX", PHONE, 50)], NOW)).toBeNull();
    // The same code twice (the page opened twice) is not a tie: the newest is taken.
    expect(pickClaim(PHONE, [claim(T1, "K7M2QX", PHONE, 5), claim(T2, "K7M2QX", PHONE, 50)], NOW)?.token).toBe(T1);
  });
});

describe("first launch", () => {
  const deps = (o: Partial<Parameters<typeof findDeferredInvite>[0]> & { used?: string[] } = {}) => {
    const used = o.used ?? [];
    return { used, d: {
      readClipboard: async () => null as string | null,
      hint: async () => PHONE,
      candidates: async () => [] as Claim[],
      consume: async (t: string) => { used.push(t); return "K7M2QX"; },
      now: NOW, ...o,
    } };
  };

  it("uses the clipboard first and marks its claim used", async () => {
    const { d, used } = deps({ readClipboard: async () => clipboardLine("https://barfiaf.vercel.app", "K7M2QX", T1), candidates: async () => { throw new Error("not asked"); } });
    expect(await findDeferredInvite(d)).toEqual({ code: "K7M2QX", via: "clipboard" });
    expect(used).toEqual([T1]);
  });

  it("else takes the matching claim from the same network", async () => {
    const { d, used } = deps({ candidates: async () => [{ token: T3, code: "K7M2QX", hint: PHONE, createdAt: ago(30) }] });
    expect(await findDeferredInvite(d)).toEqual({ code: "K7M2QX", via: "claim" });
    expect(used).toEqual([T3]);
  });

  it("finds nothing when no claim fits, or another phone took it first", async () => {
    expect(await findDeferredInvite(deps({ candidates: async () => [{ token: T3, code: "K7M2QX", hint: { model: "x" }, createdAt: ago(30) }] }).d)).toBeNull();
    expect(await findDeferredInvite(deps({ candidates: async () => [{ token: T3, code: "K7M2QX", hint: PHONE, createdAt: ago(30) }], consume: async () => null }).d)).toBeNull();
  });

  it("never throws (no clipboard permission, offline)", async () => {
    const { d } = deps({ readClipboard: async () => { throw new Error("denied"); }, candidates: async () => { throw new Error("offline"); } });
    expect(await findDeferredInvite(d)).toBeNull();
  });
});

describe("the share text invites a download", () => {
  it("is in the learner's language with English after it, and names the code", async () => {
    const { BUDDY_TEXT, inviteShareText } = await import("../i18n/buddies");
    const fa = inviteShareText(BUDDY_TEXT.fa, "K7M2QX");
    expect(fa.indexOf("برفی را نصب کن")).toBe(0);
    expect(fa).toContain("Install Barfi");
    expect(fa.match(/K7M2QX/g)).toHaveLength(2);
    expect(inviteShareText(BUDDY_TEXT.ps, "K7M2QX")).toContain("برفي ولګوه");
    expect(inviteShareText(BUDDY_TEXT.en, "K7M2QX")).not.toContain("\n\n");
  });
});
