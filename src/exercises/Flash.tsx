// Flashcards for practice: flip, then say honestly whether you knew it. Moves the card in the spaced-repetition deck.
import { useState } from "react";
import { SayButton, useT } from "../components/ui";
import { useEnter, type StepProps } from "./common";

export function FlashStep({ front, back, english, frame, onAnswer, onNext }: StepProps & { front: string; back: string; english?: boolean }) {
  const t = useT();
  const [flipped, setFlipped] = useState(false);
  useEnter(() => setFlipped(true), !flipped);
  const rate = (ok: boolean) => { onAnswer(ok); onNext(); };
  return frame(
    <><p className="kicker">{t.modes.flashcards[1]}</p>
      <button type="button" className={`flashcard ${flipped ? "flipped" : ""}`} onClick={() => setFlipped(true)} aria-label={t.flip}>
        <span className="face front" dir={english ? "ltr" : "auto"}>{front}</span>
        <span className="face back" dir="auto">{back}</span>
      </button>
      {english && <p className="center"><SayButton text={front} big /></p>}</>,
    !flipped ? <button className="btn primary wide big-cta" autoFocus onClick={() => setFlipped(true)}>{t.flip}</button>
      : <div className="two-btns"><button className="btn danger" onClick={() => rate(false)}>{t.didntKnow}</button><button className="btn primary" autoFocus onClick={() => rate(true)}>{t.knewIt}</button></div>,
  );
}
