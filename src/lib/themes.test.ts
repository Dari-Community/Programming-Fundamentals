import { describe, expect, it } from "vitest";
import { THEME_LEVELS, themeUnlocked, themesUnlockedBetween, levelForXp } from "./themes";
import { SHOP } from "./shop";
import { xpAtLevel } from "./levels";

describe("accent themes unlock by level", () => {
  it("are no longer sold in the shop", () => {
    expect(SHOP.some((x) => x.kind === "theme")).toBe(false);
  });
  it("open at levels 3, 6 and 10", () => {
    expect(THEME_LEVELS).toEqual({ barfi: 1, sunset: 3, night: 6, garden: 10 });
    expect(themeUnlocked("barfi", 1)).toBe(true);
    expect(themeUnlocked("sunset", 2)).toBe(false);
    expect(themeUnlocked("sunset", 3)).toBe(true);
    expect(themeUnlocked("night", 5)).toBe(false);
    expect(themeUnlocked("night", 6)).toBe(true);
    expect(themeUnlocked("garden", 9)).toBe(false);
    expect(themeUnlocked("garden", 10)).toBe(true);
    expect(levelForXp(xpAtLevel(3))).toBe(3);
    expect(levelForXp(xpAtLevel(3) - 1)).toBe(2);
  });
  it("keeps themes bought with gems before", () => {
    expect(themeUnlocked("garden", 1, ["theme-garden"])).toBe(true);
    expect(themeUnlocked("night", 1, ["theme-garden"])).toBe(false);
  });
  it("names the themes a level-up opens (once, and not ones already bought)", () => {
    expect(themesUnlockedBetween(2, 3)).toEqual(["sunset"]);
    expect(themesUnlockedBetween(3, 4)).toEqual([]);
    expect(themesUnlockedBetween(5, 10)).toEqual(["night", "garden"]);
    expect(themesUnlockedBetween(1, 12, ["theme-night"])).toEqual(["sunset", "garden"]);
    expect(themesUnlockedBetween(6, 6)).toEqual([]);
  });
});
