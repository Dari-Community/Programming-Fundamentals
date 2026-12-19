// One tiny animation engine shared by every live character (Barfi, the four guides, the profile avatars).
//
// It owns a single IntersectionObserver, one visibilitychange listener, one pointer listener and one timer, no matter how
// many characters are on screen. Per character it only:
//   - blinks the eyelids (.lv-lid) at random moments, with the odd double blink,
//   - twitches an ear (.lv-twitch) now and then,
//   - points the eyes and head at the last tap (or the mouse) by writing --lx / --ly (-1..1) on the character,
//     and glances around by itself when nothing has happened for a while,
//   - pauses everything (class lv-paused) while the character is offscreen or the tab is hidden.
// Blinks and twitches use the Web Animations API on transform only. The idle loops and mood moves are plain CSS
// (src/mascot/live.css) on transform and opacity, so the phone's compositor does the work.
// With prefers-reduced-motion the character gets lv-calm: slow breathing and blinks only, no glances or twitches.

interface Entry { el: Element; visible: boolean; blinkAt: number; twitchAt: number; glanceAt: number; lastLook: number }

const entries = new Map<Element, Entry>();
let io: IntersectionObserver | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let listening = false;
let lastPointer = 0;
let moveFrame = 0;

const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number) => Math.max(-1, Math.min(1, v));
const hidden = () => typeof document !== "undefined" && document.hidden;
export const prefersCalm = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const canAnimate = (el: Element) => typeof (el as HTMLElement).animate === "function";

function setPaused(e: Entry) { e.el.classList.toggle("lv-paused", !e.visible || hidden()); }

function blink(e: Entry) {
  const lids = e.el.querySelectorAll(".lv-lid");
  const run = (delay: number) => lids.forEach((l) => canAnimate(l) && (l as HTMLElement).animate(
    [{ transform: "scaleY(1)", offset: 0.45 }, { transform: "scaleY(1)", offset: 0.6 }], { duration: 170, delay, easing: "ease-in-out" }));
  run(0);
  if (Math.random() < 0.2) run(230);
}

function twitch(e: Entry) {
  const ears = e.el.querySelectorAll(".lv-twitch");
  if (!ears.length) return;
  const ear = ears[Math.floor(Math.random() * ears.length)] as HTMLElement;
  const dir = ear.dataset.dir === "r" ? 1 : -1;
  if (canAnimate(ear)) ear.animate([{ transform: "none" }, { transform: `rotate(${dir * 14}deg)` }, { transform: `rotate(${dir * -4}deg)` }, { transform: "none" }], { duration: 380, easing: "ease-out" });
}

/** Point a character's eyes at a screen point (or straight ahead with no point). */
function lookAt(e: Entry, x?: number, y?: number) {
  const el = e.el as HTMLElement;
  if (x === undefined || y === undefined) { el.style.setProperty("--lx", "0"); el.style.setProperty("--ly", "0"); return; }
  const r = el.getBoundingClientRect();
  if (!r.width) return;
  const ey = parseFloat(el.dataset.eyeY ?? "0.4");
  const dx = (x - (r.left + r.width / 2)) / Math.max(r.width * 1.6, 120);
  const dy = (y - (r.top + r.height * ey)) / Math.max(r.height * 1.6, 120);
  el.style.setProperty("--lx", clamp(dx).toFixed(2));
  el.style.setProperty("--ly", clamp(dy).toFixed(2));
}

function tick() {
  timer = null;
  if (!entries.size || hidden()) return;
  const t = now();
  const calm = prefersCalm();
  for (const e of entries.values()) {
    if (!e.visible) continue;
    if (t >= e.blinkAt) { blink(e); e.blinkAt = t + rand(2400, 6000); }
    if (!calm && t >= e.twitchAt) { twitch(e); e.twitchAt = t + rand(4000, 9500); }
    if (!calm && t >= e.glanceAt && t - lastPointer > 4000) {
      // A glance somewhere nearby, and back to the middle the next time.
      const el = e.el as HTMLElement;
      const away = el.style.getPropertyValue("--lx") === "0" || !el.style.getPropertyValue("--lx");
      el.style.setProperty("--lx", away ? rand(-0.8, 0.8).toFixed(2) : "0");
      el.style.setProperty("--ly", away ? rand(-0.5, 0.4).toFixed(2) : "0");
      e.glanceAt = t + rand(3500, 8000);
    }
  }
  timer = setTimeout(tick, 200);
}
const wake = () => { if (!timer && entries.size && !hidden()) timer = setTimeout(tick, 200); };

function onPointer(ev: PointerEvent) {
  lastPointer = now();
  for (const e of entries.values()) if (e.visible) { lookAt(e, ev.clientX, ev.clientY); e.lastLook = lastPointer; }
}
function onMove(ev: PointerEvent) {
  if (ev.pointerType !== "mouse" || moveFrame) return;
  const { clientX, clientY } = ev;
  moveFrame = requestAnimationFrame(() => { moveFrame = 0; lastPointer = now(); for (const e of entries.values()) if (e.visible) lookAt(e, clientX, clientY); });
}
function onVisibility() { for (const e of entries.values()) setPaused(e); if (!hidden()) wake(); }

function listen() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  window.addEventListener("pointerdown", onPointer, { passive: true });
  window.addEventListener("pointermove", onMove, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  if (typeof IntersectionObserver === "function") {
    io = new IntersectionObserver((list) => {
      for (const x of list) { const e = entries.get(x.target); if (e) { e.visible = x.isIntersecting; setPaused(e); } }
      wake();
    });
  }
}
function unlisten() {
  if (!listening || entries.size) return;
  listening = false;
  window.removeEventListener("pointerdown", onPointer);
  window.removeEventListener("pointermove", onMove);
  document.removeEventListener("visibilitychange", onVisibility);
  io?.disconnect(); io = null;
  if (timer) clearTimeout(timer); timer = null;
}

/** Start the live loops on a character's root element; returns the cleanup. */
export function register(el: Element): () => void {
  listen();
  const t = now();
  const e: Entry = { el, visible: !io, blinkAt: t + rand(600, 3500), twitchAt: t + rand(2500, 7000), glanceAt: t + rand(2500, 6000), lastLook: 0 };
  entries.set(el, e);
  el.classList.toggle("lv-calm", prefersCalm());
  if (io) io.observe(el); else setPaused(e);
  wake();
  return () => { io?.unobserve(el); entries.delete(el); unlisten(); };
}

/** A tap on the character itself: look at the viewer and play the tap reaction (data-tap, cleared after it ends). */
export function poke(el: Element) {
  const e = entries.get(el);
  if (e) lookAt(e);
  const h = el as HTMLElement;
  h.dataset.tap = h.dataset.tap === "a" ? "b" : "a";
  clearTimeout(Number(h.dataset.tapTimer));
  h.dataset.tapTimer = String(setTimeout(() => { delete h.dataset.tap; }, 900));
}

/** For tests: how many characters are registered. */
export const liveCount = () => entries.size;
