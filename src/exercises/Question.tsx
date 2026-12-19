// Multiple choice, true/false and typed answers (the existing question types of every course).
import { useEffect, useState, type ReactNode } from "react";
import { Icon, Speech, useT, mascotImg, sayCard } from "../components/ui";
import { fd } from "../lib/text";
import { grade } from "../lib/grading";
import { say } from "../lib/speech";
import { Feedback, useEnter, type Step, type StepProps } from "./common";
import { Bidi } from "../components/Bidi";
import { tier } from "../lib/haptics";
import { isTyping, optionForKey } from "../lib/keys";

/** One English letter, or one picture (an emoji). */
export const BIG_CHOICE = /^(?:[A-Za-z]|\p{Extended_Pictographic}[\p{Extended_Pictographic}\uFE0F\u200D]*)$/u;

export function QuestionStep({ step, frame, guide, onAnswer, onNext, broke }: StepProps & { step: Extract<Step, { kind: "question" }> }) {
  const t = useT();
  const q = step.q;
  const [value, setValue] = useState<string | null>(null);
  const [ok, setOk] = useState<boolean | null>(null);
  const [almost, setAlmost] = useState(false);
  useEffect(() => { if (q.speak) { const id = setTimeout(() => say(q.speak!), 250); return () => clearTimeout(id); } }, [q.speak]);
  const check = () => { if (value === null || ok !== null || (q.type === "fill" && !value.trim())) return; const r = grade(q, value); setOk(r.correct); setAlmost(r.almost); onAnswer(r.correct); };
  useEnter(check, ok === null);
  useEffect(() => {
    if ((q.type !== "mcq" && q.type !== "tf") || ok !== null) return;
    const h = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = optionForKey(e.key, q.type === "mcq" ? q.options.length : 2);
      if (k === null) return;
      tier.selection();
      setValue(q.type === "mcq" ? String(k) : k === 0 ? "true" : "false");
    };
    window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h);
  }, [q, ok]);
  const heading = q.passage ? t.readTitle : q.type === "tf" ? t.trueOrFalse : q.type === "fill" ? t.fillBlank : t.chooseAnswer;
  const answerText = q.type === "mcq" ? q.options[q.answer] : q.type === "tf" ? (q.answer ? t.true : t.false) : q.type === "fill" ? q.answer[0] : q.letter;
  const cls = (v: string) => `choice ${value === v ? "selected" : ""} ${ok !== null && value === v ? (ok ? "right" : "wrong") : ""} ${ok === false && isAnswer(v) ? "reveal" : ""}`;
  const isAnswer = (v: string) => (q.type === "mcq" ? v === String(q.answer) : q.type === "tf" ? v === String(q.answer) : false);
  // Choices that are one letter or one picture (the children's alphabet) are shown as big tiles.
  const big = q.type === "mcq" && q.options.every((o) => BIG_CHOICE.test(o.trim()));
  let control: ReactNode;
  if (q.type === "mcq") control = <div className={`choices${big ? " big" : ""}`}>{q.options.map((o, i) => <button key={i} className={cls(String(i))} style={{ "--d": `${i * 45}ms` } as React.CSSProperties} aria-pressed={value === String(i)} disabled={ok !== null} onClick={() => { tier.selection(); setValue(String(i)); }}><span className="key">{fd(i + 1)}</span><span dir="auto"><Bidi text={o} /></span></button>)}</div>;
  else if (q.type === "tf") control = <div className="choices tf">
    <button className={cls("true")} aria-pressed={value === "true"} disabled={ok !== null} onClick={() => { tier.selection(); setValue("true"); }}><span className="tf-ic ok"><Icon name="check" /></span>{t.true}</button>
    <button className={cls("false")} aria-pressed={value === "false"} disabled={ok !== null} onClick={() => { tier.selection(); setValue("false"); }}><span className="tf-ic no"><Icon name="close" /></span>{t.false}</button></div>;
  else control = <input className={`answer-input${q.sentence ? " sentence" : ""} ${ok === null ? "" : ok ? "right" : "wrong"}`} aria-label={t.typeAnswer} type="text" autoComplete="off" autoCapitalize="off" spellCheck={false} autoFocus dir={q.sentence ? "ltr" : "auto"} placeholder={t.typeAnswer} lang={q.sentence ? "en" : undefined} disabled={ok !== null} value={value ?? ""} onChange={(e) => setValue(e.target.value)} />;
  return frame(
    <><p className="kicker">{heading}</p>
      {q.passage && <div className="passage" data-testid="passage">{q.passage.map((line, i) => <span key={i} dir="auto">{line} </span>)}</div>}
      <Speech image={step.exam ? mascotImg("wave") : guide.image} say={q.speak}>
        {q.intro && <small dir="auto"><Bidi text={q.intro} /></small>}<strong className="q"><Bidi text={q.prompt} /></strong>
      </Speech>
      {q.quote && <p className={`q-quote${big ? " big" : ""}${big && q.speak ? " say-card" : ""}`} dir="auto" data-testid="quote" {...(big && q.speak ? sayCard(q.speak, t.tapToListen) : {})}>{q.quote}</p>}
      {control}</>,
    ok === null ? <button className="btn primary wide big-cta" disabled={value === null || (q.type === "fill" && !value.trim())} onClick={check}>{t.check}</button>
      : <Feedback ok={ok} message={ok ? q.success : answerText} hint={ok ? undefined : q.retry} almost={almost ? answerText : undefined} broke={broke} onNext={onNext} />,
    ok === null ? undefined : { mood: ok ? "good" : "bad" },
  );
}
