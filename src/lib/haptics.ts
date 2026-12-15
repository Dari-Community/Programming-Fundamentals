// Short vibrations on phones that support them (navigator.vibrate). Silent everywhere else.
let enabled = true;
export const setHapticsEnabled = (on: boolean) => { enabled = on; };

function buzz(pattern: number | number[]) {
  if (!enabled || typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  if (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  try { navigator.vibrate(pattern); } catch { /* not allowed before a user gesture */ }
}

export const haptic = {
  tap: () => buzz(8),
  correct: () => buzz(18),
  wrong: () => buzz([30, 40, 30]),
  combo: (tier: number) => buzz(tier >= 6 ? [20, 30, 20, 30, 60] : tier >= 4 ? [20, 30, 40] : 25),
  celebrate: () => buzz([30, 50, 30, 50, 80]),
};
