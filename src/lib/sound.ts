// Small game sounds made with the Web Audio API: no audio files to download, works offline.
let ctx: AudioContext | null = null;
let enabled = true;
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
};

// A soft tick on every button press.
if (typeof document !== "undefined") {
  document.addEventListener("pointerdown", (e) => {
    const b = (e.target as HTMLElement).closest?.("button");
    if (!b || b.disabled) return;
    if (b.classList.contains("choice") || b.classList.contains("chip")) sfx.select(); else sfx.click();
  }, { passive: true });
}
