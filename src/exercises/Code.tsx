// Interactive code exercises (made in lib/codeExercises.ts): tap the output, fill the missing token, build the line
// (tap or drag), and a mini runner. Code always reads left to right, isolated from the right-to-left interface.
import { useRef, useState, type ReactNode, type PointerEvent as RPointerEvent } from "react";
import { createPortal } from "react-dom";
import { Speech, useT } from "../components/ui";
import { fd } from "../lib/text";
import { useCodeText, type CodeText } from "../i18n/code";
import { gradeBuild, gradeFill, joinTokens, runSlots, type CodeEx } from "../lib/codeExercises";
import { runPython, type RunResult } from "../lib/pyrun";
import { ContinueButton, Feedback, useEnter, type StepProps } from "./common";
import "./code.css";

type Of<T extends CodeEx["type"]> = Extract<CodeEx, { type: T }>;

/** A block of code, left to right inside the right-to-left page. `render` may swap one line for an interactive one. */
function CodeBlock({ lines, render, label }: { lines: string[]; render?(line: number): ReactNode | undefined; label?: string }) {
  return (
    <div className="cx-code" dir="ltr" translate="no" aria-label={label}>
      {lines.map((l, i) => <div key={i} className="cx-line">{render?.(i) ?? (l || " ")}</div>)}
    </div>
  );
}

function Output({ text, label, error, s, goal }: { text: string; label: string; error?: RunResult["error"]; s: CodeText; goal?: boolean }) {
  return (
    <div className={`cx-out ${goal ? "goal" : ""} ${error ? "has-error" : ""}`}>
      <small>{label}</small>
      <pre dir="ltr" translate="no">{text || (error ? "" : s.noOutput)}</pre>
      {error && <p className="cx-err" role="alert">
        <b dir="ltr">{error.kind === "Limit" || error.kind === "Unsupported" ? "" : `${error.kind}: ${error.message}`}</b>
        <span>{s.errorHelp[error.kind] ?? s.errorHelp.other}{error.line ? ` (${s.line(fd(error.line))})` : ""}</span>
      </p>}
    </div>
  );
}

export function CodeStep(p: StepProps & { ex: CodeEx }) {
  switch (p.ex.type) {
    case "output": return <OutputStep {...p} ex={p.ex} />;
    case "fill": return <FillStep {...p} ex={p.ex} />;
    case "build": return <BuildStep {...p} ex={p.ex} />;
    case "run": return <RunStep {...p} ex={p.ex} />;
  }
}

function useGraded(p: StepProps) {
  const [ok, setOk] = useState<boolean | null>(null);
  const done = (r: boolean) => { setOk(r); p.onAnswer(r); };
  return { ok, done };
}

function Footer({ p, ok, ready, onCheck, answer }: { p: StepProps; ok: boolean | null; ready: boolean; onCheck(): void; answer: ReactNode }) {
  const t = useT();
  useEnter(onCheck, ok === null);
  return ok === null
    ? <button className="btn primary wide big-cta" disabled={!ready} onClick={onCheck}>{t.check}</button>
    : <Feedback ok={ok} broke={p.broke} message={ok ? undefined : answer} onNext={p.onNext} />;
}

// ---------- tap the output ----------
function OutputStep(p: StepProps & { ex: Of<"output"> }) {
  const s = useCodeText();
  const { ex } = p;
  const [value, setValue] = useState<number | null>(null);
  const { ok, done } = useGraded(p);
  const check = () => { if (value === null || ok !== null) return; done(value === ex.answer); };
  const cls = (i: number) => `choice cx-choice ${value === i ? "selected" : ""} ${ok !== null && value === i ? (ok ? "right" : "wrong") : ""} ${ok === false && i === ex.answer ? "reveal" : ""}`;
  return p.frame(
    <><p className="kicker">{s.outputKicker}</p>
      <Speech image={p.guide.image}>{s.outputHint}</Speech>
      <CodeBlock lines={ex.code} />
      <div className="choices cx-choices" role="radiogroup">{ex.options.map((o, i) => (
        <button key={i} role="radio" className={cls(i)} style={{ "--d": `${i * 45}ms` } as React.CSSProperties} aria-checked={value === i} disabled={ok !== null} onClick={() => setValue(i)}>
          <span className="key">{fd(i + 1)}</span><pre dir="ltr" translate="no">{o}</pre>
        </button>))}
      </div></>,
    <Footer p={p} ok={ok} ready={value !== null} onCheck={check} answer={<pre className="cx-inline" dir="ltr">{ex.options[ex.answer]}</pre>} />,
    ok === null ? undefined : { mood: ok ? "good" : "bad" },
  );
}

