// Google sign-in in the Android app: the result comes back by verified App Link (https://barfiaf.vercel.app/auth/app/)
// or through the bridge page (af.barfi.app://login-callback), never stays on the website, and the session is kept in
// the app's own storage.
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
// @ts-expect-error jsdom ships no type declarations (and @types/jsdom is not a dependency)
import { JSDOM, VirtualConsole } from "jsdom";
import { authParams, isAuthReturnUrl, NATIVE_AUTH_BRIDGE } from "./platform";
import { dualAuthStorage, type KeyValue } from "./authStorage";
import { swNavigateDenylist } from "../build/swDenylist";

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const RELEASE_CERT = "68:77:0A:27:42:DA:DE:61:BD:8C:E4:51:C0:7C:BF:57:16:DD:0B:B5:D0:72:09:61:CD:E3:9C:F2:F6:3A:80:E5";

describe("sign-in links the app accepts", () => {
  it("takes the app scheme and the https bridge page, with or without the slash", () => {
    expect(isAuthReturnUrl("af.barfi.app://login-callback?code=abc")).toBe(true);
    expect(isAuthReturnUrl(`${NATIVE_AUTH_BRIDGE}?code=abc`)).toBe(true);
    expect(isAuthReturnUrl("https://barfiaf.vercel.app/auth/app?code=abc")).toBe(true);
    expect(isAuthReturnUrl("https://barfiaf.vercel.app/auth/app#error=access_denied")).toBe(true);
  });

  it("ignores every other link", () => {
    for (const u of ["https://barfiaf.vercel.app/", "https://barfiaf.vercel.app/?code=abc", "https://barfiaf.vercel.app/auth/apple",
      "https://evil.example/auth/app/?code=abc", "http://barfiaf.vercel.app/auth/app/?code=abc", "af.barfi.app://other"]) {
      expect(isAuthReturnUrl(u), u).toBe(false);
    }
  });

  it("reads the code from the query and tokens or errors from the fragment", () => {
    expect(authParams("af.barfi.app://login-callback?code=abc").get("code")).toBe("abc");
    expect(authParams(`${NATIVE_AUTH_BRIDGE}?code=a%2Bb&state=x`).get("code")).toBe("a+b");
    const t = authParams("af.barfi.app://login-callback#access_token=A&refresh_token=R");
    expect([t.get("access_token"), t.get("refresh_token")]).toEqual(["A", "R"]);
    expect(authParams("https://barfiaf.vercel.app/auth/app/?code=q#code=h").get("code")).toBe("q");
    expect(authParams("https://barfiaf.vercel.app/auth/app/#error_description=no").get("error_description")).toBe("no");
  });
});

describe("website service worker", () => {
  const deny = swNavigateDenylist("/", ["privacy", "terms", "auth/app", ".well-known"]);
  // Workbox tests the denylist against pathname + search.
  const denied = (pathAndSearch: string) => deny.some((r) => r.test(pathAndSearch));

  it("leaves the bridge page to the network even with the sign-in code in the query", () => {
    for (const p of ["/auth/app", "/auth/app/", "/auth/app?code=abc", "/auth/app/?code=abc", "/auth/app/index.html?code=abc",
      "/privacy", "/terms?lang=ps", "/.well-known/assetlinks.json"]) expect(denied(p), p).toBe(true);
  });

  it("still answers the app's own pages with the app shell", () => {
    for (const p of ["/", "/?code=abc", "/?u=someone", "/auth", "/auth/apple", "/privacyx", "/xwell-known/a"]) expect(denied(p), p).toBe(false);
  });

  it("works under a sub-path too", () => {
    const sub = swNavigateDenylist("/barfi/", ["auth/app"]);
    expect(sub.some((r) => r.test("/barfi/auth/app?code=1"))).toBe(true);
    expect(sub.some((r) => r.test("/auth/app?code=1"))).toBe(false);
  });
});

