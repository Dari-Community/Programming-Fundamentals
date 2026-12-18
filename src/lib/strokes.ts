// Stroke data for letter tracing: every English letter, big and small, as ordered strokes in a kid-friendly order
// (top to bottom, left to right, circles start at the top and go round the way a child is taught to write them).
//
// Coordinates are in a normalised 100 × 100 box (x to the right, y down), on four handwriting lines:
//   big letters stand from the top line (12) to the baseline (88);
//   small letters sit between the middle line (44) and the baseline (80), go up to 12 and hang down to 96.
// Each stroke is a polyline (a list of points, in the direction the finger moves). A stroke with one point is a dot.

export type Pt = readonly [number, number];
export type Stroke = readonly Pt[];

/** The handwriting lines of the box, for the guides drawn behind a letter. */
export const LINES = {
  upper: { top: 12, base: 88 },
  lower: { top: 12, mid: 44, base: 80, desc: 96 },
} as const;

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Points along an ellipse from angle a0 to a1 (degrees; 0 is right, 90 is down, so a growing angle turns clockwise). */
function arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number): Pt[] {
  const steps = Math.max(4, Math.ceil(Math.abs(a1 - a0) / 15));
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = ((a0 + ((a1 - a0) * i) / steps) * Math.PI) / 180;
    return [r1(cx + rx * Math.cos(a)), r1(cy + ry * Math.sin(a))] as Pt;
  });
}
/** Join pieces (lines and arcs) into one stroke, dropping a point that repeats the one before it. */
function path(...parts: (Pt | Pt[])[]): Stroke {
  const out: Pt[] = [];
  for (const p of parts) for (const q of (typeof p[0] === "number" ? [p as Pt] : (p as Pt[]))) {
    const last = out[out.length - 1];
    if (!last || Math.hypot(last[0] - q[0], last[1] - q[1]) > 0.5) out.push(q);
  }
  return out;
}
const line = (...pts: Pt[]): Stroke => path(...pts);
const dot = (x: number, y: number): Stroke => [[x, y]];

