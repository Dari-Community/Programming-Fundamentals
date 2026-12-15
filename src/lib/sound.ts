// Small game sounds made with the Web Audio API: no audio files to download, works offline.
let ctx: AudioContext | null = null;
let enabled = true;
/** Browsers (and good manners) want no sound before the learner has touched the page. */
let unlocked = false;
export const setSoundEnabled = (on: boolean) => { enabled = on; };

function ac() {
  if (typeof window === "undefined") return null;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx ??= new AC();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = "sine", vol = 0.18, slideTo?: number) {
  if (!unlocked) return;
  const c = ac(); if (!c) return;
  const t = c.currentTime + start;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t); o.stop(t + dur + 0.02);
}

export const sfx = {
  click() { if (enabled) tone(620, 0, 0.05, "triangle", 0.07); },
  select() { if (enabled) tone(880, 0, 0.06, "triangle", 0.08); },
  correct() { if (!enabled) return; tone(660, 0, 0.12, "sine", 0.2); tone(990, 0.1, 0.22, "sine", 0.2); },
  wrong() { if (!enabled) return; tone(220, 0, 0.18, "square", 0.08, 160); tone(160, 0.14, 0.24, "square", 0.07, 120); },
  match() { if (enabled) tone(1046, 0, 0.1, "sine", 0.15); },
  win() {
    if (!enabled) return;
    [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.11, 0.2, "triangle", 0.18));
    tone(1318, 0.46, 0.45, "sine", 0.16);
  },
  lose() { if (!enabled) return; [392, 330, 262].forEach((f, i) => tone(f, i * 0.16, 0.24, "triangle", 0.14)); },
  goal() { if (!enabled) return; [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.7 + i * 0.08, 0.16, "sine", 0.12)); },
  /** The combo grew: a short blip that climbs with the combo. */
  comboUp(count: number) { if (!enabled) return; const f = 520 * Math.pow(2, Math.min(count, 24) / 24); tone(f, 0, 0.07, "triangle", 0.09); },
  /** A combo milestone: a chord that gets bigger with the tier (1 to 7). */
  milestone(tier: number) {
    if (!enabled) return;
    const notes = [523, 659, 784, 988, 1175, 1319, 1568].slice(0, Math.min(7, 2 + tier));
    notes.forEach((f, i) => tone(f, i * 0.05, 0.18 + tier * 0.02, i % 2 ? "sine" : "triangle", 0.11));
    if (tier >= 6) tone(2093, notes.length * 0.05, 0.4, "sine", 0.08);
  },
  comboBreak() { if (!enabled) return; tone(392, 0, 0.12, "sawtooth", 0.05, 196); },
  /** One tick of a counting number (kept very quiet). */
  tick() { if (enabled) tone(1400, 0, 0.025, "square", 0.025); },
  achievement() { if (!enabled) return; [659, 880, 1319].forEach((f, i) => tone(f, i * 0.09, 0.22, "triangle", 0.14)); tone(1760, 0.3, 0.5, "sine", 0.08); },
  levelUp() { if (!enabled) return; [392, 523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, i * 0.08, 0.24, "triangle", 0.15)); tone(1568, 0.55, 0.6, "sine", 0.12); },
  streak() { if (!enabled) return; [440, 554, 659, 880].forEach((f, i) => tone(f, i * 0.1, 0.26, "sawtooth", 0.05)); tone(1108, 0.42, 0.5, "sine", 0.12); },
  heart() { if (enabled) { tone(784, 0, 0.1, "sine", 0.14); tone(1175, 0.08, 0.18, "sine", 0.12); } },
  claim() { if (!enabled) return; [988, 1319, 1760].forEach((f, i) => tone(f, i * 0.06, 0.14, "triangle", 0.12)); },
};

// A soft tick on every button press. The first touch or key press also unlocks audio.
if (typeof document !== "undefined") {
  const unlock = () => { unlocked = true; };
  document.addEventListener("keydown", unlock, { passive: true });
  document.addEventListener("pointerdown", (e) => {
    unlock();
    const b = (e.target as HTMLElement).closest?.("button");
    if (!b || b.disabled) return;
    if (b.classList.contains("choice") || b.classList.contains("chip")) sfx.select(); else sfx.click();
  }, { passive: true });
}
