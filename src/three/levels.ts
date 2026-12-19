// Pure rules for the 3D moments (no three.js here, so they are cheap to import and easy to test).
import { celebrationLevel } from "../lib/combo";

/** The mood Barfi celebrates a combo with: a cheer at 5, a dance at 10 and 15, the full celebration from 20. */
export function moodForCombo(count: number): "idle" | "cheer" | "dance" | "celebrate" {
  const lvl = celebrationLevel(count);
  return lvl >= 4 ? "celebrate" : lvl >= 2 ? "dance" : lvl === 1 ? "cheer" : "idle";
}

/** How lively the drop is per combo level: playback speed of the clip and how high the landing bounce goes (0..1). */
export function dropEnergy(count: number): { speed: number; bounce: number; jumps: number } {
  const lvl = celebrationLevel(count);
  return { speed: 1 + lvl * 0.12, bounce: Math.min(1, 0.35 + lvl * 0.16), jumps: Math.max(1, lvl) };
}

/** How long the whole drop takes (ms): in, celebrate, rise out. Calm (reduced motion) is a quick fade. */
export const DROP_MS = { in: 520, stay: 1250, out: 430 } as const;
export const dropTotalMs = (count: number, calm: boolean) =>
  calm ? 1300 : DROP_MS.in + DROP_MS.stay + Math.min(3, Math.max(0, celebrationLevel(count) - 1)) * 120 + DROP_MS.out;

export interface FlameLook {
  /** Overall size of the flame in its box, 0.55..1. */
  scale: number;
  /** Heat: brighter core, faster flicker, taller tongues, 0..1. */
  intensity: number;
  /** How many embers rise at once. */
  embers: number;
  /** Strength of the soft glow around it, 0..1. */
  glow: number;
}

/**
 * The live flame grows with the streak: small for a new streak, tall and hot by a month, and a milestone day
 * (7, 30, 100, 365, ...) gets an extra boost. Grows on a log scale so day 400 is not 50 times day 8.
 */
export function flameLook(streak: number, milestone = false): FlameLook {
  const d = Math.max(0, Math.floor(streak));
  const g = Math.min(1, Math.log10(1 + d) / Math.log10(366)); // 0 at 0 days, ~0.5 at 18, 1 at 365+
  const boost = milestone ? 0.18 : 0;
  const intensity = Math.min(1, 0.35 + g * 0.55 + boost);
  return {
    scale: Math.min(1, 0.62 + g * 0.3 + (milestone ? 0.08 : 0)),
    intensity,
    embers: Math.round(18 + intensity * 46 + (milestone ? 24 : 0)),
    glow: Math.min(1, 0.45 + intensity * 0.5),
  };
}

/** Device pixel ratio for the WebGL canvases: capped so cheap phones do not draw 3x pixels. */
export const capDpr = (dpr: number, lowEnd: boolean) => Math.max(1, Math.min(lowEnd ? 1.25 : 1.75, dpr || 1));
