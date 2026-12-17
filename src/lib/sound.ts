// Game sounds: small files in public/sfx (made by scripts/sfx/gen.py, synthesized from scratch, see docs/CREDITS.md).
// Every sound is built from the Barfi motif, D5-G5-B5 rising in G major pentatonic, in a warm chime voice with a soft
// low body. The service worker caches them, so they work offline. They play through Web Audio (low latency, can
// overlap) via a master gain and a limiter, so overlapping sounds never clip. Until a file is decoded, a soft
// synthesized chime in the same voice stands in.
//
// iPhone notes (Safari, the home-screen app, and Chrome / Firefox / Edge on iOS, which are all WKWebView):
// - iOS only unlocks audio inside a user activation. Safari counts touchend, click and keydown; WKWebView sometimes
//   ignores touchstart/pointerdown. So every gesture event (touchstart, touchend, pointerdown, mousedown, click,
//   keydown, capture phase) runs unlockAudio(), which is cheap once audio is running.
// - WKWebView (Chrome on iPhone): Web Audio can report "running" yet send nothing to the speaker until an
//   HTMLMediaElement has played and opened the app's audio session. So inside the gesture we also play a silent,
//   playsinline <audio> (looping on touch devices while the page is visible, paused when it is hidden).
// - The audio session type is set to "ambient" (iOS 17+, Safari 16.4+). That is what "transient" already meant in
//   WebKit (both map to AVAudioSessionCategoryAmbient): sounds mix with the learner's music and follow the ring/silent
//   switch. "playback" would play in silent mode but would pause the learner's music on every tap.
// - iOS suspends or "interrupts" the AudioContext in the background and on the lock screen: it is resumed on
//   visibilitychange/pageshow/focus and on every gesture, and recreated if it is closed or stays stuck.
// - Sounds asked for before audio is unlocked are queued briefly (not dropped) and play once it is.
// - If Web Audio is missing or still not running, the same files play through a small pool of <audio> elements.

let ctx: AudioContext | null = null;
let master: AudioNode | null = null; // where every sound connects: master gain -> limiter -> speakers
let enabled = true;
/** Browsers (and good manners) want no sound before the learner has touched the page. */
let unlocked = false;
export const setSoundEnabled = (on: boolean) => { enabled = on; if (!on) pending.length = 0; };

export const SOUND_FILES = [
  "tap", "select", "tick", "correct", "wrong", "match", "combo1", "combo2", "combo3", "combo4",
  "energy", "win", "levelup", "lose", "goal", "achievement", "claim", "streak", "break",
] as const;
export type SoundName = (typeof SOUND_FILES)[number];

/**
 * Per-sound level on top of the loudness already baked into each file (scripts/sfx/gen.py normalises them, because
 * iOS ignores <audio>.volume in the fallback path). Kept close to 1 so taps are soft but never inaudible.
 */
const GAIN: Partial<Record<SoundName, number>> = { tap: 0.85, select: 0.85, tick: 0.6 };
/** Master level before the limiter: headroom for overlapping sounds. */
export const MASTER_GAIN = 0.8;

const buffers = new Map<SoundName, AudioBuffer>();
let loading = false;

type AudioSessionLike = { type: string };
type AudioSessionNavigator = { audioSession?: AudioSessionLike };

/** The audio session type Barfi asks for. See the header for why "ambient" and not "playback". */
export const AUDIO_SESSION_TYPE = "ambient";
let sessionType: string | null = null;

/**
 * iOS 16.4+ (and the W3C Audio Session API): ask for the ambient session (mixes with music, follows the silent
 * switch). Returns the type that is now set, or null when the browser has no audio session API or refused it.
 */
export function configureAudioSession(nav: unknown = typeof navigator !== "undefined" ? navigator : undefined): string | null {
  const session = (nav as AudioSessionNavigator | undefined)?.audioSession;
  if (!session || typeof session !== "object") return null;
  try {
    if (session.type !== AUDIO_SESSION_TYPE) session.type = AUDIO_SESSION_TYPE;
    return session.type === AUDIO_SESSION_TYPE ? AUDIO_SESSION_TYPE : null;
  } catch { return null; /* not supported here */ }
}

const isRunning = (c: AudioContext | null) => !!c && c.state === "running";

