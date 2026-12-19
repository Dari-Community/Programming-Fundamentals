import { describe, expect, it } from "vitest";
import { afterEach as after, vi as v } from "vitest";
import { GLB_RETRY_MS, glbUrl, isGlb, loadGlb, resetGlbs } from "./support";

describe("GLB detection", () => {
  it("accepts a GLB header and rejects the app's index.html", () => {
    const glb = new Uint8Array([0x67, 0x6c, 0x54, 0x46, 2, 0, 0, 0, 12, 0, 0, 0]);
    expect(isGlb(glb)).toBe(true);
    expect(isGlb(new TextEncoder().encode("<!doctype html><html>"))).toBe(false);
    expect(isGlb(new Uint8Array(3))).toBe(false);
  });
  it("finds each character's model under /3d/", () => {
    expect(glbUrl("barfi")).toMatch(/\/3d\/barfi\.glb$/);
  });
});

describe("loadGlb", () => {
  const GLB = new Uint8Array([0x67, 0x6c, 0x54, 0x46, 2, 0, 0, 0, 12, 0, 0, 0]).buffer;
  const ok = () => new Response(GLB, { status: 200, headers: { "content-type": "model/gltf-binary" } });
  after(() => { v.unstubAllGlobals(); v.useRealTimers(); resetGlbs(); });
  it("tries a dropped download again and keeps the model once it arrives", async () => {
    v.useFakeTimers();
    const f = v.fn().mockRejectedValueOnce(new TypeError("Load failed")).mockResolvedValue(ok());
    v.stubGlobal("fetch", f);
    const p = loadGlb("zaid-a");
    await v.advanceTimersByTimeAsync(GLB_RETRY_MS[0] + 10);
    expect(isGlb((await p)!)).toBe(true);
    await loadGlb("zaid-a");
    expect(f).toHaveBeenCalledTimes(2);
  });
  it("after the retries it rejects and forgets, so the next call downloads afresh", async () => {
    v.useFakeTimers();
    const f = v.fn().mockRejectedValue(new TypeError("Load failed"));
    v.stubGlobal("fetch", f);
    const p = loadGlb("zaid-b"); const caught = p.catch((e) => e);
    await v.advanceTimersByTimeAsync(GLB_RETRY_MS.reduce((a, b) => a + b, 0) + 10);
    expect(await caught).toBeInstanceOf(Error);
    f.mockResolvedValue(ok());
    expect(isGlb((await loadGlb("zaid-b"))!)).toBe(true);
  });
  it("a missing model (404 or the app page) is null", async () => {
    v.stubGlobal("fetch", v.fn().mockResolvedValue(new Response("<!doctype html>", { status: 200, headers: { "content-type": "text/html" } })));
    expect(await loadGlb("nobody")).toBeNull();
  });
});
