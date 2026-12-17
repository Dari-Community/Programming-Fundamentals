import { describe, expect, it } from "vitest";
import { addColorMixFallbacks, flattenColorMix } from "./cssFallbacks";

describe("CSS fallbacks for older WebViews", () => {
  it("picks the colour that dominates a mix", () => {
    expect(flattenColorMix("color-mix(in srgb, var(--gold) 70%, transparent)")).toBe("var(--gold)");
    expect(flattenColorMix("color-mix(in srgb, var(--gold) 14%, var(--card))")).toBe("var(--card)");
    expect(flattenColorMix("0 0 0 6px color-mix(in srgb, var(--gold) 25%, transparent), 0 0 24px red")).toBe("0 0 0 6px transparent, 0 0 24px red");
    expect(flattenColorMix("linear-gradient(160deg, var(--card), color-mix(in srgb, #ff9f43 18%, var(--card)))")).toBe("linear-gradient(160deg, var(--card), var(--card))");
  });
  it("adds a plain declaration in front of each mixed one", () => {
    const css = ".a { color: red; background: color-mix(in srgb, var(--gold) 14%, var(--card)); }\n.b{border-color:color-mix(in srgb, var(--x) 60%, #000) !important}";
    const out = addColorMixFallbacks(css);
    expect(out).toContain("background: var(--card); background: color-mix(in srgb, var(--gold) 14%, var(--card))");
    expect(out).toContain("border-color: var(--x) !important; border-color: color-mix(in srgb, var(--x) 60%, #000) !important");
    expect(out).toContain("color: red;");
    expect(addColorMixFallbacks(".c { color: blue; }")).toBe(".c { color: blue; }");
    expect(addColorMixFallbacks(":root { --l: color-mix(in srgb, red 10%, white); }")).toBe(":root { --l: color-mix(in srgb, red 10%, white); }");
  });
});
