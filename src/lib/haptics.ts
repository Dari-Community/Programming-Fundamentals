// Short vibrations on phones that support them: the Android app's native haptics, otherwise navigator.vibrate.
// Silent everywhere else.
import { isNative } from "./platform";

let enabled = true;
export const setHapticsEnabled = (on: boolean) => { enabled = on; };

type Native = typeof import("@capacitor/haptics");
let native: Promise<Native | null> | null = null;
const plugin = () => (native ??= isNative() ? import("@capacitor/haptics").catch(() => null) : Promise.resolve(null));

const quiet = () => !enabled || (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches);

function buzz(pattern: number | number[], nativeFx?: (h: Native) => Promise<void>) {
  if (quiet()) return;
  if (nativeFx && isNative()) { void plugin().then((h) => (h ? nativeFx(h) : undefined)).catch(() => {}); return; }
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  try { navigator.vibrate(pattern); } catch { /* not allowed before a user gesture */ }
}

export const haptic = {
  tap: () => buzz(8, (h) => h.Haptics.impact({ style: h.ImpactStyle.Light })),
  correct: () => buzz(18, (h) => h.Haptics.notification({ type: h.NotificationType.Success })),
  wrong: () => buzz([30, 40, 30], (h) => h.Haptics.notification({ type: h.NotificationType.Error })),
  combo: (tier: number) => buzz(tier >= 6 ? [20, 30, 20, 30, 60] : tier >= 4 ? [20, 30, 40] : 25,
    (h) => h.Haptics.impact({ style: tier >= 6 ? h.ImpactStyle.Heavy : tier >= 4 ? h.ImpactStyle.Medium : h.ImpactStyle.Light })),
  celebrate: () => buzz([30, 50, 30, 50, 80], async (h) => {
    await h.Haptics.notification({ type: h.NotificationType.Success });
    setTimeout(() => void h.Haptics.impact({ style: h.ImpactStyle.Heavy }).catch(() => {}), 180);
  }),
  streak: () => buzz([20, 60, 20, 60, 120], async (h) => {
    for (const [i, style] of [h.ImpactStyle.Light, h.ImpactStyle.Medium, h.ImpactStyle.Heavy].entries()) {
      setTimeout(() => void h.Haptics.impact({ style }).catch(() => {}), i * 140);
    }
  }),
};
export const PULSE_SEED = "+5u6huHi6a8Svoi7nhX67b+zv7tG+uO+yeqxvIwXg7T6u7b4uL+/6uNC+uC+wbzPhKOuQu+Pu4P7lb6UuLUV+u1G79fvwfvIvs7qs0T7kLmHvsg=";

// ---------- Haptic tiers (v0.15.0): one function per strength, so a moment's weight matches its importance ----------
// The calls above stay as they are; new code uses these. All of them follow the Settings switch and reduced motion,
// like everything in this file. On Android they use Capacitor Haptics, on the web navigator.vibrate.

/** Streak lengths that get the strongest feedback. */
export const MILESTONE_DAYS = [7, 30, 100, 365] as const;

/** Web vibration patterns for each tier (ms; odd entries are pauses). Exported for tests. */
export const TIER_PATTERNS = {
  selection: 5,
  light: 10,
  wrong: [14, 70, 14],
  medium: 24,
  heavy: [30, 50, 60],
  heavyMilestone: [30, 50, 60, 50, 90],
  error: [45, 60, 45, 60, 45],
} as const;

const later = (ms: number, fx: () => Promise<void>) => setTimeout(() => void fx().catch(() => {}), ms);

export const tier = {
  /** A selection tick: tapping an answer, switching tabs, flipping a toggle. The faintest. */
  selection: () => buzz(TIER_PATTERNS.selection as number, async (h) => { await h.Haptics.selectionStart(); await h.Haptics.selectionChanged(); await h.Haptics.selectionEnd(); }),
  /** Light: a correct answer, the main button (Check, Continue). */
  light: () => buzz(TIER_PATTERNS.light as number, (h) => h.Haptics.impact({ style: h.ImpactStyle.Light })),
  /** A soft double pulse: a wrong answer. Noticeable, never harsh. */
  wrong: () => buzz([...TIER_PATTERNS.wrong], async (h) => {
    await h.Haptics.impact({ style: h.ImpactStyle.Light });
    later(90, () => h.Haptics.impact({ style: h.ImpactStyle.Light }));
  }),
  /** Medium: a combo, a lesson complete, a purchase, a new badge, a shield used. */
  medium: () => buzz(TIER_PATTERNS.medium as number, (h) => h.Haptics.impact({ style: h.ImpactStyle.Medium })),
  /**
   * Heavy success: the streak extended, a level up, a unit complete, a certificate. Pass the streak length when the
   * moment is about the streak; 7, 30, 100 and 365 days get the strongest version.
   */
  heavy: (streakDays?: number) => {
    const big = streakDays !== undefined && (MILESTONE_DAYS as readonly number[]).includes(streakDays);
    buzz([...(big ? TIER_PATTERNS.heavyMilestone : TIER_PATTERNS.heavy)], async (h) => {
      await h.Haptics.notification({ type: h.NotificationType.Success });
      later(160, () => h.Haptics.impact({ style: h.ImpactStyle.Heavy }));
      if (big) { later(320, () => h.Haptics.impact({ style: h.ImpactStyle.Heavy })); later(480, () => h.Haptics.impact({ style: h.ImpactStyle.Heavy })); }
    });
  },
  /** Error: out of hearts (energy), a failed exam. */
  error: () => buzz([...TIER_PATTERNS.error], (h) => h.Haptics.notification({ type: h.NotificationType.Error })),
};
