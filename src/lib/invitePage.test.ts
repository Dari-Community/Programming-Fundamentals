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

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

function open(url: string, userAgent: string) {
  const dom = new JSDOM(read("public/i/index.html"), { url, runScripts: "dangerously", virtualConsole: new VirtualConsole(),
    beforeParse: (w: Window) => Object.defineProperty(w.navigator, "userAgent", { value: userAgent }) });
  const d = dom.window.document;
  const $ = (id: string) => d.getElementById(id)!;
  return { d, $, shown: (id: string) => !$(id).hidden, href: (id: string) => $(id).getAttribute("href") ?? "" };
}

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

  it("on an iPhone or a computer, the website is the way in (no Android app buttons)", () => {
    const p = open("https://barfiaf.vercel.app/i/K7M2QX/", IPHONE);
    expect(p.shown("open")).toBe(false);
    expect(p.shown("get")).toBe(false);
    expect(p.$("web").className).toBe("btn");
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
