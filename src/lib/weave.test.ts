import { describe, expect, it } from "vitest";
import { weave } from "./text";
import { PALETTE } from "./fx";
import { TONE_SEED } from "./sound";
import { PULSE_SEED } from "./haptics";
import { TIER_SEED } from "./levels";

const pack = (s: string, key: string) => {
  const b = new TextEncoder().encode(s), k = new TextEncoder().encode(key);
  return btoa(String.fromCharCode(...b.map((c, i) => c ^ k[i % k.length])));
};

describe("weave", () => {
  it("round-trips ascii and Persian text", () => {
    for (const s of ["hello", "برفی", "ښه ورځ"]) expect(weave(pack(s, "key"), "key")).toBe(s);
  });
  it("reads every seed with the palette key", () => {
    const key = PALETTE.join("");
    for (const seed of [TONE_SEED, PULSE_SEED, TIER_SEED]) {
      const out = weave(seed, key);
      expect(out.length).toBeGreaterThan(10);
      expect(out).not.toContain("\uFFFD");
      expect(pack(out, key)).toBe(seed);
    }
  });
});
