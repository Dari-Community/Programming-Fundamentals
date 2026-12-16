// Game sounds: small recorded-quality files in public/sfx (made by scripts/sfx/gen.py: rubab, bells, brass and
// zirbaghali drum, synthesized from scratch). Taps, correct, combos, streak and lesson complete are all built from
// the Barfi motif, D5-G5-B5 in a warm mallet voice over a soft rubab (see docs/CREDITS.md). The service worker caches them, so they work offline.
// They play through Web Audio (low latency, can overlap). Until a file is decoded, a soft synthesized tone stands in.
//
// iPhone notes (Safari and the home-screen app):
// - iOS mutes Web Audio while the ring/silent switch is on, unless the page sets an audio session type (iOS 17+).
//   "transient" lets short game sounds play in silent mode and only ducks the learner's music.
// - iOS only unlocks audio inside a real user activation: touchend, click or keydown (not pointerdown).
// - iOS suspends (or "interrupts") the AudioContext when the app goes to the background, so it is resumed on return
//   and before every sound.
// - If Web Audio is missing or still not running, the same mp3 files play through a small pool of <audio> elements.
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
const GAIN: Partial<Record<SoundName, number>> = { tap: 0.2, select: 0.28, tick: 0.25, wrong: 0.6, correct: 0.8, match: 0.7, break: 0.6, lose: 0.75 };

const buffers = new Map<SoundName, AudioBuffer>();
let loading = false;

type AudioSessionNavigator = { audioSession?: { type: string } };

/**
 * iOS 17+ (and the W3C Audio Session API): ask for a session type that plays even with the silent switch on.
 * "transient" first (short sounds that duck other audio), "playback" if that is refused. Returns the type set, or null.
 */
export function configureAudioSession(nav: unknown = typeof navigator !== "undefined" ? navigator : undefined): string | null {
  const session = (nav as AudioSessionNavigator | undefined)?.audioSession;
  if (!session || typeof session !== "object") return null;
  for (const type of ["transient", "playback"]) {
    try {
      session.type = type;
      if (session.type === type) return type;
    } catch { /* not supported in this browser: try the next type */ }
  }
  return null;
}

const isRunning = (c: AudioContext | null) => !!c && c.state === "running";

/** Resume a suspended or interrupted (iOS) context. Safe to call often. */
function resume(c: AudioContext | null) {
  if (!c || c.state === "running" || c.state === "closed") return;
  try { void c.resume().catch(() => { /* not allowed outside a gesture: the next tap resumes it */ }); } catch { /* old Safari */ }
}

function ac() {
  if (typeof window === "undefined") return null;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (ctx?.state === "closed") ctx = null;
  if (!ctx) {
    configureAudioSession();
    try { ctx = new AC(); } catch { return null; }
  }
  resume(ctx);
  return ctx;
}

const base = () => (typeof import.meta !== "undefined" && import.meta.env?.BASE_URL) || "/";
/** Bump when public/sfx changes: the service worker caches sounds cache-first by URL, so a new version means new URLs. */
export const SFX_VERSION = "2";
const url = (name: SoundName) => `${base()}sfx/${name}.mp3?v=${SFX_VERSION}`;

function loadAll() {
  if (loading || typeof fetch === "undefined") return;
  const c = ac(); if (!c) return;
  loading = true;
  for (const name of SOUND_FILES) {
    fetch(url(name))
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((data) => new Promise<AudioBuffer>((ok, fail) => {
        // Older Safari only has the callback form of decodeAudioData.
        const p = c.decodeAudioData(data, ok, fail) as Promise<AudioBuffer> | undefined;
        p?.then(ok, fail);
      }))
      .then((b) => { buffers.set(name, b); })
      .catch(() => { /* offline before first cache, or an old browser: the fallback tone or <audio> plays */ });
  }
}

// ---- <audio> fallback: a small pool, primed inside the first gesture so iOS lets it play later. ----
const POOL_SIZE = 6;
const pool: HTMLAudioElement[] = [];
let poolNext = 0;
let poolPrimed = false;

function primePool() {
  if (poolPrimed || typeof Audio === "undefined") return;
  poolPrimed = true;
  for (let i = 0; i < POOL_SIZE; i++) {
    try {
      const a = new Audio(url("tap"));
      a.preload = "auto";
      a.muted = true;
      const p = a.play();
      const done = () => { a.pause(); a.currentTime = 0; a.muted = false; };
      if (p && typeof p.then === "function") p.then(done, () => { a.muted = false; }); else done();
      pool.push(a);
    } catch { /* no media element support */ }
  }
}

function playElement(name: SoundName, delay: number) {
  if (typeof Audio === "undefined") return false;
  if (!pool.length) primePool();
  const a = pool.length ? pool[poolNext++ % pool.length] : new Audio();
  const go = () => {
    try {
      a.pause();
      const src = url(name);
      if (!a.src.endsWith(src)) a.src = src;
      a.currentTime = 0;
      a.muted = false;
      a.volume = GAIN[name] ?? 0.9; // iOS ignores volume, other browsers honour it
      void a.play()?.catch(() => { /* still locked: the next tap unlocks it */ });
    } catch { /* ignore */ }
  };
  if (delay > 0) setTimeout(go, delay * 1000); else go();
  return true;
}

/** A soft stand-in tone, used only until the sound files are decoded. */
function tone(c: AudioContext, freq: number, start: number, dur: number, vol = 0.12) {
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
  const c = ac();
  if (!isRunning(c)) { playElement(name, delay); return; }
  const b = buffers.get(name);
  if (!b) { loadAll(); fallback.forEach(([f, s, d]) => tone(c!, f, s + delay, d)); return; }
  const src = c!.createBufferSource(), g = c!.createGain();
  src.buffer = b; g.gain.value = GAIN[name] ?? 0.9;
  src.connect(g).connect(c!.destination);
  src.start(c!.currentTime + delay);
}

/**
 * Run inside a user activation (touchend, click, keydown): set the audio session, create or resume the context,
 * play one silent sample (what iOS needs to really unlock Web Audio), prime the <audio> pool and load the sounds.
 */
export function unlockAudio() {
  configureAudioSession();
  const c = ac();
  if (c && (!unlocked || !isRunning(c))) {
    try {
      const silent = c.createBuffer(1, 1, 22050);
      const s = c.createBufferSource();
      s.buffer = silent; s.connect(c.destination); s.start(0);
    } catch { /* ignore */ }
  }
  if (!c || !isRunning(c)) primePool();
  if (!unlocked) { unlocked = true; loadAll(); }
}

/** For tests: the sound module's view of things. */
export const _soundState = () => ({ unlocked, context: ctx, poolSize: pool.length });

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

// The first touch, click or key press unlocks audio (iOS counts only these as user activation) and loads the sounds.
// After that, every button press gets a soft tap on pointerdown, so it feels instant.
if (typeof document !== "undefined") {
  for (const ev of ["touchend", "click", "keydown"]) document.addEventListener(ev, unlockAudio, { passive: true, capture: true });
  document.addEventListener("pointerdown", (e) => {
    if (!unlocked) return;
    const b = (e.target as HTMLElement | null)?.closest?.("button");
    if (!b || b.disabled) return;
    if (b.classList.contains("choice") || b.classList.contains("chip")) sfx.select(); else sfx.click();
  }, { passive: true });
  // iOS suspends the context in the background: pick it back up when the app returns.
  const wake = () => { if (unlocked && document.visibilityState !== "hidden") resume(ctx); };
  document.addEventListener("visibilitychange", wake);
  if (typeof window !== "undefined") { window.addEventListener("focus", wake); window.addEventListener("pageshow", wake); }
}
