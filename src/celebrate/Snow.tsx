// Gentle winter snow behind the home path: a few dots and small six-armed flakes drifting down on one canvas.
// Cheap on purpose: ~30 flakes, about 30 frames a second, paused while the page is hidden; with reduced motion the
// flakes are drawn once and stay still. The snowy caps on banners, cards and the tab bar are pure CSS (winter.css).
import { useEffect, useRef } from "react";
import "./winter.css";
import { reducedMotion } from "../lib/fx";

interface Flake { x: number; y: number; r: number; vy: number; sway: number; phase: number; star: boolean; a: number }

const COUNT_PER_100K_PX = 5.5;
const MAX_FLAKES = 34;

export function makeFlakes(w: number, h: number, rnd: () => number = Math.random): Flake[] {
  const n = Math.max(8, Math.min(MAX_FLAKES, Math.round((w * h) / 100000 * COUNT_PER_100K_PX)));
  return Array.from({ length: n }, () => {
    const star = rnd() < 0.3;
    return {
      x: rnd() * w, y: rnd() * h, r: star ? 4 + rnd() * 3 : 1.6 + rnd() * 2.4,
      vy: 12 + rnd() * 22, sway: 6 + rnd() * 14, phase: rnd() * Math.PI * 2, star, a: 0.55 + rnd() * 0.4,
    };
  });
}

export function Snow() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext?.("2d");
    if (!canvas || !ctx) return;
    const still = reducedMotion();
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    let w = 0, h = 0, flakes: Flake[] = [], raf = 0, last = 0, color = "";
    const readColor = () => { color = document.documentElement.dataset.theme === "dark" ? "220,234,250" : "132,176,226"; };
    const size = () => {
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      flakes = makeFlakes(w, h);
    };
    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      for (const f of flakes) {
        const x = f.x + Math.sin(t / 1000 + f.phase) * f.sway;
        ctx.globalAlpha = f.a;
        if (f.star) {
          ctx.strokeStyle = `rgb(${color})`; ctx.lineWidth = 1.4; ctx.lineCap = "round";
          ctx.beginPath();
          for (let k = 0; k < 3; k++) {
            const ang = (k * Math.PI) / 3 + f.phase;
            const dx = Math.cos(ang) * f.r, dy = Math.sin(ang) * f.r;
            ctx.moveTo(x - dx, f.y - dy); ctx.lineTo(x + dx, f.y + dy);
          }
          ctx.stroke();
        } else {
          ctx.fillStyle = `rgb(${color})`;
          ctx.beginPath(); ctx.arc(x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    };
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame);
      if (t - last < 32) return; // about 30 fps is plenty for slow snow
      const dt = last ? Math.min(0.1, (t - last) / 1000) : 0;
      last = t;
      for (const f of flakes) {
        f.y += f.vy * dt;
        if (f.y - f.r > h) { f.y = -f.r - Math.random() * 20; f.x = Math.random() * w; }
      }
      draw(t);
    };
    const start = () => { if (!raf && !still && document.visibilityState !== "hidden") { last = 0; raf = requestAnimationFrame(frame); } };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    const onVis = () => (document.visibilityState === "hidden" ? stop() : start());
    const onResize = () => { size(); if (still) draw(0); };
    const theme = new MutationObserver(() => { readColor(); if (still) draw(0); });
    readColor(); size();
    if (still) draw(0); else start();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("resize", onResize);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => { stop(); document.removeEventListener("visibilitychange", onVis); window.removeEventListener("resize", onResize); theme.disconnect(); };
  }, []);
  return <canvas ref={ref} className="winter-snow" aria-hidden="true" />;
}