// ---------- fill the missing token ----------
function FillStep(p: StepProps & { ex: Of<"fill"> }) {
  const s = useCodeText();
  const { ex } = p;
  // Bank chips by position (two chips may show the same text, like two brackets).
  const [filled, setFilled] = useState<(number | null)[]>(() => ex.blanks.map(() => null));
  const { ok, done } = useGraded(p);
  const full = filled.every((x) => x !== null);
  const check = () => { if (!full || ok !== null) return; done(gradeFill(ex, filled.map((x) => ex.bank[x!]))); };
  const place = (chip: number) => { const k = filled.indexOf(null); if (k < 0) return; const n = [...filled]; n[k] = chip; setFilled(n); };
  const clear = (k: number) => { const n = [...filled]; n[k] = null; setFilled(n); };
  const line = ex.code[ex.line], toks = ex.tokens;
  const parts: ReactNode[] = [];
  let at = 0;
  ex.blanks.forEach((b, k) => {
    parts.push(line.slice(at, toks[b].start));
    const chip = filled[k];
    parts.push(<button key={k} className={`cx-blank ${chip === null ? "empty" : "filled"} ${filled.indexOf(null) === k && ok === null ? "next" : ""} ${ok === true ? "right" : ok === false ? "wrong" : ""}`}
      aria-label={chip === null ? s.blank(fd(k + 1)) : ex.bank[chip]} disabled={ok !== null || chip === null} onClick={() => clear(k)}>
      {chip === null ? " " : ex.bank[chip]}</button>);
    at = toks[b].end;
  });
  parts.push(line.slice(at));
  return p.frame(
    <><p className="kicker">{s.fillKicker}</p>
      <Speech image={p.guide.image}>{s.fillHint}</Speech>
      <CodeBlock lines={ex.code} render={(i) => (i === ex.line ? <>{parts}</> : undefined)} />
      {ex.output !== undefined && <Output text={ex.output} label={s.goal} s={s} goal />}
      <div className="bank cx-bank" dir="ltr">{ex.bank.map((b, i) => { const used = filled.includes(i); return (
        <button key={i} className={`chip cx-chip ${used ? "used" : ""}`} aria-hidden={used || undefined} tabIndex={used ? -1 : undefined} disabled={used || ok !== null || full} onClick={() => place(i)} translate="no">{b}</button>); })}
      </div></>,
    <Footer p={p} ok={ok} ready={full} onCheck={check} answer={<code className="cx-inline" dir="ltr">{line.trim()}</code>} />,
    ok === null ? undefined : { mood: ok ? "good" : "bad" },
  );
}

// ---------- build the line ----------
function BuildStep(p: StepProps & { ex: Of<"build"> }) {
  const s = useCodeText();
  const { ex } = p;
  const tiles = [...ex.tokens, ...ex.extra];
  // Shuffled once per exercise: a bank that moves under a finger cannot be tapped.
  const [bank] = useState(() => { const order = tiles.map((_, i) => i); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; } return order; });
  const [chosen, setChosen] = useState<number[]>([]);
  const { ok, done } = useGraded(p);
  const check = () => { if (!chosen.length || ok !== null) return; done(gradeBuild(ex, chosen.map((i) => tiles[i]))); };
  const zone = useRef<HTMLDivElement>(null);
  const drag = useDrag(zone, (tile, index) => {
    // Dropped on the line: put it there (moving it if it was already placed). Dropped elsewhere: take it out.
    setChosen((c) => { const rest = c.filter((x) => x !== tile); if (index === null) return rest; const n = [...rest]; n.splice(Math.min(index, n.length), 0, tile); return n; });
  });
  const off = ok !== null;
  return p.frame(
    <><p className="kicker">{s.buildKicker}</p>
      <Speech image={p.guide.image}>{s.buildHint}</Speech>
      <CodeBlock lines={ex.code} render={(i) => (i === ex.line ? (
        <div ref={zone} className={`cx-drop ${drag.over ? "over" : ""} ${ok === true ? "right" : ok === false ? "wrong" : ""}`} style={{ marginInlineStart: `${ex.indent.length * 0.6}em` }} data-empty={s.empty}>
          {chosen.map((i) => <button key={i} data-tile={i} className={`chip cx-chip cx-drag placed pop-in ${drag.id === i ? "dragging" : ""}`} disabled={off} translate="no"
            onClick={() => !drag.moved() && setChosen(chosen.filter((x) => x !== i))} onPointerDown={(e) => drag.start(e, i)}>{tiles[i]}</button>)}
        </div>) : undefined)} />
      {ex.output !== undefined && <Output text={ex.output} label={s.goal} s={s} goal />}
      <div className="bank cx-bank" dir="ltr">{bank.map((i) => { const used = chosen.includes(i); return (
        <button key={i} className={`chip cx-chip cx-drag ${used ? "used" : ""} ${drag.id === i ? "dragging" : ""}`} aria-hidden={used || undefined} tabIndex={used ? -1 : undefined} disabled={used || off} translate="no"
          onClick={() => !drag.moved() && setChosen([...chosen, i])} onPointerDown={(e) => drag.start(e, i)}>{tiles[i]}</button>); })}
      </div>
      {drag.ghost}</>,
    <Footer p={p} ok={ok} ready={chosen.length > 0} onCheck={check} answer={<code className="cx-inline" dir="ltr">{joinTokens(ex.tokens)}</code>} />,
    ok === null ? undefined : { mood: ok ? "good" : "bad" },
  );
}