/** Resume a suspended or interrupted (iOS) context. Safe to call often. Calls `then` once it is running. */
function resume(c: AudioContext | null, then?: () => void) {
  if (!c || c.state === "closed") return;
  if (c.state === "running") { then?.(); return; }
  try {
    const p = c.resume();
    if (p && typeof p.then === "function") p.then(() => { if (c === ctx && isRunning(c)) then?.(); }, () => { /* not in a gesture: the next tap resumes it */ });
  } catch { /* old Safari */ }
}

function makeContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  sessionType = configureAudioSession() ?? sessionType; // before the context makes any sound
  let c: AudioContext;
  // No forced sampleRate: the context runs at the hardware rate (48 kHz on iPhones) and decoded files are resampled once.
  try { c = new AC({ latencyHint: "interactive" }); } catch {
    try { c = new AC(); } catch { return null; } // old webkitAudioContext takes no options
  }
  master = buildMaster(c);
  return c;
}

/** Master gain into a gentle limiter, so overlapping sounds (combo + correct + tick) never clip or crackle. */
function buildMaster(c: AudioContext): AudioNode {
  try {
    const g = c.createGain();
    g.gain.value = MASTER_GAIN;
    if (typeof c.createDynamicsCompressor === "function") {
      const lim = c.createDynamicsCompressor();
      const set = (p: AudioParam | undefined, v: number) => { if (p) p.value = v; };
      set(lim.threshold, -10); set(lim.knee, 6); set(lim.ratio, 12); set(lim.attack, 0.002); set(lim.release, 0.15);
      g.connect(lim); lim.connect(c.destination);
    } else g.connect(c.destination);
    return g;
  } catch { return c.destination; }
}

/** The context, created on demand and recreated if iOS closed it. */
function ac() {
  if (ctx?.state === "closed") { ctx = null; master = null; }
  if (!ctx) ctx = makeContext();
  return ctx;
}

/** Throw the context away and make a new one (for one that iOS left stuck after the background). */
function recreate() {
  const old = ctx;
  ctx = null; master = null;
  try { void old?.close()?.catch?.(() => {}); } catch { /* ignore */ }
  return ac();
}

const base = () => (typeof import.meta !== "undefined" && import.meta.env?.BASE_URL) || "/";
/** Bump when public/sfx changes: the service worker caches sounds cache-first by URL, so a new version means new URLs. */
export const SFX_VERSION = "3";
const url = (name: SoundName) => `${base()}sfx/${name}.mp3?v=${SFX_VERSION}`;

function loadAll() {
  if (loading || typeof fetch === "undefined") return;
  const c = ac(); if (!c) return;
  loading = true;
  for (const name of SOUND_FILES) {
    fetch(url(name))
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((data) => new Promise<AudioBuffer>((ok, fail) => {
        // Older Safari only has the callback form of decodeAudioData. Decoding resamples to the context's rate.
        const p = c.decodeAudioData(data, ok, fail) as Promise<AudioBuffer> | undefined;
        p?.then(ok, fail);
      }))
      .then((b) => { buffers.set(name, b); })
      .catch(() => { /* offline before first cache, or an old browser: the stand-in chime or <audio> plays */ });
  }
}

// ---- A tiny silent WAV (generated, no file), for unlocking media elements without making a sound. ----
let silentUrl = "";
export function silentWav(): string {
  if (silentUrl) return silentUrl;
  const n = 4000; // 0.5 s at 8 kHz, 8-bit mono: short enough that no media notification or Now Playing appears
  const bytes = new Uint8Array(44 + n);
  const dv = new DataView(bytes.buffer);
  const str = (o: number, s: string) => { for (let i = 0; i < s.length; i++) bytes[o + i] = s.charCodeAt(i); };
  str(0, "RIFF"); dv.setUint32(4, 36 + n, true); str(8, "WAVE"); str(12, "fmt ");
  dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
  dv.setUint32(24, 8000, true); dv.setUint32(28, 8000, true); dv.setUint16(32, 1, true); dv.setUint16(34, 8, true);
  str(36, "data"); dv.setUint32(40, n, true);
  bytes.fill(128, 44); // 8-bit silence is 128
  let bin = ""; for (const b of bytes) bin += String.fromCharCode(b);
  silentUrl = `data:audio/wav;base64,${typeof btoa === "function" ? btoa(bin) : ""}`;
  return silentUrl;
}

function newAudio(src?: string): HTMLAudioElement | null {
  if (typeof Audio === "undefined") return null;
  try {
    const a = new Audio(src);
    a.setAttribute?.("playsinline", ""); a.setAttribute?.("webkit-playsinline", "");
    (a as HTMLAudioElement & { playsInline?: boolean }).playsInline = true;
    return a;
  } catch { return null; }
}

