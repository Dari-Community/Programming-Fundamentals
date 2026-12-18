// Letter tracing: every letter has stroke data inside its box, and the checker accepts a child's honest (wobbly)
// trace while rejecting a wrong letter, a backwards stroke and a scribble.
import { describe, expect, it } from "vitest";
import { STROKES, strokesOf, type Pt, type Stroke } from "./strokes";
import { checkStroke, matchStroke, sample, lengthOf, toBox, arrowAt, pointAt, partOf, type TraceLevel } from "./trace";

const UPPER = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const LOWER = UPPER.map((x) => x.toLowerCase());
const LEVELS: TraceLevel[] = [1, 2, 3];

/** A deterministic wobble, like a small finger that is not quite on the line. */
function wobbly(s: Stroke, amount = 3.5, seed = 1): Pt[] {
  if (s.length === 1) return [[s[0][0] + amount / 2, s[0][1] - amount / 2]];
  let x = seed;
  const rnd = () => { x = (x * 9301 + 49297) % 233280; return x / 233280 - 0.5; };
  return sample(s, Math.max(12, Math.round(lengthOf(s) / 3))).map(([a, b]) => [a + rnd() * 2 * amount, b + rnd() * 2 * amount] as Pt);
}

describe("stroke data", () => {
  it("has strokes for all 26 big and 26 small letters, and nothing else", () => {
    expect(Object.keys(STROKES).sort()).toEqual([...UPPER, ...LOWER].sort());
    for (const x of [...UPPER, ...LOWER]) {
      const s = strokesOf(x);
      expect(s.length, x).toBeGreaterThanOrEqual(1);
      expect(s.length, x).toBeLessThanOrEqual(4);
      for (const stroke of s) expect(stroke.length, x).toBeGreaterThanOrEqual(1);
    }
  });

  it("keeps every point inside the box, big letters between the top line and the baseline", () => {
    for (const x of [...UPPER, ...LOWER]) for (const stroke of strokesOf(x)) for (const [a, b] of stroke) {
      expect(a, x).toBeGreaterThanOrEqual(0); expect(a, x).toBeLessThanOrEqual(100);
      expect(b, x).toBeGreaterThanOrEqual(0); expect(b, x).toBeLessThanOrEqual(100);
      if (x !== "Q" && UPPER.includes(x)) { expect(b, x).toBeGreaterThanOrEqual(11); expect(b, x).toBeLessThanOrEqual(89); }
    }
  });

  it("only i and j have dots, and every other stroke is long enough to trace", () => {
    for (const x of [...UPPER, ...LOWER]) for (const stroke of strokesOf(x)) {
      if (stroke.length === 1) expect(["i", "j"], x).toContain(x);
      else expect(lengthOf(stroke), x).toBeGreaterThan(15);
    }
  });

  it("draws straight lines top to bottom, and level lines left to right (kid-friendly order)", () => {
    for (const x of [...UPPER, ...LOWER]) for (const s of strokesOf(x)) {
      if (s.length !== 2) continue;
      const [[x0, y0], [x1, y1]] = s;
      if (y0 === y1) expect(x1, x).toBeGreaterThan(x0);
      else expect(y1, x).toBeGreaterThan(y0);
    }
  });

  it("starts every big letter at its top line", () => {
    for (const x of UPPER) expect(strokesOf(x)[0][0][1], x).toBeLessThanOrEqual(30);
  });
});

describe("tracing checker", () => {
  for (const level of LEVELS) {
    it(`accepts a wobbly but correct trace of every stroke of every letter (level ${level})`, () => {
      for (const x of [...UPPER, ...LOWER]) strokesOf(x).forEach((stroke, i) => {
        const r = checkStroke(wobbly(stroke, level === 1 ? 5 : 3.5, i + x.charCodeAt(0)), stroke, level);
        expect(r.ok, `${x} stroke ${i + 1}: ${JSON.stringify(r)}`).toBe(true);
      });
    });
  }

  it("rejects a stroke drawn backwards", () => {
    for (const x of [...UPPER, ...LOWER]) strokesOf(x).forEach((stroke, i) => {
      if (stroke.length === 1) return;
      expect(checkStroke([...stroke].reverse(), stroke, 2).ok, `${x} stroke ${i + 1}`).toBe(false);
    });
  });

  it("rejects the strokes of a very different letter", () => {
    const pairs: [string, string][] = [["O", "L"], ["L", "O"], ["A", "S"], ["C", "T"], ["o", "l"], ["x", "c"], ["S", "Z"], ["H", "O"]];
    for (const [want, drawn] of pairs) {
      const target = strokesOf(want)[0];
      expect(checkStroke(strokesOf(drawn)[0], target, 1).ok, `${drawn} for ${want}`).toBe(false);
    }
  });

  it("rejects a scribble, a tap and a path that wanders far off", () => {
    const o = strokesOf("O")[0];
    const zig: Pt[] = Array.from({ length: 30 }, (_, i) => [10 + i * 3, i % 2 ? 20 : 80]);
    expect(checkStroke(zig, o, 1).ok).toBe(false);
    expect(checkStroke([[50, 12]], o, 1).ok).toBe(false);
    expect(checkStroke([], o, 1).ok).toBe(false);
    const far = o.map(([a, b]) => [a + 25, b] as Pt);
    expect(checkStroke(far, o, 1).ok).toBe(false);
  });

  it("is more forgiving with full help than with none", () => {
    const l = strokesOf("L")[0];
    const off = l.map(([a, b]) => [a + 15, b - 3] as Pt);
    expect(checkStroke(off, l, 1).ok).toBe(true);
    expect(checkStroke(off, l, 3).ok).toBe(false);
  });

  it("dots only need a tap near them", () => {
    const d = strokesOf("i")[1];
    expect(checkStroke([[52, 30]], d, 3).ok).toBe(true);
    expect(checkStroke([[50, 70]], d, 1).ok).toBe(false);
  });

  it("follows the stroke order; without help the next stroke also counts", () => {
    const e = strokesOf("E");
    const done = e.map(() => false);
    expect(matchStroke(e[0], e, done, 0, 1)).toBe(0);
    expect(matchStroke(e[1], e, done, 0, 1)).toBe(-1); // with help: the numbered stroke first
    expect(matchStroke(e[1], e, done, 0, 3)).toBe(1); // from memory: roughly the right order is fine
    expect(matchStroke(e[3], e, done, 0, 3)).toBe(-1); // but not a stroke far ahead
  });

  it("maps pointer positions into the box and has the helpers the player draws with", () => {
    expect(toBox(150, 250, { left: 100, top: 200, width: 200, height: 200 })).toEqual([25, 25]);
    const t = strokesOf("T")[0];
    expect(arrowAt(t, 0.5)!.angle).toBeCloseTo(90);
    expect(pointAt(t, 0.5)).toEqual([50, 50]);
    expect(partOf(t, 1).at(-1)).toEqual([50, 88]);
  });
});
