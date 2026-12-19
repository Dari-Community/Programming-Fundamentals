// Put pieces in order: unit-review order lists (existing) and English word arrangement from lesson phrases.
import { useState } from "react";
import { Speech, useT } from "../components/ui";
import { fd, shuffle } from "../lib/text";
import { say } from "../lib/speech";
import { Feedback, useEnter, type StepProps } from "./common";

interface Props extends StepProps {
  kicker: string; title?: string; hint: string;
  /** What to build, in the learner's language (the Dari or Pashto sentence), shown right above the answer line. */
  source?: string;
  /** Tiles to offer (the answer's pieces plus any distractors). */
  tiles: string[];
  /** How many tiles the answer has. */
  need: number;
  isRight(chosen: string[]): boolean;
  answer: string[];
  /** Review mode: a wrong order costs energy and the learner tries again; otherwise show the answer and move on. */
  retryUntilRight?: boolean;
  ltr?: boolean; numbered?: boolean; say?: string;
  /** Energy left (Infinity with Barfi Super or in practice). */
  energy: number; outOfEnergy(): void;
}

export function ArrangeStep(p: Props) {
  const t = useT();
  // Shuffle once per exercise (the step is keyed per position), never on a re-render: the session re-renders while the
  // learner thinks (energy, combo, the guide's animation) and a bank that moves under a finger cannot be tapped.
  const shuffled = () => shuffle(p.tiles.map((text, i) => ({ text, i })));
  const [bank, setBank] = useState(shuffled);
  const [chosen, setChosen] = useState<number[]>([]);
  const [ok, setOk] = useState<boolean | null>(null);
  const full = p.retryUntilRight ? chosen.length === p.need : chosen.length > 0;
  const check = () => { if (!full || ok !== null) return; const r = p.isRight(chosen.map((i) => p.tiles[i])); setOk(r); p.onAnswer(r); if (r && p.say) setTimeout(() => say(p.say!), 150); };
  useEnter(check, ok === null);
  const dir = p.ltr ? "ltr" : undefined;
  const retry = () => { if (p.energy <= 0) return p.outOfEnergy(); setChosen([]); setOk(null); setBank(shuffled()); };
  const next = ok || !p.retryUntilRight ? p.onNext : retry;
  return p.frame(
    <><p className="kicker">{p.kicker}</p>{p.title && <h1 className="step-title" dir="auto">{p.title}</h1>}
      <Speech image={p.guide.image} moment={ok === null ? "hint" : undefined} say={p.say && ok !== null ? p.say : undefined}>{p.hint}</Speech>
      {p.source && <p className="arrange-source" dir="auto" data-testid="arrange-source">{p.source}</p>}
      <div className={`answer-line ${p.numbered ? "column" : "row"} ${ok === true ? "solved" : ok === false ? "failed" : ""}`} dir={dir}>
        {chosen.map((i, k) => <button key={`${i}:${p.tiles[i]}`} className="chip pop-in" disabled={ok !== null} onClick={() => setChosen(chosen.filter((x) => x !== i))}>{p.numbered && <b>{fd(k + 1)}</b>}{p.tiles[i]}</button>)}
      </div>
      <div className="bank" dir={dir}>{bank.map((x) => { const used = chosen.includes(x.i); return <button key={`${x.i}:${x.text}`} className={`chip ${used ? "used" : ""}`} aria-hidden={used || undefined} tabIndex={used ? -1 : undefined} disabled={used || ok !== null} onClick={() => setChosen([...chosen, x.i])}>{x.text}</button>; })}</div></>,
    ok === null ? <button className="btn primary wide big-cta" disabled={!full} onClick={check}>{t.check}</button>
      : <Feedback ok={ok} broke={p.broke} message={ok ? undefined : p.numbered ? <>{p.answer.map((x, k) => <span key={k}>{fd(k + 1)}. {x}<br /></span>)}</> : <span dir="ltr">{p.answer.join(" ")}</span>} hint={ok ? undefined : p.retryUntilRight ? " " : undefined} onNext={next} />,
    ok === null ? undefined : { mood: ok ? "good" : "bad" },
  );
}