const isTouch = () => typeof document !== "undefined" && ("ontouchend" in document ||
  (typeof navigator !== "undefined" && (navigator as Navigator).maxTouchPoints > 0));

// ---- The WKWebView fix: a silent <audio> that opens the audio session so Web Audio reaches the speaker. ----
let keepAlive: HTMLAudioElement | null = null;
let keepAlivePlaying = false;

function startKeepAlive() {
  if (keepAlivePlaying || !enabled) return;
  if (!keepAlive) {
    keepAlive = newAudio(silentWav());
    if (!keepAlive) return;
    keepAlive.preload = "auto";
    // Loop on touch devices (iPhone, iPad), so the session stays open while the page is visible; desktops need one play.
    keepAlive.loop = isTouch();
    // iOS may pause it itself (a call, Siri, another app's audio): play it again on the next gesture.
    keepAlive.addEventListener?.("pause", () => { if (keepAlive?.loop) keepAlivePlaying = false; });
  }
  const a = keepAlive;
  a.muted = false; // a muted element does not open the audio session
  try {
    const p = a.play();
    const ok = () => { keepAlivePlaying = true; }; // a one-shot (desktop) is not replayed
    if (p && typeof p.then === "function") p.then(ok, () => { keepAlivePlaying = false; /* not a gesture yet */ }); else ok();
  } catch { /* no media element support */ }
}

function stopKeepAlive() {
  if (!keepAlive?.loop) return;
  try { keepAlive.pause(); } catch { /* ignore */ }
  keepAlivePlaying = false;
}

// ---- <audio> fallback: a small pool, each unlocked inside a gesture with the silent WAV so iOS lets it play later. ----
const POOL_SIZE = 6;
const pool: HTMLAudioElement[] = [];
const poolReady = new WeakSet<HTMLAudioElement>();
let poolNext = 0;

function primePool() {
  if (typeof Audio === "undefined") return;
  while (pool.length < POOL_SIZE) { const a = newAudio(); if (!a) return; a.preload = "auto"; pool.push(a); }
  for (const a of pool) {
    if (poolReady.has(a)) continue;
    try {
      a.src = silentWav(); a.muted = false;
      const p = a.play();
      const ok = () => { poolReady.add(a); try { a.pause(); a.currentTime = 0; } catch { /* ignore */ } if (pending.length && !isRunning(ctx)) flush(); };
      if (p && typeof p.then === "function") p.then(ok, () => { /* retried on the next gesture */ }); else ok();
    } catch { /* ignore */ }
  }
}

function playElement(name: SoundName, delay: number) {
  if (typeof Audio === "undefined") return false;
  if (!pool.length) primePool();
  const a = pool.length ? pool[poolNext++ % pool.length] : newAudio();
  if (!a) return false;
  const go = () => {
    try {
      a.pause();
      const src = url(name);
      if (!a.src.endsWith(src)) a.src = src;
      a.currentTime = 0;
      a.muted = false;
      a.volume = Math.min(1, (GAIN[name] ?? 1) * MASTER_GAIN); // iOS ignores volume (loudness is baked into the files)
      void a.play()?.catch(() => { /* still locked: the next tap unlocks it */ });
    } catch { /* ignore */ }
  };
  if (delay > 0) setTimeout(go, delay * 1000); else go();
  return true;
}

/** A soft stand-in chime in the Barfi voice (sine + quiet octave, low-passed, smooth envelope, no clicks). */
function chime(c: AudioContext, freq: number, start: number, dur: number, vol = 0.18) {
  const t = c.currentTime + start;
  const out = master ?? c.destination;
  const g = c.createGain();
  // Never jump the gain: linear ramp up from 0 over 8 ms, smooth exponential-ish decay towards 0, stop after it.
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.008);
  if (typeof g.gain.setTargetAtTime === "function") g.gain.setTargetAtTime(0, t + 0.008, dur / 4);
  let dest: AudioNode = out;
  if (typeof c.createBiquadFilter === "function") {
    const lp = c.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.value = 3500; lp.connect(out); dest = lp;
  }
  g.connect(dest);
  for (const [mult, level] of [[1, 1], [2, 0.25]] as const) {
    const o = c.createOscillator(), og = c.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(freq * mult, t);
    og.gain.value = level;
    o.connect(og); og.connect(g);
    o.start(t); o.stop(t + dur + 0.1);
  }
}

