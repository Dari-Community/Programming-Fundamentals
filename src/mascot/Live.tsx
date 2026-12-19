import { useEffect, useRef, type ReactNode } from "react";
import { register, poke } from "./engine";

/**
 * What a live character is doing. Every character understands every state; parts a character lacks simply sit still.
 *  idle      breathing, blinks, glances (the default)
 *  correct   squint-smile, cheer, tail flick           wrong     gentle head tilt and a small encouraging nod
 *  combo     smile and a wave (short, in-lesson)       streak    fire, an excited jump with squash and stretch
 *  complete  a happy dance that keeps going            wave      a friendly wave
 *  think     head tilt, eyes up                        curious   tilt, ear perked, little "oh" mouth
 *  sleepy    heavy lids, slow nodding                  searching looking left and right
 *  loading   a playful bob with a wagging tail         talk      mouth moving as if speaking
 */
export type LiveState = "idle" | "correct" | "wrong" | "combo" | "streak" | "complete" | "wave" | "think" | "curious" | "sleepy" | "searching" | "loading" | "talk";

export interface LiveProps {
  state?: LiveState;
  className?: string;
  /** Accessible name; without one the character is decoration (aria-hidden). */
  label?: string;
  /** Tapping the character plays a cute reaction; on by default. */
  tappable?: boolean;
  onTap?(): void;
}

/** The shared shell of every live character: registers it with the engine and handles taps. */
export function Live({ kind, viewBox, eyeY, state = "idle", className = "", label, tappable = true, onTap, children }: LiveProps & { kind: string; viewBox: string; eyeY: number; children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => (ref.current ? register(ref.current) : undefined), []);
  return (
    <span ref={ref} className={`lv lv-${kind} ${className}`} data-state={state} data-eye-y={eyeY}
      role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}
      onPointerDown={tappable ? (e) => { poke(e.currentTarget); onTap?.(); } : undefined}>
      <svg viewBox={viewBox} focusable="false">
        <g className="lv-all"><g className="lv-breathe">{children}</g></g>
      </svg>
    </span>
  );
}

/** Eyes with lids, pupils that follow --lx/--ly, a squint-smile alternative and worried brows: one per character eye. */
export function Eye({ id, cx, cy, rx, ry, iris, irisR, lid, outline = "#4a5068", sw = 2.6 }: { id: string; cx: number; cy: number; rx: number; ry: number; iris: string; irisR: number; lid: string; outline?: string; sw?: number }) {
  return (
    <g>
      <clipPath id={id}><ellipse cx={cx} cy={cy} rx={rx} ry={ry} /></clipPath>
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="#fff" />
      <g clipPath={`url(#${id})`}>
        <g className="lv-pupil">
          <circle cx={cx} cy={cy + ry * 0.08} r={irisR} fill={iris} />
          <circle cx={cx} cy={cy + ry * 0.08} r={irisR * 0.56} fill="#222c40" />
          <circle cx={cx + irisR * 0.34} cy={cy - irisR * 0.36} r={irisR * 0.32} fill="#fff" />
          <circle cx={cx - irisR * 0.32} cy={cy + irisR * 0.4} r={irisR * 0.15} fill="#fff" />
        </g>
        <g className="lv-lid">
          <rect x={cx - rx - 1} y={cy - ry - 1} width={rx * 2 + 2} height={ry * 2 + 2} fill={lid} />
          <rect x={cx - rx - 1} y={cy + ry - 1.5} width={rx * 2 + 2} height={2.5} fill={outline} />
        </g>
      </g>
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke={outline} strokeWidth={sw} />
    </g>
  );
}
