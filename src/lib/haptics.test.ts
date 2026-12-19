// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { haptic, tier, setHapticsEnabled, TIER_PATTERNS, MILESTONE_DAYS } from "./haptics";

let vibrate: ReturnType<typeof vi.fn>;
let reduced = false;
beforeEach(() => {
  vibrate = vi.fn(() => true);
  Object.defineProperty(navigator, "vibrate", { value: vibrate, configurable: true, writable: true });
  reduced = false;
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: reduced && q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {} }));
  setHapticsEnabled(true);
});
afterEach(() => { vi.unstubAllGlobals(); setHapticsEnabled(true); });

const total = (p: number | readonly number[]) => (typeof p === "number" ? p : p.filter((_, i) => i % 2 === 0).reduce((a, b) => a + b, 0));

describe("haptic tiers on the web", () => {
  it("each tier vibrates its own pattern", () => {
    tier.selection(); tier.light(); tier.wrong(); tier.medium(); tier.heavy(); tier.error();
    expect(vibrate.mock.calls.map((c) => c[0])).toEqual([
      TIER_PATTERNS.selection, TIER_PATTERNS.light, [...TIER_PATTERNS.wrong], TIER_PATTERNS.medium, [...TIER_PATTERNS.heavy], [...TIER_PATTERNS.error],
    ]);
  });

  it("strength grows with importance: selection < light < medium < heavy < milestone", () => {
    const order = [TIER_PATTERNS.selection, TIER_PATTERNS.light, TIER_PATTERNS.medium, TIER_PATTERNS.heavy, TIER_PATTERNS.heavyMilestone].map(total);
    for (let i = 1; i < order.length; i++) expect(order[i]).toBeGreaterThan(order[i - 1]);
  });

  it("a wrong answer is a soft double pulse, not a buzz", () => {
    expect(TIER_PATTERNS.wrong).toHaveLength(3);
    expect(Math.max(TIER_PATTERNS.wrong[0], TIER_PATTERNS.wrong[2])).toBeLessThan(TIER_PATTERNS.medium);
  });

  it("streak milestones (7, 30, 100, 365 days) get the strongest heavy success", () => {
    expect([...MILESTONE_DAYS]).toEqual([7, 30, 100, 365]);
    for (const d of MILESTONE_DAYS) { vibrate.mockClear(); tier.heavy(d); expect(vibrate).toHaveBeenCalledWith([...TIER_PATTERNS.heavyMilestone]); }
    for (const d of [1, 6, 8, 29, 364]) { vibrate.mockClear(); tier.heavy(d); expect(vibrate).toHaveBeenCalledWith([...TIER_PATTERNS.heavy]); }
  });

  it("the Settings switch turns every tier off", () => {
    setHapticsEnabled(false);
    tier.selection(); tier.light(); tier.wrong(); tier.medium(); tier.heavy(30); tier.error();
    expect(vibrate).not.toHaveBeenCalled();
  });

  it("reduced motion keeps the phone still", () => {
    reduced = true;
    tier.heavy(7); tier.error();
    expect(vibrate).not.toHaveBeenCalled();
  });

  it("the older calls are unchanged", () => {
    haptic.tap(); haptic.correct(); haptic.wrong();
    expect(vibrate.mock.calls.map((c) => c[0])).toEqual([8, 18, [30, 40, 30]]);
  });

  it("does nothing where vibration is missing", () => {
    Object.defineProperty(navigator, "vibrate", { value: undefined, configurable: true, writable: true });
    expect(() => { tier.medium(); tier.heavy(365); }).not.toThrow();
  });
});
