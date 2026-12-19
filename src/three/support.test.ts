import { describe, expect, it } from "vitest";
import { glbUrl, isGlb } from "./support";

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
