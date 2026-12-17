// Listening: the device voice reads one of the lesson's English phrases; type what you heard.
import { useEffect, useState } from "react";
import { Speech, useT, Art } from "../components/ui";
import { say } from "../lib/speech";
import { sameSentence, type Phrase } from "../lib/exercises";
import { Feedback, useEnter, type StepProps } from "./common";

export function ListenStep({ phrase, frame, guide, onAnswer, onNext, broke, onCantListen }: StepProps & { phrase: Phrase; onCantListen?(): void }) {
  const t = useT();
  const [value, setValue] = useState("");
  const [res, setRes] = useState<{ ok: boolean; almost: boolean } | null>(null);
  useEffect(() => { const id = setTimeout(() => say(phrase.text), 300); return () => clearTimeout(id); }, [phrase.text]);
  const check = () => { if (!value.trim() || res) return; const r = sameSentence(value, phrase.text); setRes(r); onAnswer(r.ok); };
  useEnter(check, !res);
  return frame(
    <><p className="kicker">{t.listenTitle}</p>
      <Speech image={guide.image}>
        <div className="listen-row">
          <button type="button" className="say big" aria-label={t.listen} onClick={() => say(phrase.text)}><Art name="speaker" /></button>
          <button type="button" className="say big slow" aria-label={t.slower} onClick={() => say(phrase.text, "en-US", 0.55)}><Art name="turtle" /></button>
        </div>
        {res && <small dir="auto">{phrase.meaning}</small>}
      </Speech>
      <input className={`answer-input ${res ? (res.ok ? "right" : "wrong") : ""}`} dir="ltr" lang="en" aria-label={t.listenPh} placeholder={t.listenPh}
        autoComplete="off" autoCapitalize="off" spellCheck={false} autoFocus disabled={!!res} value={value} onChange={(e) => setValue(e.target.value)} />
      {!res && onCantListen && <button type="button" className="cant-listen" onClick={onCantListen}><Art name="speaker-off" className="art-lead" />{t.cantListen}</button>}</>,
    !res ? <button className="btn primary wide big-cta" disabled={!value.trim()} onClick={check}>{t.check}</button>
      : <Feedback ok={res.ok} broke={broke} almost={res.almost ? phrase.text : undefined} message={res.ok ? undefined : <span dir="ltr">{phrase.text}</span>} onNext={onNext} />,
    res ? { mood: res.ok ? "good" : "bad" } : undefined,
  );
}
