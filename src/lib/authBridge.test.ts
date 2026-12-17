// Google sign-in in the app returns through the https bridge page, which opens af.barfi.app://login-callback.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { APP_SCHEME, NATIVE_AUTH_BRIDGE, NATIVE_AUTH_CALLBACK, PUBLIC_SITE } from "./platform";

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

describe("app sign-in bridge", () => {
  it("returns to an https page on the public site, which hands over to the app's scheme", () => {
    expect(NATIVE_AUTH_BRIDGE).toBe(`${PUBLIC_SITE}auth/app/`);
    expect(NATIVE_AUTH_BRIDGE.startsWith("https://")).toBe(true);
    expect(NATIVE_AUTH_CALLBACK).toBe("af.barfi.app://login-callback");
  });

  it("the bridge page opens the app by intent on Android and by scheme elsewhere, with a button", () => {
    const html = read("public/auth/app/index.html");
    expect(html).toContain(`var SCHEME = "${APP_SCHEME}", PACKAGE = "af.barfi.app", HOST = "login-callback"`);
    expect(html).toContain('"intent://" + HOST + "?" + query + "#Intent;scheme=" + SCHEME + ";package=" + PACKAGE +');
    expect(html).toContain('";S.browser_fallback_url=" + encodeURIComponent(fallback) + ";end"');
    expect(html).toContain('SCHEME + "://" + HOST + "?" + query');
    expect(html).toContain('id="open"');
    expect(html).toContain('content="no-referrer"');
    // The code is never logged or sent anywhere.
    expect(html).not.toMatch(/console\.|fetch\(|XMLHttpRequest|sendBeacon/);
  });

  it("Vercel serves the bridge page itself, not the app shell", () => {
    const rewrites: { source: string; destination: string }[] = JSON.parse(read("vercel.json")).rewrites;
    const bridge = rewrites.findIndex((r) => r.source === "/auth/app");
    const shell = rewrites.findIndex((r) => r.destination === "/index.html");
    expect(bridge).toBeGreaterThanOrEqual(0);
    expect(rewrites[bridge].destination).toBe("/auth/app/index.html");
    expect(bridge).toBeLessThan(shell);
  });

  it("the Android manifest opens the app for the literal scheme", () => {
    const manifest = read("android/app/src/main/AndroidManifest.xml");
    expect(manifest).toContain('<data android:scheme="af.barfi.app" android:host="login-callback" />');
  });
});
