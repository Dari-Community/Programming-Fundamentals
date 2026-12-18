// Letter tracing: geometry and a forgiving check of a child's finger path against one stroke of a letter.
// Pure functions (no React), so they can be tested on their own. Coordinates are in the 100 × 100 box of lib/strokes.
import type { Pt, Stroke } from "./strokes";

/** Help levels: 1 full help (shape, numbered start, arrows, dotted guide, demo), 2 some help (faint outline, start dot), 3 none. */
export type TraceLevel = 1 | 2 | 3;

/** How close (in box units) the finger has to pass, and how much of the stroke it has to cover, at each level. */
export const TOLERANCE: Record<TraceLevel, { near: number; cover: number }> = {
  1: { near: 17, cover: 0.65 },
  2: { near: 14, cover: 0.7 },
  3: { near: 13, cover: 0.7 },
};

const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function lengthOf(s: readonly Pt[]): number {
  let n = 0;
  for (let i = 1; i < s.length; i++) n += dist(s[i - 1], s[i]);
  return n;
}

/** `n` points spread evenly along a polyline, from its first point to its last. */
export function sample(s: readonly Pt[], n: number): Pt[] {
  if (s.length === 1 || n <= 1) return [s[0]];
  const total = lengthOf(s);
  if (total === 0) return [s[0]];
  const out: Pt[] = [];
  let seg = 1, done = 0;
  for (let k = 0; k < n; k++) {
    const want = (total * k) / (n - 1);
    while (seg < s.length - 1 && done + dist(s[seg - 1], s[seg]) < want) { done += dist(s[seg - 1], s[seg]); seg++; }
    const a = s[seg - 1], b = s[seg], d = dist(a, b) || 1;
    const t = Math.min(1, Math.max(0, (want - done) / d));
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out;
}

/** Checkpoints of a stroke: one about every 8 box units, never fewer than 4 (a dot is its own single checkpoint). */
export const checkpoints = (s: Stroke): Pt[] => (s.length === 1 ? [s[0]] : sample(s, Math.max(4, Math.round(lengthOf(s) / 8) + 1)));

function distToSegment(p: Pt, a: Pt, b: Pt): number {
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0;
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}
export function distToStroke(p: Pt, s: Stroke): number {
  if (s.length === 1) return dist(p, s[0]);
  let m = Infinity;
  for (let i = 1; i < s.length; i++) m = Math.min(m, distToSegment(p, s[i - 1], s[i]));
  return m;
}

export interface StrokeCheck { ok: boolean; covered: number; stray: number }

/**
 * Whether a finger path traces one stroke: walking the stroke's checkpoints in order, each must be passed near by a
 * later part of the finger path than the one before (so the order and the direction count), most checkpoints must be
 * reached (including the end), the path must be roughly as long as the stroke, and little of it may wander away.
 * A dot only needs a tap (or a tiny line) near it.
 */
export function checkStroke(drawn: readonly Pt[], stroke: Stroke, level: TraceLevel): StrokeCheck {
  const { near, cover } = TOLERANCE[level];
  if (!drawn.length) return { ok: false, covered: 0, stray: 1 };
  if (stroke.length === 1) {
    const ok = drawn.every((p) => dist(p, stroke[0]) <= near * 1.3);
    return { ok, covered: ok ? 1 : 0, stray: ok ? 0 : 1 };
  }
  const path = drawn.length > 1 ? sample(drawn, Math.max(drawn.length, Math.round(lengthOf(drawn) / 2) + 1)) : [...drawn];
  const cps = checkpoints(stroke);
  let at = 0, hit = 0, lastHit = -1;
  cps.forEach((c, k) => {
    for (let i = at; i < path.length; i++) {
      if (dist(path[i], c) <= near) { at = i; hit++; lastHit = k; return; }
    }
  });
  const covered = hit / cps.length;
  const stray = path.filter((p) => distToStroke(p, stroke) > near * 1.5).length / path.length;
  const longEnough = lengthOf(drawn) >= lengthOf(stroke) * 0.5;
  const reachedEnd = lastHit >= cps.length - 2;
  // Start near the stroke's start and finish near its end; on an open stroke, begin nearer its start than its end
  // (a short line drawn backwards would otherwise pass every checkpoint).
  const first = stroke[0], last = stroke[stroke.length - 1], open = dist(first, last) > 10;
  const startsRight = dist(path[0], first) <= near * 2 && (!open || dist(path[0], first) < dist(path[0], last));
  const endsRight = dist(path[path.length - 1], last) <= near * 2;
  return { ok: covered >= cover && stray <= 0.25 && longEnough && reachedEnd && startsRight && endsRight, covered, stray };
}

/**
 * Which stroke a finger path traced, given the strokes still to do (`next` is the one expected now). At level 3 the
 * child writes from memory, so the stroke after the expected one also counts (roughly the right order); otherwise
 * only the expected stroke does. Returns the stroke's index, or -1 when the path matched none.
 */
export function matchStroke(drawn: readonly Pt[], strokes: readonly Stroke[], done: readonly boolean[], next: number, level: TraceLevel): number {
  if (next < strokes.length && checkStroke(drawn, strokes[next], level).ok) return next;
  if (level === 3) {
    const k = done.findIndex((d, i) => !d && i > next);
    if (k >= 0 && k <= next + 1 && checkStroke(drawn, strokes[k], level).ok) return k;
  }
  return -1;
}

/** The square part of the box a letter is shown in: the letter centred with room around it (small letters zoomed in a little). */
export interface View { x: number; y: number; size: number }
export function viewOf(strokes: readonly Stroke[], min = 66): View {
  const pts = strokes.flat();
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const size = Math.max(min, x1 - x0 + 28, y1 - y0 + 28);
  return { x: (x0 + x1) / 2 - size / 2, y: (y0 + y1) / 2 - size / 2, size };
}

/** Turn a pointer position on the drawing area (client pixels) into box units, for the part of the box on show. */
export function toBox(clientX: number, clientY: number, rect: { left: number; top: number; width: number; height: number }, view: View = { x: 0, y: 0, size: 100 }): Pt {
  return [view.x + ((clientX - rect.left) / rect.width) * view.size, view.y + ((clientY - rect.top) / rect.height) * view.size];
}

/** An SVG path for a stroke. */
export const svgPath = (s: Stroke) => s.map((p, i) => `${i ? "L" : "M"}${p[0]} ${p[1]}`).join(" ");

/** Where to draw a direction arrow on a stroke (at fraction `t` of its length) and which way it points (degrees). */
export function arrowAt(s: Stroke, t: number): { x: number; y: number; angle: number } | null {
  if (s.length < 2) return null;
  const pts = sample(s, 41);
  const i = Math.min(39, Math.max(0, Math.round(t * 40)));
  const a = pts[i], b = pts[i + 1];
  return { x: a[0], y: a[1], angle: (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI };
}

/** The point at fraction `t` (0 to 1) along a stroke, for the demo that moves along it. */
export function pointAt(s: Stroke, t: number): Pt {
  if (s.length === 1) return s[0];
  const total = lengthOf(s), want = total * Math.max(0, Math.min(1, t));
  let done = 0;
  for (let i = 1; i < s.length; i++) {
    const d = dist(s[i - 1], s[i]);
    if (done + d >= want) { const k = d ? (want - done) / d : 0; return [s[i - 1][0] + (s[i][0] - s[i - 1][0]) * k, s[i - 1][1] + (s[i][1] - s[i - 1][1]) * k]; }
    done += d;
  }
  return s[s.length - 1];
}

/** The part of a stroke from its start to fraction `t`, for drawing the demo's trail. */
export function partOf(s: Stroke, t: number): Pt[] {
  if (s.length === 1) return [s[0]];
  const total = lengthOf(s), want = total * Math.max(0, Math.min(1, t));
  const out: Pt[] = [s[0]];
  let done = 0;
  for (let i = 1; i < s.length; i++) {
    const d = dist(s[i - 1], s[i]);
    if (done + d >= want) { out.push(pointAt(s, t)); return out; }
    out.push(s[i]); done += d;
  }
  return out;
}
