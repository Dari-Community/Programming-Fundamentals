// The study buddy invite link (https://barfiaf.vercel.app/i/CODE) for someone without the app: Vercel and the website's
// service worker answer it with the static invite page (public/i/index.html), which shows the code and offers to open
// the Android app, get it, or carry on in the website with the invite kept (/?invite=CODE). With the app installed, the
// verified App Link (AndroidManifest.xml + assetlinks.json) opens the app instead.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
// @ts-expect-error jsdom ships no type declarations (and @types/jsdom is not a dependency)
import { JSDOM, VirtualConsole } from "jsdom";
import { swNavigateDenylist } from "../build/swDenylist";
import { inviteCodeFromLocation } from "./invite";
import { deviceHint, inviteFromClipboard, scoreClaim } from "./deferredInvite";
import { inviteConfigScript } from "../build/inviteConfig";

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";
const WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const WEBVIEW = "Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP2A.240805.005; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

type Opts = { cfg?: { url: string; key: string } | null; fetched?: { url: string; init: RequestInit }[]; copied?: string[]; screen?: { width: number; height: number }; dpr?: number };
function open(url: string, userAgent: string, o: Opts = {}) {
  const dom = new JSDOM(read("public/i/index.html"), { url, runScripts: "dangerously", virtualConsole: new VirtualConsole(),
    beforeParse: (w: Window & { BARFI_INVITE_CFG?: unknown }) => {
      Object.defineProperty(w.navigator, "userAgent", { value: userAgent });
      Object.defineProperty(w.navigator, "language", { value: "fa-AF" });
      if (o.cfg !== undefined) w.BARFI_INVITE_CFG = o.cfg;
      if (o.screen) for (const k of ["width", "height"] as const) Object.defineProperty(w.screen, k, { value: o.screen[k] });
      if (o.dpr) Object.defineProperty(w, "devicePixelRatio", { value: o.dpr });
      Object.defineProperty(w, "fetch", { value: (u: string, init: RequestInit) => { o.fetched?.push({ url: u, init }); return Promise.resolve({ ok: true }); } });
      Object.defineProperty(w.navigator, "clipboard", { value: { writeText: (t: string) => { o.copied?.push(t); return Promise.resolve(); } } });
    } });
  const d = dom.window.document;
  const $ = (id: string) => d.getElementById(id)!;
  return { d, $, shown: (id: string) => !$(id).hidden, href: (id: string) => $(id).getAttribute("href") ?? "" };
}
const tick = () => new Promise((r) => setTimeout(r, 20));

