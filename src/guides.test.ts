import { describe, expect, it } from "vitest";
import { COURSE_IDS, characters, getOutline } from "./content";
import { guideFor, guideIdAt, OPENING_GUIDE_ID } from "./guides";

const idOf = (name: string) => characters.guides.find((g) => g.name.fa === name)!.id;

describe("guide rotation", () => {
  it("Zaid (aryan) is a real guide", () => {
    expect(characters.guides.map((g) => g.id)).toContain(OPENING_GUIDE_ID);
    expect(OPENING_GUIDE_ID).toBe("aryan");
  });

  for (const id of COURSE_IDS) {
    describe(`course ${id}`, () => {
      const course = getOutline(id, "fa");
      const ids = course.units.map((u) => idOf(guideFor(course, u.id, "fa").name));

      it("first two units are guided by aryan", () => {
        expect(course.units.length).toBeGreaterThanOrEqual(2);
        expect(ids.slice(0, 2)).toEqual(["aryan", "aryan"]);
      });

      it("from unit 3 on the guides rotate evenly in a fixed order", () => {
        const rest = ids.slice(2);
        const order = characters.guides.map((g) => g.id);
        rest.forEach((g, i) => expect(g).toBe(order[i % order.length]));
        const counts = order.map((o) => rest.filter((g) => g === o).length);
        if (rest.length) expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
      });
    });
  }

  it("guideIdAt gives every guide an equal share over whole rotations", () => {
    const n = characters.guides.length;
    const rest = Array.from({ length: n * 5 }, (_, i) => guideIdAt(i + 2));
    for (const g of characters.guides) expect(rest.filter((x) => x === g.id)).toHaveLength(5);
  });

  it("unknown unit falls back to the first unit's guide", () => {
    const course = getOutline("code", "fa");
    expect(guideFor(course, "nope", "fa").name).toBe(characters.guides.find((g) => g.id === "aryan")!.name.fa);
  });
});
