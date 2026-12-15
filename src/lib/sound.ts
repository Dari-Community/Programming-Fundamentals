// Game sounds: small recorded-quality files in public/sfx (made by scripts/sfx/gen.py: rubab, bells, brass and
// zirbaghali drum, synthesized from scratch, see docs/CREDITS.md). The service worker precaches them, so they work offline.
// They play through Web Audio (low latency, can overlap). Until a file is decoded, a soft synthesized tone stands in.
let ctx: AudioContext | null = null;
let enabled = true;
/** Browsers (and good manners) want no sound before the learner has touched the page. */
let unlocked = false;
export const setSoundEnabled = (on: boolean) => { enabled = on; };

export const SOUND_FILES = [
  "tap", "select", "tick", "correct", "wrong", "match", "combo1", "combo2", "combo3", "combo4",
  "energy", "win", "levelup", "lose", "goal", "achievement", "claim", "streak", "break",
] as const;
export type SoundName = (typeof SOUND_FILES)[number];

/** Per-sound loudness, so a tap stays quiet and a fanfare can be proud. */
const GAIN: Partial<Record<SoundName, number>> = { tap: 0.35, select: 0.45, tick: 0.3, wrong: 0.6, correct: 0.8, match: 0.7, break: 0.6, lose: 0.75 };

const buffers = new Map<SoundName, AudioBuffer>();
let loading = false;

function ac() {
  if (typeof window === "undefined") return null;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx ??= new AC();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

const base = () => (typeof import.meta !== "undefined" && import.meta.env?.BASE_URL) || "/";

function loadAll() {
  if (loading || typeof fetch === "undefined") return;
  const c = ac(); if (!c) return;
  loading = true;
  for (const name of SOUND_FILES) {
    fetch(`${base()}sfx/${name}.mp3`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((data) => c.decodeAudioData(data))
      .then((b) => { buffers.set(name, b); })
      .catch(() => { /* offline before first cache, or an old browser: the fallback tone plays */ });
  }
}

/** A soft stand-in tone, used only until the sound files are decoded. */
function tone(freq: number, start: number, dur: number, vol = 0.12) {
  const c = ac(); if (!c) return;
  const t = c.currentTime + start;
  const o = c.createOscillator(), g = c.createGain();
  o.type = "triangle"; o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t); o.stop(t + dur + 0.02);
}

function play(name: SoundName, fallback: [number, number, number][] = [], delay = 0) {
  if (!enabled || !unlocked) return;
  const c = ac(); if (!c) return;
  const b = buffers.get(name);
  if (!b) { loadAll(); fallback.forEach(([f, s, d]) => tone(f, s + delay, d)); return; }
  const src = c.createBufferSource(), g = c.createGain();
  src.buffer = b; g.gain.value = GAIN[name] ?? 0.9;
  src.connect(g).connect(c.destination);
  src.start(c.currentTime + delay);
}

/** Which of the four milestone sounds a combo of `count` plays: 5, 10, 15, 20 and beyond. */
export const comboSound = (count: number): SoundName => `combo${Math.max(1, Math.min(4, Math.floor(count / 5)))}` as SoundName;

export const sfx = {
  click() { play("tap"); },
  select() { play("select"); },
  correct() { play("correct", [[660, 0, 0.12], [990, 0.09, 0.2]]); },
  wrong() { play("wrong", [[220, 0, 0.2], [200, 0.16, 0.25]]); },
  match() { play("match", [[1046, 0, 0.12]]); },
  win() { play("win", [[523, 0, 0.2], [659, 0.11, 0.2], [784, 0.22, 0.2], [1046, 0.33, 0.4]]); },
  lose() { play("lose", [[392, 0, 0.24], [330, 0.16, 0.24], [262, 0.32, 0.4]]); },
  goal() { play("goal", [[784, 0, 0.15], [1175, 0.1, 0.2]], 0.7); },
  /** A combo milestone (every 5 in a row): the sound grows at 10, 15 and 20+. */
  combo(count: number) { play(comboSound(count), [[523, 0, 0.15], [659, 0.06, 0.15], [784, 0.12, 0.3]]); },
  /** The combo (5 or more) broke. */
  comboBreak() { play("break", [[392, 0, 0.12]]); },
  /** One tick of a counting number (kept very quiet). */
  tick() { play("tick"); },
  achievement() { play("achievement", [[659, 0, 0.2], [880, 0.09, 0.2], [1319, 0.18, 0.4]]); },
  levelUp() { play("levelup", [[392, 0, 0.2], [523, 0.08, 0.2], [784, 0.16, 0.2], [1046, 0.24, 0.5]]); },
  streak() { play("streak", [[440, 0, 0.2], [659, 0.1, 0.2], [880, 0.2, 0.5]]); },
  /** Energy won (every 5 in a row) or refilled: an electric charge-up into a bright ding. */
  energy() { play("energy", [[523, 0, 0.08], [784, 0.05, 0.1], [1319, 0.12, 0.2]]); },
  claim() { play("claim", [[988, 0, 0.12], [1319, 0.06, 0.12], [1760, 0.12, 0.2]]); },
};

// A soft tap on every button press. The first touch or key press also unlocks audio and loads the sounds.
if (typeof document !== "undefined") {
  const unlock = () => { if (!unlocked) { unlocked = true; loadAll(); } };
  document.addEventListener("keydown", unlock, { passive: true });
  document.addEventListener("pointerdown", (e) => {
    unlock();
    const b = (e.target as HTMLElement).closest?.("button");
    if (!b || b.disabled) return;
    if (b.classList.contains("choice") || b.classList.contains("chip")) sfx.select(); else sfx.click();
  }, { passive: true });
}
