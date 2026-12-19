// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { hardRefresh } from "./hardRefresh";

afterEach(() => vi.unstubAllGlobals());

describe("hard refresh", () => {
  it("unregisters service workers, clears every cache, keeps localStorage, then reloads", async () => {
    const unregister = vi.fn(async () => true);
    Object.defineProperty(navigator, "serviceWorker", { value: { getRegistrations: async () => [{ unregister }, { unregister }] }, configurable: true });
    const del = vi.fn(async (_key: string) => true);
    vi.stubGlobal("caches", { keys: async () => ["workbox-precache", "images"], delete: del });
    localStorage.setItem("barfi-progress", "{\"xp\":5}");
    const reload = vi.fn();
    await hardRefresh(reload);
    expect(unregister).toHaveBeenCalledTimes(2);
    expect(del.mock.calls.map((c) => c[0])).toEqual(["workbox-precache", "images"]);
    expect(localStorage.getItem("barfi-progress")).toBe("{\"xp\":5}");
    expect(reload).toHaveBeenCalledOnce();
  });

  it("still reloads where there is no service worker or cache storage", async () => {
    Object.defineProperty(navigator, "serviceWorker", { value: undefined, configurable: true });
    vi.stubGlobal("caches", undefined);
    const reload = vi.fn();
    await hardRefresh(reload);
    expect(reload).toHaveBeenCalledOnce();
  });
});