describe("website hands an app sign-in back to the app (index.html)", () => {
  const html = read("index.html");
  const script = html.match(/<script>\s*\/\/ A Google sign-in started in the Barfi app[\s\S]*?<\/script>/)![0]
    .replace(/^<script>|<\/script>$/g, "").replace(/%BASE_URL%/g, "/");
  const run = (href: string, opts: { verifier?: boolean; native?: boolean } = {}) => {
    const url = new URL(href);
    const replace = vi.fn();
    const store = new Map<string, string>(opts.verifier ? [["barfi-auth-code-verifier", "v"]] : [["barfi-onboarded", "1"]]);
    const localStorage = { get length() { return store.size; }, key: (i: number) => [...store.keys()][i] ?? null };
    const window = opts.native ? { Capacitor: { isNativePlatform: () => true } } : {};
    new Function("window", "location", "localStorage", script)(window, { pathname: url.pathname, search: url.search, hash: url.hash, replace }, localStorage);
    return replace.mock.calls[0]?.[0] as string | undefined;
  };

  it("sends a code this browser never asked for to the bridge page, with the slash", () => {
    expect(run("https://barfiaf.vercel.app/?code=abc")).toBe("/auth/app/?code=abc");
    expect(run("https://barfiaf.vercel.app/?code=abc#x=1")).toBe("/auth/app/?code=abc#x=1");
  });

  it("leaves the website's own sign-in, the app, and pages without a code alone, and never loops", () => {
    expect(run("https://barfiaf.vercel.app/?code=abc", { verifier: true })).toBeUndefined();
    expect(run("https://localhost/?code=abc", { native: true })).toBeUndefined();
    expect(run("https://barfiaf.vercel.app/?u=someone")).toBeUndefined();
    expect(run("https://barfiaf.vercel.app/#access_token=A")).toBeUndefined();
    expect(run("https://barfiaf.vercel.app/auth/app?code=abc")).toBeUndefined();
    expect(run("https://barfiaf.vercel.app/auth/app/?code=abc")).toBeUndefined();
  });
});

describe("bridge page (public/auth/app/index.html)", () => {
  const html = read("public/auth/app/index.html");
  const open = (url: string, ua: string) => {
    const virtualConsole = new VirtualConsole(); // navigation to intent:// is "not implemented" in jsdom: keep it quiet
    const dom = new JSDOM(html, { url, runScripts: "dangerously", virtualConsole, beforeParse(w: { navigator: Navigator }) { Object.defineProperty(w.navigator, "userAgent", { value: ua }); } });
    return dom.window.document as Document;
  };
  const ANDROID = "Mozilla/5.0 (Linux; Android 14; 23078PND5G Build/UKQ1) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36 XiaoMi/MiuiBrowser/18.6";

  it("on Android the button is an intent:// link for the app's package with a fallback back to this page", () => {
    const doc = open("https://barfiaf.vercel.app/auth/app/?code=abc123", ANDROID);
    const href = doc.getElementById("open")!.getAttribute("href")!;
    expect(href).toBe("intent://login-callback?code=abc123#Intent;scheme=af.barfi.app;package=af.barfi.app;S.browser_fallback_url="
      + encodeURIComponent("https://barfiaf.vercel.app/auth/app/#noapp") + ";end");
    expect(doc.getElementById("scheme")!.getAttribute("href")).toBe("af.barfi.app://login-callback?code=abc123");
    expect(doc.getElementById("alt")!.hidden).toBe(false);
  });

  it("elsewhere the button opens the app's scheme", () => {
    const doc = open("https://barfiaf.vercel.app/auth/app?code=abc123", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)");
    expect(doc.getElementById("open")!.getAttribute("href")).toBe("af.barfi.app://login-callback?code=abc123");
    expect(doc.getElementById("alt")!.hidden).toBe(true);
  });

  it("back from the fallback with no app, it offers the app instead of the button", () => {
    const doc = open("https://barfiaf.vercel.app/auth/app/#noapp", ANDROID);
    expect(doc.getElementById("open")!.hidden).toBe(true);
    expect(doc.getElementById("get")!.hidden).toBe(false);
  });
});