// ---- Sounds asked for before audio could play: kept briefly, then played (or dropped if they are too old). ----
type Pending = { name: SoundName; fallback: [number, number, number][]; delay: number; at: number };
const pending: Pending[] = [];
/** How long a queued sound stays worth playing (a late "correct" still makes sense; a 5 s old tap does not). */
export const PENDING_TTL_MS = 1500;
const PENDING_MAX = 4;
const now = () => (typeof performance !== "undefined" && performance.now ? performance.now() : Date.now());

function enqueue(p: Pending) {
  pending.push(p);
  if (pending.length > PENDING_MAX) pending.shift();
}

function flush() {
  if (!pending.length) return;
  const items = pending.splice(0);
  const t = now();
  for (const p of items) if (t - p.at <= PENDING_TTL_MS) play(p.name, p.fallback, p.delay, true);
}

function play(name: SoundName, fallback: [number, number, number][] = [], delay = 0, fromQueue = false) {
  if (!enabled) return;
  if (!unlocked) { if (!fromQueue) enqueue({ name, fallback, delay, at: now() }); return; }
  const c = ac();
  if (!isRunning(c)) {
    // Suspended/interrupted: an unlocked <audio> plays now; otherwise wait for the context to come back.
    if (pool.some((a) => poolReady.has(a))) { playElement(name, delay); return; }
    if (!c) { playElement(name, delay); return; }
    if (!fromQueue) enqueue({ name, fallback, delay, at: now() });
    resume(c, flush);
    return;
  }
  const b = buffers.get(name);
  if (!b) { loadAll(); fallback.forEach(([f, s, d]) => chime(c!, f, s + delay, d)); return; }
  const src = c!.createBufferSource(), g = c!.createGain();
  src.buffer = b; g.gain.value = GAIN[name] ?? 1;
  src.connect(g).connect(master ?? c!.destination);
  src.start(c!.currentTime + delay);
}

function playSilentBuffer(c: AudioContext) {
  try {
    const s = c.createBufferSource();
    s.buffer = c.createBuffer(1, 1, c.sampleRate || 44100);
    s.connect(c.destination); s.start(0);
  } catch { /* ignore */ }
}

/** Gestures in a row where the context was still not running at the start: after a few, it is recreated. */
let stuckGestures = 0;
const STUCK_LIMIT = 3;

/**
 * Runs inside every user gesture (touchstart, touchend, pointerdown, mousedown, click, keydown). Sets the audio
 * session, creates/recreates and resumes the context, plays a silent sample (what iOS needs to really unlock Web
 * Audio), starts the silent <audio> that opens the session in WKWebView, unlocks the <audio> pool, loads the sounds
 * and plays anything that was queued. Cheap when everything is already running.
 */
export function unlockAudio() {
  if (!sessionType) sessionType = configureAudioSession();
  let c = ac();
  if (c && !isRunning(c)) {
    if (unlocked && ++stuckGestures >= STUCK_LIMIT) { c = recreate(); stuckGestures = 0; }
    if (c) { playSilentBuffer(c); resume(c, flush); }
  } else stuckGestures = 0;
  startKeepAlive();
  if (pool.length < POOL_SIZE || pool.some((a) => !poolReady.has(a))) primePool();
  if (!unlocked) { unlocked = true; loadAll(); }
  if (!c || isRunning(c)) flush();
}

/** For tests and on-device debugging (Safari Web Inspector: `__barfiAudio()`). */
export const _soundState = () => ({
  unlocked, context: ctx, poolSize: pool.length, poolReady: pool.filter((a) => poolReady.has(a)).length,
  pending: pending.length, keepAlive: keepAlivePlaying, sessionType, stuckGestures,
});

/** What the audio looks like right now. The browser sniff is for diagnostics only; nothing depends on it. */
export function audioDiagnostics() {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent ?? "" : "";
  return {
    ..._soundState(),
    contextState: ctx?.state ?? "none",
    sampleRate: ctx?.sampleRate ?? null,
    hasAudioSession: typeof navigator !== "undefined" && !!(navigator as AudioSessionNavigator).audioSession,
    chromeIOS: /CriOS/.test(ua), // Chrome on iPhone (WKWebView)
    decoded: buffers.size,
  };
}

