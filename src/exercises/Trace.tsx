// Letter tracing (children's alphabet): the child draws a letter with a finger (touch, pen or mouse), stroke by stroke.
// Help goes down with the level: 1 grey letter + numbered start dot + arrows + dotted guide + a demo to replay,
// 2 faint outline + start dot, 3 an empty box with its handwriting lines. A miss never costs anything: the stroke is
// cleared and the demo plays again. When every stroke is drawn the step counts as one right answer.
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Speech, useT, mascotImg } from "../components/ui";
import { say } from "../lib/speech";
import { haptic } from "../lib/haptics";
import { sfx } from "../lib/sound";
import { reducedMotion } from "../lib/fx";
import { LINES, strokesOf, type Pt } from "../lib/strokes";
import { arrowAt, lengthOf, matchStroke, partOf, pointAt, svgPath, toBox, viewOf, type TraceLevel } from "../lib/trace";
import type { TraceQuestion } from "../content/schema";
import { Feedback, type Step, type StepProps } from "./common";

/** Misses on one stroke after which a level 2 or 3 stroke shows its faint guide too. */
const EXTRA_HELP_AFTER = 2;

export function TraceStep({ step, frame, guide, onAnswer, onNext, broke }: StepProps & { step: Extract<Step, { kind: "question" }> }) {
  const t = useT();
  const q = step.q as TraceQuestion;
  const level = q.level as TraceLevel;
  const strokes = useMemo(() => strokesOf(q.letter), [q.letter]);
  const view = useMemo(() => viewOf(strokes), [strokes]);
  const upper = q.letter === q.letter.toUpperCase();
  const [done, setDone] = useState<boolean[]>(() => strokes.map(() => false));
  const [drawing, setDrawing] = useState<Pt[]>([]);
  const [misses, setMisses] = useState(0);
  const [missed, setMissed] = useState(false);
  const [finished, setFinished] = useState(false);
  const [demo, setDemo] = useState<number | null>(null); // progress 0..1 of the demo on the current stroke
  const pointer = useRef<number | null>(null);
  const pts = useRef<Pt[]>([]);
  const svg = useRef<SVGSVGElement>(null);
  const next = done.findIndex((d) => !d);
  const current = next >= 0 ? strokes[next] : null;

  // Read the letter's name aloud, and with full help show how the first stroke goes.
  useEffect(() => {
    const id = setTimeout(() => { if (q.speak) say(q.speak); if (level === 1) playDemo(); }, 300);
    return () => clearTimeout(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Older Android WebViews scroll the page on touchmove even with touch-action: none; stop that while tracing.
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const stop = (e: TouchEvent) => { if (e.cancelable) e.preventDefault(); };
    el.addEventListener("touchmove", stop, { passive: false });
    el.addEventListener("touchstart", stop, { passive: false });
    return () => { el.removeEventListener("touchmove", stop); el.removeEventListener("touchstart", stop); };
  }, []);

  // The demo: a dot that moves along the current stroke, leaving its trail (a still highlight with reduced motion).
  const raf = useRef(0);
  function playDemo() {
    cancelAnimationFrame(raf.current);
    if (reducedMotion()) { setDemo(1); raf.current = window.setTimeout(() => setDemo(null), 1400) as unknown as number; return; }
    const s = current ?? strokes[0];
    const ms = s.length === 1 ? 600 : Math.min(1800, 500 + lengthOf(s) * 9);
    const t0 = performance.now();
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / ms);
      setDemo(k);
      if (k < 1) raf.current = requestAnimationFrame(tick);
      else raf.current = window.setTimeout(() => setDemo(null), 500) as unknown as number;
    };
    raf.current = requestAnimationFrame(tick);
  }
  useEffect(() => () => { cancelAnimationFrame(raf.current); clearTimeout(raf.current); }, []);

  const at = (e: ReactPointerEvent<SVGSVGElement>) => toBox(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect(), view);
  const down = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (finished || pointer.current !== null || next < 0) return;
    e.preventDefault();
    pointer.current = e.pointerId;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* not all browsers */ }
    cancelAnimationFrame(raf.current); setDemo(null); setMissed(false);
    pts.current = [at(e)];
    setDrawing(pts.current);
  };
  const move = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (pointer.current !== e.pointerId) return;
    e.preventDefault();
    const p = at(e), last = pts.current[pts.current.length - 1];
    if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 0.8) return;
    pts.current = [...pts.current, p];
    setDrawing(pts.current);
  };
  const up = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (pointer.current !== e.pointerId) return;
    pointer.current = null;
    const path = pts.current;
    pts.current = [];
    setDrawing([]);
    if (next < 0) return;
    const tap = lengthOf(path) < 3;
    const k = matchStroke(path, strokes, done, next, level);
    if (k >= 0) {
      const now = done.map((d, i) => d || i === k);
      setDone(now); setMisses(0);
      if (now.every(Boolean)) { setFinished(true); onAnswer(true); }
      else { haptic.tap(); sfx.select(); }
      return;
    }
    // A tap on a stroke that is not a dot is just a touch, not a try.
    if (tap && strokes[next].length > 1) return;
    setMisses((m) => m + 1); setMissed(true);
    setTimeout(playDemo, 250);
  };
  const clear = () => { setDone(strokes.map(() => false)); setMisses(0); setMissed(false); setDrawing([]); };

  const L = upper ? LINES.upper : LINES.lower;
  const lines = upper ? [L.top, (LINES.upper.top + LINES.upper.base) / 2, LINES.upper.base] : [LINES.lower.top, LINES.lower.mid, LINES.lower.base, LINES.lower.desc];
  const extra = level > 1 && misses >= EXTRA_HELP_AFTER;
  const w = view.size / 100; // keep line widths the same on screen whatever the zoom
  const help = t.traceHelp[level];
  const box = (
    <svg ref={svg} className={`trace-box level-${level}${missed ? " missed" : ""}${finished ? " finished" : ""}`} viewBox={`${view.x} ${view.y} ${view.size} ${view.size}`}
      role="img" aria-label={t.traceBox(q.letter)} data-testid="trace-box" data-level={level}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up}>
      {/* the handwriting lines */}
      {lines.map((y, i) => <line key={y} className={`trace-line${i === 1 ? " mid" : ""}${i === lines.length - (upper ? 1 : 2) ? " base" : ""}`}
        x1={view.x} x2={view.x + view.size} y1={y} y2={y} strokeWidth={0.8 * w} />)}
      {/* level 1: the grey letter; level 2: a faint outline */}
      {level < 3 && strokes.map((s, i) => s.length === 1
        ? <circle key={`s${i}`} className={`trace-shape l${level}`} cx={s[0][0]} cy={s[0][1]} r={(level === 1 ? 6 : 4) * w} />
        : <path key={`s${i}`} className={`trace-shape l${level}`} d={svgPath(s)} strokeWidth={(level === 1 ? 13 : 9) * w} />)}
      {/* strokes already drawn */}
      {strokes.map((s, i) => done[i] && (s.length === 1
        ? <circle key={`d${i}`} className="trace-done" cx={s[0][0]} cy={s[0][1]} r={5 * w} />
        : <path key={`d${i}`} className="trace-done" d={svgPath(s)} strokeWidth={8 * w} />))}
      {/* the current stroke: a dotted guide and arrows (level 1, or after a few misses) */}
      {current && current.length > 1 && (level === 1 || extra) && <path className="trace-guide" d={svgPath(current)} strokeWidth={2.2 * w} strokeDasharray={`${0.1} ${5 * w}`} />}
      {current && level === 1 && [0.3, 0.7].map((k) => {
        const a = arrowAt(current, k);
        return a && <path key={k} className="trace-arrow" d={`M${-3 * w} ${-3 * w} L${3 * w} 0 L${-3 * w} ${3 * w}`} strokeWidth={1.8 * w}
          transform={`translate(${a.x} ${a.y}) rotate(${a.angle})`} />;
      })}
      {/* where to start */}
      {current && (level < 3 || extra) && <g className="trace-start">
        <circle cx={current[0][0]} cy={current[0][1]} r={(level === 1 ? 5.5 : 4.5) * w} />
        {level === 1 && <text x={current[0][0]} y={current[0][1]} dy={2.2 * w} fontSize={6.5 * w} textAnchor="middle">{next + 1}</text>}
      </g>}
      {/* the demo */}
      {current && demo !== null && <>
        {current.length > 1 && <path className="trace-demo" d={svgPath(partOf(current, demo))} strokeWidth={6 * w} />}
        <circle className="trace-finger" cx={pointAt(current, demo)[0]} cy={pointAt(current, demo)[1]} r={4 * w} />
      </>}
      {/* the child's finger */}
      {drawing.length > 0 && (drawing.length === 1
        ? <circle className="trace-ink" cx={drawing[0][0]} cy={drawing[0][1]} r={3 * w} />
        : <path className="trace-ink" d={svgPath(drawing)} strokeWidth={6 * w} />)}
    </svg>
  );
  return frame(
    <><p className="kicker">{t.traceTitle}</p>
      <Speech image={step.exam ? mascotImg("wave") : guide.image} say={q.speak}>
        <strong className="q">{q.prompt}</strong>
        <small dir="auto">{missed ? t.traceMiss : help}</small>
      </Speech>
      <div className="trace-wrap">
        <div className="trace-meta" aria-hidden="true">
          {q.emoji && <span className="trace-emoji">{q.emoji}</span>}
          <span className={`trace-case ${upper ? "big" : "small"}`}>{upper ? t.traceBig : t.traceSmall}</span>
        </div>
        {box}
      </div></>,
    finished
      ? <Feedback ok message={q.success ?? t.traceSuccess} broke={broke} onNext={onNext} />
      : <div className="trace-actions">
          {(level < 3 || misses > 0) && <button type="button" className="btn wide trace-watch" onClick={playDemo}><span aria-hidden="true">👀</span> {t.traceWatch}</button>}
          <button type="button" className="btn ghost wide trace-clear" onClick={clear} disabled={!done.some(Boolean)}><span aria-hidden="true">🔄</span> {t.traceClear}</button>
        </div>,
    finished ? { mood: "good" } : undefined,
  );
}
