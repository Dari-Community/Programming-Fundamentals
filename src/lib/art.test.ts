import { describe, expect, it } from "vitest";
import { ART_NAMES, artUrl, isArt } from "../components/art";
import { ACHIEVEMENTS } from "./achievements";
import { SHOP } from "./shop";
import { LEAGUE_ICONS } from "./league";
import { UI } from "../i18n/ui";

describe("illustrated icons", () => {
  it("every icon is a self-contained SVG data URL", () => {
    for (const n of ART_NAMES) {
      const svg = decodeURIComponent(artUrl(n).replace("data:image/svg+xml,", ""));
      expect(svg.startsWith("<svg xmlns=\"http://www.w3.org/2000/svg\"")).toBe(true);
      expect(svg).not.toMatch(/undefined|NaN/);
      // A gradient that is used must be defined in the same icon.
      for (const [, id] of svg.matchAll(/url\(#(\w+)\)/g)) expect(svg).toContain(`id="${id}"`);
    }
  });
  it("achievements, shop items and leagues use real icons, not emoji", () => {
    for (const a of ACHIEVEMENTS) expect(isArt(a.icon), a.id).toBe(true);
    for (const s of SHOP) expect(isArt(s.icon), s.id).toBe(true);
    for (const v of Object.values(LEAGUE_ICONS)) expect(isArt(v), v).toBe(true);
  });
  it("menu choices in both languages use real icons", () => {
    for (const t of Object.values(UI)) {
      const firsts = [
        ...Object.values(t.courses), ...t.onb.levels, ...t.onb.reasons, ...t.onb.starts, ...t.levelsEn, ...t.levelsAbc,
        ...Object.values(t.modes), ...t.teacherChips,
      ].map((x) => x[0]);
      for (const f of firsts) expect(isArt(f), f).toBe(true);
    }
  });
});