export const STROKES: Record<string, Stroke[]> = {
  // ---------------------------------------------------------------- big letters
  A: [line([50, 12], [22, 88]), line([50, 12], [78, 88]), line([33, 60], [67, 60])],
  B: [line([28, 12], [28, 88]), path([28, 12], arc(50, 31, 20, 19, -90, 90), [28, 50]), path([28, 50], arc(53, 69, 21, 19, -90, 90), [28, 88])],
  C: [path(arc(54, 50, 28, 38, -40, -320))],
  D: [line([28, 12], [28, 88]), path([28, 12], arc(42, 50, 32, 38, -90, 90), [28, 88])],
  E: [line([30, 12], [30, 88]), line([30, 12], [72, 12]), line([30, 50], [64, 50]), line([30, 88], [72, 88])],
  F: [line([30, 12], [30, 88]), line([30, 12], [72, 12]), line([30, 50], [64, 50])],
  G: [path(arc(54, 50, 28, 38, -40, -338)), line([58, 58], [80, 58])],
  H: [line([26, 12], [26, 88]), line([74, 12], [74, 88]), line([26, 50], [74, 50])],
  I: [line([50, 12], [50, 88]), line([32, 12], [68, 12]), line([32, 88], [68, 88])],
  J: [path([64, 12], [64, 66], arc(45, 66, 19, 22, 0, 180)), line([44, 12], [80, 12])],
  K: [line([28, 12], [28, 88]), line([72, 12], [28, 54]), line([42, 42], [74, 88])],
  L: [line([30, 12], [30, 88], [72, 88])],
  M: [line([20, 12], [20, 88]), line([20, 12], [50, 62], [80, 12]), line([80, 12], [80, 88])],
  N: [line([26, 12], [26, 88]), line([26, 12], [74, 88]), line([74, 12], [74, 88])],
  O: [path(arc(50, 50, 30, 38, -90, -450))],
  P: [line([28, 12], [28, 88]), path([28, 12], arc(50, 31, 22, 19, -90, 90), [28, 50])],
  Q: [path(arc(50, 50, 30, 38, -90, -450)), line([56, 68], [80, 94])],
  R: [line([28, 12], [28, 88]), path([28, 12], arc(50, 31, 22, 19, -90, 90), [28, 50]), line([46, 50], [74, 88])],
  S: [path(arc(50, 31, 22, 19, -25, -270), arc(50, 69, 23, 19, -90, 150))],
  T: [line([50, 12], [50, 88]), line([22, 12], [78, 12])],
  U: [path([26, 12], [26, 60], arc(50, 60, 24, 28, 180, 0), [74, 12])],
  V: [line([22, 12], [50, 88], [78, 12])],
  W: [line([12, 12], [31, 88], [50, 30], [69, 88], [88, 12])],
  X: [line([24, 12], [76, 88]), line([76, 12], [24, 88])],
  Y: [line([24, 12], [50, 50]), line([76, 12], [50, 50], [50, 88])],
  Z: [line([24, 12], [76, 12], [24, 88], [76, 88])],

  // ---------------------------------------------------------------- small letters
  a: [path(arc(48, 62, 17, 18, -20, -380)), line([66, 44], [66, 80])],
  b: [line([34, 12], [34, 80]), path(arc(51, 62, 17, 18, 180, 540))],
  c: [path(arc(52, 62, 17, 18, -40, -320))],
  d: [path(arc(48, 62, 17, 18, -20, -380)), line([66, 12], [66, 80])],
  e: [path([34, 62], [68, 62], arc(51, 62, 17, 18, 0, -320))],
  f: [path(arc(58, 24, 11, 12, -20, -180), [47, 80]), line([34, 44], [62, 44])],
  g: [path(arc(48, 60, 17, 16, -20, -380)), path([66, 44], [66, 84], arc(52, 84, 14, 11, 0, 160))],
  h: [line([34, 12], [34, 80]), path([34, 62], arc(50, 62, 16, 17, 180, 360), [66, 80])],
  i: [line([50, 44], [50, 80]), dot(50, 28)],
  j: [path([56, 44], [56, 84], arc(44, 84, 12, 11, 0, 160)), dot(56, 28)],
  k: [line([34, 12], [34, 80]), line([64, 44], [34, 64]), line([44, 58], [66, 80])],
  l: [line([50, 12], [50, 80])],
  m: [line([22, 44], [22, 80]), path([22, 60], arc(36, 60, 14, 15, 180, 360), [50, 80]), path([50, 60], arc(64, 60, 14, 15, 180, 360), [78, 80])],
  n: [line([34, 44], [34, 80]), path([34, 62], arc(50, 62, 16, 17, 180, 360), [66, 80])],
  o: [path(arc(50, 62, 17, 18, -90, -450))],
  p: [line([34, 44], [34, 96]), path(arc(51, 62, 17, 18, 180, 540))],
  q: [path(arc(48, 62, 17, 18, -20, -380)), line([66, 44], [66, 96])],
  r: [line([36, 44], [36, 80]), path([36, 62], arc(51, 60, 15, 15, 180, 315))],
  s: [path(arc(50, 53, 14, 9, -25, -270), arc(50, 71, 15, 9, -90, 150))],
  t: [line([48, 20], [48, 80]), line([34, 44], [62, 44])],
  u: [path([34, 44], [34, 62], arc(50, 62, 16, 18, 180, 0), [66, 44]), line([66, 44], [66, 80])],
  v: [line([30, 44], [50, 80], [70, 44])],
  w: [line([20, 44], [35, 80], [50, 52], [65, 80], [80, 44])],
  x: [line([32, 44], [68, 80]), line([68, 44], [32, 80])],
  y: [line([30, 44], [50, 80]), line([70, 44], [40, 96])],
  z: [line([32, 44], [68, 44], [32, 80], [68, 80])],
};

export const strokesOf = (letter: string): Stroke[] => {
  const s = STROKES[letter];
  if (!s) throw new Error(`No strokes for ${letter}`);
  return s;
};
