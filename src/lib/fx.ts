// A tiny particle system on one shared canvas: confetti, bursts and sparkles.
// No dependencies. The canvas exists only while particles are alive; nothing runs when the screen is still.
// With prefers-reduced-motion every effect is skipped.

interface P { x: number; y: number; vx: number; vy: number; g: number; life: number; max: number; size: number; color: string; rot: number; vr: number; shape: 0 | 1 | 2 }

const MAX_PARTICLES = 220;
const COLORS = ["#3b78c2", "#2f9c95", "#ef7d7f", "#ffd34d", "#7a4fb3", "#4f93db", "#ffffff"];
export const PALETTE: readonly string[] = COLORS;
let canvas: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D | null = null;
let parts: P[] = [];
let raf = 0, last = 0, dpr = 1;

export const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

function ensure() {
  if (canvas || typeof document === "undefined") return !!canvas;
  canvas = document.createElement("canvas");
  canvas.className = "fx-canvas";
  canvas.setAttribute("aria-hidden", "true");
  document.body.appendChild(canvas);
  ctx = canvas.getContext("2d");
  resize();
  window.addEventListener("resize", resize);
  return !!ctx;
}
function resize() {
  if (!canvas) return;
  dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
}
function teardown() {
  cancelAnimationFrame(raf); raf = 0;
  window.removeEventListener("resize", resize);
  canvas?.remove(); canvas = null; ctx = null; parts = [];
}

function frame(t: number) {
  if (!ctx || !canvas) return;
  const dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016); last = t;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  parts = parts.filter((p) => (p.life += dt) < p.max && p.y < innerHeight + 40);
  for (const p of parts) {
    p.vy += p.g * dt; p.vx *= 0.992; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    const fade = 1 - Math.max(0, (p.life - p.max * 0.7) / (p.max * 0.3));
    ctx.globalAlpha = Math.max(0, fade);
    ctx.fillStyle = p.color;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
    if (p.shape === 0) ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
    else if (p.shape === 1) { ctx.beginPath(); ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2); ctx.fill(); }
    else { ctx.beginPath(); for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; ctx.lineTo(Math.cos(a) * p.size, Math.sin(a) * p.size); ctx.lineTo(Math.cos(a + Math.PI / 4) * p.size * 0.35, Math.sin(a + Math.PI / 4) * p.size * 0.35); } ctx.fill(); }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  if (parts.length) raf = requestAnimationFrame(frame); else teardown();
}

function add(list: P[]) {
  if (reducedMotion() || !ensure()) return;
  parts.push(...list);
  if (parts.length > MAX_PARTICLES) parts.splice(0, parts.length - MAX_PARTICLES);
  if (!raf) { last = 0; raf = requestAnimationFrame(frame); }
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];

/** Confetti raining from the top of the screen. */
export function confetti(count = 90, colors: readonly string[] = COLORS) {
  if (typeof window === "undefined") return;
  add(Array.from({ length: count }, () => ({
    x: rnd(0, innerWidth), y: rnd(-80, -10), vx: rnd(-60, 60), vy: rnd(80, 240), g: 160, life: 0, max: rnd(2.2, 3.4),
    size: rnd(6, 11), color: pick(colors), rot: rnd(0, 6), vr: rnd(-8, 8), shape: (Math.random() < 0.75 ? 0 : 1) as 0 | 1,
  })));
}

/** A burst from a point (or the centre of an element). Stronger bursts throw more, faster particles. */
export function burst(at: { x: number; y: number } | Element | null, strength = 1, colors: readonly string[] = COLORS) {
  if (typeof window === "undefined" || !at) return;
  let x: number, y: number;
  if (at instanceof Element) { const r = at.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 2; } else ({ x, y } = at);
  const n = Math.round(14 + strength * 12);
  add(Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + rnd(-0.2, 0.2), sp = rnd(120, 260) * (0.7 + strength * 0.25);
    return { x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, g: 420, life: 0, max: rnd(0.6, 1.1), size: rnd(4, 8), color: pick(colors), rot: 0, vr: rnd(-6, 6), shape: (i % 3 === 0 ? 2 : 1) as 1 | 2 };
  }));
}

/** A few rising sparkles, for small rewards (an XP pop, a claimed quest). */
export function sparkle(at: Element | null, colors: readonly string[] = ["#ffd34d", "#ffffff", "#4f93db"]) {
  if (!at || typeof window === "undefined") return;
  const r = at.getBoundingClientRect();
  add(Array.from({ length: 10 }, () => ({
    x: rnd(r.left, r.right), y: rnd(r.top, r.bottom), vx: rnd(-30, 30), vy: rnd(-160, -60), g: 60, life: 0, max: rnd(0.6, 1), size: rnd(4, 7), color: pick(colors), rot: 0, vr: 3, shape: 2 as const,
  })));
}

/** Gentle screen shake for big moments only (adds a class for 400 ms). */
export function shake(el: Element | null) {
  if (!el || reducedMotion()) return;
  el.classList.remove("fx-shake");
  void (el as HTMLElement).offsetWidth;
  el.classList.add("fx-shake");
  setTimeout(() => el.classList.remove("fx-shake"), 450);
}
