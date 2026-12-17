import { describe, it, expect } from "vitest";
import { gradeCard, previewGaps, nextGap } from "./srs";

describe("flashcard grades", () => {
  it("a new card: again now, hard 1 day, good 1 day, easy 4 days", () => {
    expect(previewGaps(undefined)).toEqual([0, 1, 1, 4]);
  });
  it("good answers grow the gap by the ease", () => {
    let c = gradeCard(undefined, 2, "2026-12-17");
    expect(c.due).toBe("2026-12-18");
    c = gradeCard(c, 2, "2026-12-18"); expect(c.i).toBe(3);
    c = gradeCard(c, 2, "2026-12-21"); expect(c.i).toBe(8);
    expect(nextGap(c, 3)).toBeGreaterThan(nextGap(c, 2));
    expect(nextGap(c, 1)).toBeLessThan(nextGap(c, 2));
  });
  it("again resets the gap, counts a lapse and lowers the ease", () => {
    const c = gradeCard(gradeCard(undefined, 2, "2026-12-17"), 0, "2026-12-18");
    expect(c).toMatchObject({ b: 0, due: "2026-12-18", lapses: 1, i: 0 });
    expect(c.e).toBeLessThan(2.5);
  });
  it("old cards without ease still schedule", () => {
    expect(nextGap({ b: 3, due: "2026-12-17", lapses: 0, seen: 3 }, 2)).toBe(18);
  });
});
