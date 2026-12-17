// The Android app must always get past its loading screen, also on the very first start with no saved session.
// 0.11.2 waited forever: the Supabase session storage resolved a promise with the Capacitor Preferences plugin, a Proxy
// that answers `then`, so reading the (absent) session never finished. These tests run the real @capacitor/core in
// "android" mode with a fake native side that answers only the plugin's real methods, as the Android bridge does.
import { afterEach, describe, expect, it, vi } from "vitest";

const native = vi.hoisted(() => {
  const store = new Map<string, string>();
  const calls: string[] = [];
  const g = globalThis as Record<string, unknown>;
  g.androidBridge = { postMessage: () => {} };
  g.Capacitor = {
    PluginHeaders: [{ name: "Preferences", methods: ["get", "set", "remove", "keys", "clear"].map((name) => ({ name, rtype: "promise" })) }],
    nativePromise: async (plugin: string, method: string, o: { key: string; value?: string }) => {
      calls.push(`${plugin}.${method}`);
      if (method === "get") return { value: store.get(o.key) ?? null };
      if (method === "set") { store.set(o.key, o.value ?? ""); return; }
      if (method === "remove") { store.delete(o.key); return; }
      return new Promise(() => {}); // an unknown method: the Android bridge only logs it and never answers
    },
  };
  return { store, calls };
});

const within = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([p.then((v) => ({ done: true as const, v })), new Promise<{ done: false }>((r) => setTimeout(() => r({ done: false }), ms))]);

afterEach(() => { vi.useRealTimers(); native.store.clear(); });

describe("app start on Android (first launch, no session)", () => {
  it("really runs as the native app here", async () => {
    const { Capacitor } = await import("@capacitor/core");
    expect(Capacitor.getPlatform()).toBe("android");
  });

  it("the root cause: a promise resolved with the Preferences plugin never settles", async () => {
    const { Preferences } = await import("@capacitor/preferences");
    // Capacitor's `Preferences.then()` rejects its own promise and never calls back the one waiting on it.
    const seen: unknown[] = [];
    const swallow = (e: unknown) => { seen.push(e); };
    process.on("unhandledRejection", swallow);
    const r = await within(Promise.resolve().then(() => Preferences), 200);
    process.off("unhandledRejection", swallow);
    expect(r.done).toBe(false);
    expect(String(seen[0])).toContain('"Preferences.then()" is not implemented on android');
  });

  it("reads no session quickly, and keeps a session in the app's storage", async () => {
    const { nativeAuthStorage } = await import("./authStorage");
    const s = nativeAuthStorage();
    const first = await within(s.getItem("barfi-auth"), 1000);
    expect(first).toEqual({ done: true, v: null });
    await s.setItem("barfi-auth", "session");
    expect(native.store.get("barfi-auth")).toBe("session");
    expect(await s.getItem("barfi-auth")).toBe("session");
    await s.removeItem("barfi-auth");
    expect(native.store.has("barfi-auth")).toBe(false);
    expect(native.calls).not.toContain("Preferences.then");
  });

  it("falls back to localStorage when the app's storage never answers", async () => {
    const { dualAuthStorage } = await import("./authStorage");
    const m = new Map([["barfi-auth", "old"]]);
    const local = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } };
    const s = dualAuthStorage(() => new Promise(() => {}), () => local, 50);
    expect(await within(s.getItem("barfi-auth"), 1000)).toEqual({ done: true, v: "old" });
    expect(await within(s.getItem("none"), 1000)).toEqual({ done: true, v: null });
    expect((await within(s.setItem("k", "v"), 1000)).done).toBe(true);
  });

  it("opens the app after AUTH_CHECK_WAIT even if the session is never read", async () => {
    vi.useFakeTimers();
    const { useCloud, checkAuthWithin, AUTH_CHECK_WAIT } = await import("./supabase");
    useCloud.setState({ checked: false, user: null });
    checkAuthWithin();
    vi.advanceTimersByTime(AUTH_CHECK_WAIT - 1);
    expect(useCloud.getState().checked).toBe(false);
    vi.advanceTimersByTime(1);
    expect(useCloud.getState().checked).toBe(true);
  });

  it("the app start sets that deadline before loading sync", async () => {
    const { readFileSync } = await import("node:fs");
    const main = readFileSync(new URL("../main.tsx", import.meta.url), "utf8");
    expect(main.indexOf("checkAuthWithin();")).toBeGreaterThan(-1);
    expect(main.indexOf("checkAuthWithin();")).toBeLessThan(main.indexOf('import("./lib/sync")'));
  });
});