/** Pointer drag for chips (mouse, touch and pen). A short press stays a tap, so tapping always works without dragging. */
function useDrag(zone: React.RefObject<HTMLDivElement | null>, drop: (tile: number, index: number | null) => void) {
  const [id, setId] = useState<number | null>(null);
  const [pos, setPos] = useState<{ x: number; y: number; text: string } | null>(null);
  const [over, setOver] = useState(false);
  const state = useRef<{ tile: number; x: number; y: number; moved: boolean; text: string } | null>(null);
  const movedRef = useRef(false);
  const inZone = (x: number, y: number) => { const r = zone.current?.getBoundingClientRect(); return !!r && x >= r.left - 12 && x <= r.right + 12 && y >= r.top - 16 && y <= r.bottom + 16; };
  const indexAt = (x: number, y: number) => {
    const chips = [...(zone.current?.querySelectorAll<HTMLElement>("[data-tile]") ?? [])].filter((c) => Number(c.dataset.tile) !== state.current?.tile);
    const k = chips.findIndex((c) => { const r = c.getBoundingClientRect(); return y < r.top ? true : y <= r.bottom && x < r.left + r.width / 2; });
    return k < 0 ? chips.length : k;
  };
  const start = (e: RPointerEvent<HTMLButtonElement>, tile: number) => {
    if (e.button !== 0) return;
    movedRef.current = false;
    state.current = { tile, x: e.clientX, y: e.clientY, moved: false, text: e.currentTarget.textContent ?? "" };
    const el = e.currentTarget;
    const move = (ev: PointerEvent) => {
      const st = state.current; if (!st) return;
      if (!st.moved && Math.hypot(ev.clientX - st.x, ev.clientY - st.y) < 8) return;
      if (!st.moved) { st.moved = true; movedRef.current = true; setId(tile); try { el.setPointerCapture(ev.pointerId); } catch { /* already released */ } }
      ev.preventDefault();
      setPos({ x: ev.clientX, y: ev.clientY, text: st.text }); setOver(inZone(ev.clientX, ev.clientY));
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
      const st = state.current; state.current = null;
      if (st?.moved && ev.type === "pointerup") drop(st.tile, inZone(ev.clientX, ev.clientY) ? indexAt(ev.clientX, ev.clientY) : null);
      setId(null); setPos(null); setOver(false);
      // The click that follows a drag must not also count as a tap.
      setTimeout(() => { movedRef.current = false; }, 0);
    };
    window.addEventListener("pointermove", move, { passive: false }); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
  };
  // Portalled to <body>: the step's entrance animation would otherwise offset a fixed-position ghost.
  const ghost = pos ? createPortal(<span className="chip cx-chip cx-ghost" dir="ltr" aria-hidden="true" style={{ left: pos.x, top: pos.y }}>{pos.text}</span>, document.body) : null;
  return { id, over, ghost, start, moved: () => movedRef.current };
}

// ---------- mini runner ----------
function RunStep(p: StepProps & { ex: Of<"run"> }) {
  const s = useCodeText();
  const { ex } = p;
  const [values, setValues] = useState(() => ex.slots.map((x) => x.choices[0]));
  const [active, setActive] = useState(0);
  const [result, setResult] = useState<RunResult | null>(null);
  const run = () => setResult(runPython(runSlots(ex, values).join("\n")));
  const pick = (v: string) => { const n = [...values]; n[active] = v; setValues(n); setResult(null); };
  const render = (line: number) => {
    const slots = ex.slots.map((x, k) => ({ ...x, k })).filter((x) => x.line === line);
    if (!slots.length) return undefined;
    const l = ex.code[line], parts: ReactNode[] = [];
    let at = 0;
    for (const x of slots) {
      parts.push(l.slice(at, x.start));
      parts.push(<button key={x.k} className={`cx-slot ${active === x.k ? "active" : ""}`} aria-pressed={active === x.k} aria-label={`${s.pickValue}: ${values[x.k]}`} onClick={() => setActive(x.k)}>{values[x.k]}<span aria-hidden="true">▾</span></button>);
      at = x.end;
    }
    parts.push(l.slice(at));
    return <>{parts}</>;
  };
  return p.frame(
    <><p className="kicker">{s.runKicker}</p>
      <Speech image={p.guide.image}>{s.runHint}</Speech>
      <CodeBlock lines={ex.code} render={render} />
      <p className="cx-pick-label">{s.pickValue}</p>
      <div className="bank cx-bank" dir="ltr" role="radiogroup">{ex.slots[active].choices.map((c) => (
        <button key={c} role="radio" aria-checked={values[active] === c} className={`chip cx-chip ${values[active] === c ? "on" : ""}`} onClick={() => pick(c)} translate="no">{c}</button>))}
      </div>
      {result && <><Output text={result.output} label={s.output} error={result.error} s={s} />
        <button className="btn cx-run-again" onClick={run}>▶ {s.runAgain}</button></>}</>,
    result ? <ContinueButton onClick={p.onNext} disabled={p.quitting} /> : <button className="btn primary wide big-cta cx-run" onClick={run}>▶ {s.run}</button>,
  );
}