describe("invite page (public/i/index.html)", () => {
  it("shows the code and, on Android, opens the app with the same link (falling back to this page)", () => {
    const p = open("https://barfiaf.vercel.app/i/k7m2qx", ANDROID);
    expect(p.$("code").textContent).toBe("K7M2QX");
    expect(p.shown("open")).toBe(true);
    expect(p.href("open")).toBe("intent://barfiaf.vercel.app/i/K7M2QX#Intent;scheme=https;package=af.barfi.app;S.browser_fallback_url="
      + encodeURIComponent("https://barfiaf.vercel.app/i/K7M2QX?noapp=1") + ";end");
    expect(p.shown("get")).toBe(true);
    expect(p.href("get")).toMatch(/^https:\/\/github\.com\/Laal-Community\/barfi\/releases\/latest\/download\/barfi\.apk$/);
    expect(p.href("web")).toBe("/?invite=K7M2QX");
    expect(p.shown("after")).toBe(true);
  });

  it("without the app on Android, offers getting it and the website, not opening it again", () => {
    const p = open("https://barfiaf.vercel.app/i/K7M2QX?noapp=1", ANDROID);
    expect(p.shown("open")).toBe(false);
    expect(p.shown("get")).toBe(true);
    expect(p.href("web")).toBe("/?invite=K7M2QX");
    expect(p.d.defaultView!.location.pathname).toBe("/i/K7M2QX");
  });

  it("leads with downloading the app (the APK and the AppKhana listing), the website second", () => {
    const p = open("https://barfiaf.vercel.app/i/K7M2QX", ANDROID);
    const order = [...p.d.querySelectorAll("a.btn")].map((a) => a.id);
    expect(order.slice(0, 2)).toEqual(["get", "store"]);
    expect(p.$("get").className).toContain("big");
    expect(p.$("get").textContent).toContain("Download the Barfi app");
    expect(p.href("store")).toBe("https://myappkhana.com/en/app/barfi");
    expect(p.$("web").textContent).toContain("Open in the browser");
  });

  it("on an iPhone the website is the way in (no Android app buttons)", () => {
    const p = open("https://barfiaf.vercel.app/i/K7M2QX/", IPHONE);
    expect(p.shown("open")).toBe(false);
    expect(p.shown("get")).toBe(false);
    expect(p.shown("store")).toBe(false);
    expect(p.$("web").className).toBe("btn");
    expect(p.href("web")).toBe("/?invite=K7M2QX");
  });

  it("on a computer it offers the download (to send to a phone) and the website", () => {
    const p = open("https://barfiaf.vercel.app/i/K7M2QX", WINDOWS);
    expect(p.shown("get")).toBe(true);
    expect(p.shown("open")).toBe(false);
    expect(p.href("web")).toBe("/?invite=K7M2QX");
  });

  it("reads Persian digits and dashes, and says so when the link is broken", () => {
    expect(open("https://barfiaf.vercel.app/i/K7M-2QX", IPHONE).$("code").textContent).toBe("K7M2QX");
    const bad = open("https://barfiaf.vercel.app/i/K7M2Q", ANDROID);
    expect(bad.shown("codeBox")).toBe(false);
    expect(bad.shown("open")).toBe(false);
    expect(bad.href("web")).toBe("/");
  });

  it("hands the website a link the app reads (?invite=CODE kept through sign-in)", () => {
    expect(inviteCodeFromLocation("/", "?invite=K7M2QX")).toBe("K7M2QX");
  });
});

describe("deferred invite: the invite page's claim and clipboard line", () => {
  const CFG = { url: "https://example.supabase.co", key: "sb_publishable_abcdefghijklmnopqrstuvwxyz" };

  it("on Android, records a pending claim with the same device hint the app computes", async () => {
    const fetched: { url: string; init: RequestInit }[] = [];
    open("https://barfiaf.vercel.app/i/K7M2QX", ANDROID, { cfg: CFG, fetched, screen: { width: 412, height: 915 }, dpr: 2.625 });
    await tick();
    expect(fetched).toHaveLength(1);
    expect(fetched[0].url).toBe("https://example.supabase.co/rest/v1/rpc/referral_link_open");
    expect((fetched[0].init.headers as Record<string, string>).apikey).toBe(CFG.key);
    const body = JSON.parse(String(fetched[0].init.body));
    expect(body.p_code).toBe("K7M2QX");
    expect(body.p_token).toMatch(/^[0-9a-f]{32}$/);
    // The app on the same phone (its WebView tells the model the browser hid) computes a hint that fits.
    const app = await deviceHint({ userAgent: WEBVIEW, language: "fa-AF" } as Navigator, { width: 412, height: 915 }, 2.625);
    expect(body.p_hint.screen).toBe(app.screen);
    expect(body.p_hint.lang).toBe(app.lang);
    expect(body.p_hint.tz).toBe(app.tz);
    expect(body.p_hint.model).toBe(app.model);
    expect(body.p_hint.os).toBe(app.os);
    expect(scoreClaim(app, body.p_hint)).toBeGreaterThan(0);
  });

  it("tapping Download copies a line the app reads back (code and the same token)", async () => {
    const fetched: { url: string; init: RequestInit }[] = [], copied: string[] = [];
    const p = open("https://barfiaf.vercel.app/i/K7M2QX", ANDROID, { cfg: CFG, fetched, copied });
    await tick();
    (p.$("get") as HTMLAnchorElement).dispatchEvent(new p.d.defaultView!.MouseEvent("click", { cancelable: true }));
    const line = copied.at(-1)!;
    expect(inviteFromClipboard(line)).toEqual({ code: "K7M2QX", token: JSON.parse(String(fetched[0].init.body)).p_token });
  });

  it("records nothing off Android or without the config", async () => {
    const fetched: { url: string; init: RequestInit }[] = [];
    open("https://barfiaf.vercel.app/i/K7M2QX", IPHONE, { cfg: CFG, fetched });
    open("https://barfiaf.vercel.app/i/K7M2QX", ANDROID, { cfg: null, fetched });
    open("https://barfiaf.vercel.app/i/K7M2Q", ANDROID, { cfg: CFG, fetched });
    await tick();
    expect(fetched).toHaveLength(0);
  });

  it("the build writes /i/config.js only with a real address and key", () => {
    expect(inviteConfigScript({ VITE_SUPABASE_URL: "https://x.supabase.co/", VITE_SUPABASE_ANON_KEY: CFG.key })).toContain('{"url":"https://x.supabase.co","key":"sb_publishable_abcdefghijklmnopqrstuvwxyz"}');
    expect(inviteConfigScript({})).toContain("BARFI_INVITE_CFG = null");
    expect(inviteConfigScript({ VITE_SUPABASE_URL: "javascript:alert(1)", VITE_SUPABASE_ANON_KEY: CFG.key })).toContain("= null");
    expect(read("public/i/index.html")).toContain('<script src="/i/config.js"></script>');
  });
});

