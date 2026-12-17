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
