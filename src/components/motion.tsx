import { useEffect, useRef, useState } from "react";
import { reducedMotion } from "../lib/fx";
import { sfx } from "../lib/sound";
import { fd } from "../lib/text";

/** A number that counts from its last value to `target` (instantly with reduced motion). */
export function useCountUp(target: number, { duration = 900, delay = 0, from, ticks = false }: { duration?: number; delay?: number; from?: number; ticks?: boolean } = {}) {
  const [value, setValue] = useState(from ?? target);
  const prev = useRef(from ?? target);
  useEffect(() => {
    const start = prev.current;
    prev.current = target;
    if (start === target) { setValue(target); return; }
    if (reducedMotion()) { setValue(target); return; }
    let raf = 0, t0 = 0, lastTick = start;
    const step = (t: number) => {
      if (!t0) t0 = t;
      const k = Math.min(1, (t - t0 - delay) / duration);
      if (k < 0) { raf = requestAnimationFrame(step); return; }
      const e = 1 - Math.pow(1 - k, 3);
      const v = Math.round(start + (target - start) * e);
      if (ticks && v !== lastTick && Math.abs(v - lastTick) >= Math.max(1, Math.abs(target - start) / 12)) { sfx.tick(); lastTick = v; }
      setValue(v);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, duration, delay, ticks]);
  return value;
}

export function CountUp({ value, from, delay, duration, ticks, prefix = "" }: { value: number; from?: number; delay?: number; duration?: number; ticks?: boolean; prefix?: string }) {
  const v = useCountUp(value, { from, delay, duration, ticks });
  return <span className="count-up">{prefix}{fd(v)}</span>;
}

/** A progress bar that grows to `pct` (0..1) after mounting. */
export function AnimatedBar({ pct, className = "", label }: { pct: number; className?: string; label?: string }) {
  const [w, setW] = useState(reducedMotion() ? pct : 0);
  useEffect(() => { const id = requestAnimationFrame(() => setW(pct)); return () => cancelAnimationFrame(id); }, [pct]);
  return (
    <span className={`abar ${className}`} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct * 100)} aria-label={label}>
      <span style={{ transform: `scaleX(${Math.max(0, Math.min(1, w))})` }} />
    </span>
  );
}

/** The streak flame: flickers when the streak is alive, grey when it is not. */
export function Flame({ on, size = 24, big = false }: { on: boolean; size?: number; big?: boolean }) {
  return (
    <svg className={`flame ${on ? "on" : ""} ${big ? "big" : ""}`} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path className="flame-outer" d="M12 2s5.5 4.6 5.5 10.4A5.5 5.5 0 0112 18a5.5 5.5 0 01-5.5-5.6c0-2.2 1.1-3.8 1.1-3.8S8.8 11 10.3 11C10.3 6.4 12 2 12 2z" />
      <path className="flame-inner" d="M12 9.5s2.6 2.3 2.6 5A2.6 2.6 0 0112 17.2a2.6 2.6 0 01-2.6-2.7c0-1.4 1-2.4 1-2.4s.3 1.2 1.1 1.2c0-2.2.5-3.8.5-3.8z" />
    </svg>
  );
}