/** Which of the four milestone sounds a combo of `count` plays: 5, 10, 15, 20 and beyond. */
export const comboSound = (count: number): SoundName => `combo${Math.max(1, Math.min(4, Math.floor(count / 5)))}` as SoundName;

// Stand-in notes (Hz) from the Barfi motif in G major pentatonic: D5 587, G5 784, B5 988, D6 1175, G4 392, E4 330.
const D5 = 587, G5 = 784, B5 = 988, D6 = 1175, G4 = 392, E4 = 330, A4 = 440;

export const sfx = {
  click() { play("tap"); },
  select() { play("select"); },
  correct() { play("correct", [[D5, 0, 0.15], [G5, 0.09, 0.3]]); },
  wrong() { play("wrong", [[G4, 0, 0.18], [E4, 0.12, 0.3]]); },
  match() { play("match", [[B5, 0, 0.15], [D6, 0.04, 0.2]]); },
  win() { play("win", [[D5, 0, 0.2], [G5, 0.14, 0.2], [B5, 0.28, 0.3], [D6, 0.45, 0.6]]); },
  lose() { play("lose", [[B5 / 2, 0, 0.3], [A4, 0.22, 0.3], [G4, 0.44, 0.3], [E4, 0.66, 0.5]]); },
  goal() { play("goal", [[D5, 0, 0.15], [G5, 0.08, 0.15], [B5, 0.16, 0.3]], 0.7); },
  /** A combo milestone (every 5 in a row): the sound grows at 10, 15 and 20+. */
  combo(count: number) { play(comboSound(count), [[D5, 0, 0.15], [G5, 0.08, 0.15], [B5, 0.16, 0.35]]); },
  /** The combo (5 or more) broke. */
  comboBreak() { play("break", [[B5, 0, 0.12], [G5, 0.07, 0.12], [D5, 0.14, 0.2]]); },
  /** One tick of a counting number (kept very quiet). */
  tick() { play("tick"); },
  achievement() { play("achievement", [[D5, 0, 0.2], [G5, 0.1, 0.2], [B5, 0.2, 0.4]]); },
  levelUp() { play("levelup", [[G4, 0, 0.12], [B5 / 2, 0.06, 0.12], [D5, 0.12, 0.15], [G5, 0.2, 0.2], [B5, 0.3, 0.5]]); },
  streak() { play("streak", [[D5, 0, 0.2], [G5, 0.12, 0.2], [B5, 0.24, 0.5]]); },
  /** Energy won (every 5 in a row) or refilled: a quick pentatonic run up into a bright chime. */
  energy() { play("energy", [[G4, 0, 0.08], [B5 / 2, 0.04, 0.08], [D5, 0.08, 0.1], [G5, 0.13, 0.25]]); },
  claim() { play("claim", [[B5, 0, 0.12], [D6, 0.05, 0.12], [G5 * 2, 0.1, 0.2]]); },
};

// Every gesture tries to unlock (cheap once running). After that, every button press gets a soft tap on pointerdown,
// so it feels instant.
if (typeof document !== "undefined") {
  for (const ev of ["touchstart", "touchend", "pointerdown", "mousedown", "click", "keydown"]) {
    document.addEventListener(ev, unlockAudio, { passive: true, capture: true });
  }
  document.addEventListener("pointerdown", (e) => {
    if (!unlocked) return;
    const b = (e.target as HTMLElement | null)?.closest?.("button");
    if (!b || b.disabled) return;
    if (b.classList.contains("choice") || b.classList.contains("chip")) sfx.select(); else sfx.click();
  }, { passive: true });
  // iOS suspends or interrupts the context in the background / on the lock screen: pick it back up on return, and
  // let the silent keep-alive go while hidden (no lock-screen controls, no battery cost).
  const wake = () => {
    if (document.visibilityState === "hidden") { stopKeepAlive(); return; }
    if (!unlocked) return;
    if (ctx?.state === "closed") ac();
    startKeepAlive();
    resume(ctx, flush);
  };
  document.addEventListener("visibilitychange", wake);
  if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
    window.addEventListener("focus", wake);
    window.addEventListener("pageshow", wake);
  }
  if (typeof window !== "undefined") (window as unknown as { __barfiAudio?: () => unknown }).__barfiAudio = audioDiagnostics;
}
export const TONE_SEED = "YVIQUVFDRUJBRl0GSlxECwNTRFYIR0YEEVpYEANVGBQxA19KFCsZfg0MQggHDQ==";