describe("invite links are routed to the invite page, and the app claims them", () => {
  it("Vercel rewrites /i/CODE to the invite page before the app shell catch-all", () => {
    const rewrites: { source: string; destination: string }[] = JSON.parse(read("vercel.json")).rewrites;
    const at = (src: string) => rewrites.findIndex((r) => r.source === src);
    for (const s of ["/i/:code", "/i/:code/"]) {
      expect(at(s), s).toBeGreaterThanOrEqual(0);
      expect(rewrites[at(s)].destination).toBe("/i/index.html");
      expect(at(s)).toBeLessThan(rewrites.findIndex((r) => r.destination === "/index.html"));
    }
  });

  it("the website's service worker leaves /i/… to the network (and still serves the app shell elsewhere)", () => {
    const vite = read("vite.config.ts");
    expect(vite).toMatch(/swNavigateDenylist\(base, \[[^\]]*"i"[^\]]*\]\)/);
    const deny = swNavigateDenylist("/", ["i"]);
    const denied = (p: string) => deny.some((r) => r.test(p));
    for (const p of ["/i/K7M2QX", "/i/K7M2QX/", "/i/K7M2QX?noapp=1", "/i"]) expect(denied(p), p).toBe(true);
    for (const p of ["/", "/index.html", "/img/x.webp", "/?invite=K7M2QX", "/info"]) expect(denied(p), p).toBe(false);
  });

  it("the Android app has a verified App Link for https://barfiaf.vercel.app/i/ and assetlinks.json vouches for it", () => {
    const manifest = read("android/app/src/main/AndroidManifest.xml");
    const filter = manifest.match(/<intent-filter android:autoVerify="true">(?:(?!<\/intent-filter>)[\s\S])*pathPrefix="\/i\/"[\s\S]*?<\/intent-filter>/);
    expect(filter).not.toBeNull();
    expect(filter![0]).toContain('android:scheme="https"');
    expect(filter![0]).toContain('android:host="barfiaf.vercel.app"');
    expect(filter![0]).toContain("android.intent.category.BROWSABLE");
    const links = JSON.parse(read("public/.well-known/assetlinks.json")) as { target: { package_name: string } }[];
    expect(links.some((l) => l.target.package_name === "af.barfi.app")).toBe(true);
  });
});
