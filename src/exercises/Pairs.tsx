// Match the pairs: unit reviews (existing) and each lesson's concepts (term ↔ meaning).
import { useEffect, useState } from "react";
import { useT } from "../components/ui";
import { fd, shuffle } from "../lib/text";
import { Feedback, type StepProps } from "./common";
import { solvablePairs } from "../lib/exercises";

export function PairsStep({ title, kicker, pairs: given, done: doneText, ltrLeft, frame, onAnswer, onNext, energy, outOfEnergy }: StepProps & {
  title: string; kicker?: string; pairs: [string, string][]; done?: string; ltrLeft?: boolean;
  /** Energy left (Infinity with Barfi Super or in practice); at 0 the session pauses on the out-of-energy screen. */
  energy: number; outOfEnergy(): void;
}) {
  const t = useT();
  // Only pairs where every tile has exactly one partner reach the board (see lib/exercises.ts).
  const [pairs] = useState(() => solvablePairs(given));
  const [left] = useState(() => shuffle(pairs.map((p, i) => ({ i, text: p[0] }))));
  const [right] = useState(() => shuffle(pairs.map((p, i) => ({ i, text: p[1] }))));
  const [sel, setSel] = useState<{ l: number | null; r: number | null }>({ l: null, r: null });
  const [matched, setMatched] = useState<number[]>([]);
  const [justMatched, setJustMatched] = useState<number | null>(null);
  const [wrong, setWrong] = useState<number[] | null>(null);
  const [done, setDone] = useState(false);
  useEffect(() => { if (energy <= 0 && !done) { const id = setTimeout(outOfEnergy, 500); return () => clearTimeout(id); } }, [energy, outOfEnergy, done]);
  useEffect(() => { if (justMatched === null) return; const id = setTimeout(() => setJustMatched(null), 450); return () => clearTimeout(id); }, [justMatched]);
  const choose = (side: "l" | "r", i: number) => {
    const next = { ...sel, [side]: i };
    if (next.l === null || next.r === null) return setSel(next);
    setSel({ l: null, r: null });
    if (next.l === next.r) {
      onAnswer(true);
      const m = [...matched, next.l]; setMatched(m); setJustMatched(next.l);
      if (m.length === pairs.length) setTimeout(() => setDone(true), 350);
    } else {
      onAnswer(false);
      setWrong([next.l, next.r]); setTimeout(() => setWrong(null), 600);
    }
  };
  const tile = (side: "l" | "r", x: { i: number; text: string }) => {
    const isWrong = wrong && wrong[side === "l" ? 0 : 1] === x.i;
    const isMatched = matched.includes(x.i);
    return <button key={x.i} dir={side === "l" && ltrLeft ? "ltr" : "auto"} disabled={isMatched || done} aria-pressed={sel[side] === x.i} onClick={() => choose(side, x.i)}
      className={`choice tile ${sel[side] === x.i ? "selected" : ""} ${isMatched ? "right" : ""} ${justMatched === x.i ? "just" : ""} ${isWrong ? "wrong" : ""}`}>{x.text}</button>;
  };
  return frame(
    <><p className="kicker">{kicker ?? t.pairsTitle}</p><h1 className="step-title">{title}</h1>
      <div className="match"><div>{left.map((x) => tile("l", x))}</div><div>{right.map((x) => tile("r", x))}</div></div></>,
    done ? <Feedback ok message={doneText} onNext={onNext} /> : <span className="foot-hint">{fd(matched.length)} / {fd(pairs.length)}</span>,
    done ? { mood: "good" } : undefined,
  );
}
