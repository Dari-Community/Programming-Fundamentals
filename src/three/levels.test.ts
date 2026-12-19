import { describe, expect, it } from "vitest";
import { capDpr, dropEnergy, dropTotalMs, flameLook, moodForCombo } from "./levels";

describe("combo drop clips", () => {
  it("cheers at 5, dances at 10 and 15, celebrates from 20", () => {
    expect(moodForCombo(5)).toBe("cheer");
    expect(moodForCombo(9)).toBe("cheer");
    expect(moodForCombo(10)).toBe("dance");
    expect(moodForCombo(15)).toBe("dance");
    expect(moodForCombo(20)).toBe("celebrate");
    expect(moodForCombo(45)).toBe("celebrate");
    expect(moodForCombo(0)).toBe("idle");
  });
  it("gets livelier with the combo level and stays about 2-2.5 s", () => {
    expect(dropEnergy(10).speed).toBeGreaterThan(dropEnergy(5).speed);
    expect(dropEnergy(20).bounce).toBeLessThanOrEqual(1);
    for (const n of [5, 10, 15, 20, 40]) {
      expect(dropTotalMs(n, false)).toBeGreaterThanOrEqual(2000);
      expect(dropTotalMs(n, false)).toBeLessThanOrEqual(2600);
      expect(dropTotalMs(n, true)).toBeLessThan(dropTotalMs(n, false));
    }
  });
});

describe("flame look", () => {
  it("grows with the streak and stays in range", () => {
    let prev = flameLook(0);
    for (const d of [1, 3, 7, 14, 30, 100, 365, 1000]) {
      const f = flameLook(d);
      expect(f.intensity).toBeGreaterThanOrEqual(prev.intensity);
      expect(f.scale).toBeGreaterThanOrEqual(prev.scale);
      for (const v of [f.intensity, f.scale, f.glow]) { expect(v).toBeGreaterThan(0); expect(v).toBeLessThanOrEqual(1); }
      prev = f;
    }
  });
  it("is bigger and hotter on a milestone day", () => {
    const a = flameLook(30), b = flameLook(30, true);
    expect(b.intensity).toBeGreaterThan(a.intensity);
    expect(b.scale).toBeGreaterThan(a.scale);
    expect(b.embers).toBeGreaterThan(a.embers);
  });
  it("caps the pixel ratio", () => {
    expect(capDpr(3, false)).toBe(1.75);
    expect(capDpr(3, true)).toBe(1.25);
    expect(capDpr(0, false)).toBe(1);
  });
});
