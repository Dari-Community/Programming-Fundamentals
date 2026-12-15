// Speaking: say one of the lesson's English phrases. Uses SpeechRecognition where the browser has it;
// the step is only added when it is supported, and "I can't speak now" always skips it without a penalty.
import { useEffect, useRef, useState } from "react";
import { SayButton, Speech, useT } from "../components/ui";
import { hear } from "../lib/speech";
import { sameSentence, type Phrase } from "../lib/exercises";
import { ContinueButton, Feedback, type StepProps } from "./common";

export function SpeakStep({ phrase, frame, guide, onAnswer, onNext, broke }: StepProps & { phrase: Phrase }) {
  const t = useT();
  const [state, setState] = useState<"idle" | "listening" | "done" | "skipped">("idle");
  const [heard, setHeard] = useState("");
  const [res, setRes] = useState<{ ok: boolean; almost: boolean } | null>(null);
  const [tries, setTries] = useState(0);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);
  const start = () => {
    setState("listening");
    const h = hear("en-US");
    stop.current = h.stop;
    h.result.then((alts) => {
      const best = alts.map((a) => ({ a, r: sameSentence(a, phrase.text) })).find((x) => x.r.ok) ?? { a: alts[0], r: sameSentence(alts[0], phrase.text) };
      setHeard(best.a);
      // Two tries before it counts as a mistake: recognition itself is not perfect.
      if (best.r.ok || tries >= 1) { setRes(best.r); setState("done"); onAnswer(best.r.ok); }
      else { setTries((n) => n + 1); setState("idle"); }
    }).catch((e: Error) => {
      if (e.message === "denied" || e.message === "unsupported") setState("skipped");
      else setState("idle");
    });
  };
  return frame(
    <><p className="kicker">{t.speakTitle}</p>
      <Speech image={guide.image}><small>{t.speakHint}</small><strong className="q" dir="ltr"><SayButton text={phrase.text} />{phrase.text}</strong><small dir="auto">{phrase.meaning}</small></Speech>
      <div className="speak-zone">
        <button type="button" className={`mic ${state === "listening" ? "on" : ""}`} disabled={state === "listening" || state === "done" || state === "skipped"} onClick={start} aria-label={t.speakStart}>
          <span aria-hidden="true">🎙️</span>
        </button>
        <p role="status" aria-live="polite">{state === "listening" ? t.speakListening : heard ? <>{t.speakHeard} <b dir="ltr">“{heard}”</b>{state === "idle" && <> · {t.speakAgain}</>}</> : state === "skipped" ? t.speakNoMic : t.speakStart}</p>
      </div></>,
    state === "done" && res ? <Feedback ok={res.ok} broke={broke} almost={res.almost ? phrase.text : undefined} message={res.ok ? undefined : <span dir="ltr">{phrase.text}</span>} onNext={onNext} />
      : state === "skipped" ? <ContinueButton onClick={onNext} />
      : <button className="btn ghost wide" onClick={() => { stop.current?.(); onNext(); }}>{t.speakSkip}</button>,
    state === "done" && res ? { mood: res.ok ? "good" : "bad" } : undefined,
  );
}