describe("verified App Link", () => {
  it("the manifest opens the app for the bridge page only, verified, and keeps the scheme", () => {
    const m = read("android/app/src/main/AndroidManifest.xml");
    const filter = m.match(/<intent-filter android:autoVerify="true">[\s\S]*?<\/intent-filter>/)![0];
    expect(filter).toContain('<data android:scheme="https" />');
    expect(filter).toContain('<data android:host="barfiaf.vercel.app" />');
    expect(filter).toContain('<data android:path="/auth/app" />');
    expect(filter).toContain('<data android:path="/auth/app/" />');
    expect(filter).not.toMatch(/pathPrefix|pathPattern|scheme="http"/);
    expect(m).toContain('<data android:scheme="af.barfi.app" android:host="login-callback" />');
  });

  it("assetlinks.json vouches for af.barfi.app with the release key, and keeps the TWA entry", () => {
    const links: { relation: string[]; target: { namespace: string; package_name: string; sha256_cert_fingerprints: string[] } }[] =
      JSON.parse(read("public/.well-known/assetlinks.json"));
    const app = links.find((l) => l.target.package_name === "af.barfi.app")!;
    expect(app.relation).toContain("delegate_permission/common.handle_all_urls");
    expect(app.target.namespace).toBe("android_app");
    expect(app.target.sha256_cert_fingerprints).toEqual([RELEASE_CERT]);
    expect(links.some((l) => l.target.package_name === "af.barfi.twa")).toBe(true);
  });

  it("Vercel serves /.well-known as JSON and never as the app shell", () => {
    const v: { rewrites: { source: string; destination: string }[]; headers: { source: string; headers: { key: string; value: string }[] }[] } = JSON.parse(read("vercel.json"));
    const shell = v.rewrites.find((r) => r.destination === "/index.html")!;
    const rx = new RegExp(`^${shell.source}$`);
    expect(rx.test("/.well-known/assetlinks.json")).toBe(false);
    expect(rx.test("/some/page")).toBe(true);
    const h = v.headers.find((x) => x.source === "/.well-known/assetlinks.json")!;
    expect(h.headers).toContainEqual({ key: "Content-Type", value: "application/json" });
  });
});

describe("app session storage", () => {
  const mem = () => {
    const m = new Map<string, string>();
    const kv: KeyValue = {
      get: async ({ key }) => ({ value: m.has(key) ? m.get(key)! : null }),
      set: async ({ key, value }) => { m.set(key, value); },
      remove: async ({ key }) => { m.delete(key); },
    };
    return { m, kv };
  };
  const local = () => { const m = new Map<string, string>(); return { m, ls: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } } }; };

  it("writes to both stores and survives the WebView's storage being cleared", async () => {
    const p = mem(), l = local();
    const s = dualAuthStorage(async () => p.kv, () => l.ls);
    await s.setItem("barfi-auth", "session");
    expect(p.m.get("barfi-auth")).toBe("session");
    expect(l.m.get("barfi-auth")).toBe("session");
    l.m.clear();
    expect(await s.getItem("barfi-auth")).toBe("session");
  });

  it("keeps a session saved before in localStorage, copying it into the app's storage", async () => {
    const p = mem(), l = local();
    l.m.set("barfi-auth", "old");
    const s = dualAuthStorage(async () => p.kv, () => l.ls);
    expect(await s.getItem("barfi-auth")).toBe("old");
    expect(p.m.get("barfi-auth")).toBe("old");
  });

  it("removes from both, and falls back to localStorage when the app's storage fails", async () => {
    const p = mem(), l = local();
    const s = dualAuthStorage(async () => p.kv, () => l.ls);
    await s.setItem("k", "v");
    await s.removeItem("k");
    expect(await s.getItem("k")).toBeNull();
    expect(p.m.size + l.m.size).toBe(0);
    const broken = dualAuthStorage(async () => { throw new Error("no plugin"); }, () => l.ls);
    await broken.setItem("k", "v2");
    expect(await broken.getItem("k")).toBe("v2");
    await broken.removeItem("k");
    expect(await broken.getItem("k")).toBeNull();
  });
});
