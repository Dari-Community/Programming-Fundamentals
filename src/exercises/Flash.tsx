// Flashcards for practice: flip, then rate how well you knew it (again, hard, good, easy). Each button shows when the
// card comes back; the spaced-repetition deck (lib/srs.ts) widens the gap for cards you know and brings back the rest.
import { useState } from "react";
import { useT } from "../components/ui";
import { say } from "../lib/speech";
import { useStore } from "../store";
import { previewGaps, type Grade } from "../lib/srs";
import { fd } from "../lib/text";
import { haptic } from "../lib/haptics";
import { useEnter, type StepProps } from "./common";

export function FlashStep({ id, front, back, english, frame, onNext, onRate, index, total }: StepProps & {
  id: string; front: string; back: string; english?: boolean; onRate(g: Grade): void; index: number; total: number;
}) {
  const t = useT();
  const card = useStore((s) => s.srs?.[id]);
  const [flipped, setFlipped] = useState(false);
  useEnter(() => setFlipped(true), !flipped);
  const m = /^(\p{Extended_Pictographic}[\uFE0F\u200D\p{Extended_Pictographic}]*)\s+(.*)$/su.exec(back);
  const emoji = m?.[1], meaning = m ? m[2] : back;
  const gaps = previewGaps(card);
  const gapText = (d: number) => (d === 0 ? t.gapNow : d >= 60 ? t.gapMonths(fd(Math.round(d / 30))) : t.gapDays(fd(d)));
  const rate = (g: Grade) => { haptic.tap(); onRate(g); onNext(); };
  const state = !card ? t.cardNew : card.lapses > 0 && card.b === 0 ? t.cardRelearn : t.cardReview;
  const grades: [Grade, string, string][] = [[0, t.gradeAgain, "again"], [1, t.gradeHard, "hard"], [2, t.gradeGood, "good"], [3, t.gradeEasy, "easy"]];
  return frame(
    <><div className="fc-top"><p className="kicker">{t.modes.flashcards[1]}</p><span className="fc-count">{t.cardOf(fd(index), fd(total))}</span></div>
      <button type="button" className={`flashcard ${flipped ? "flipped" : ""}`} onClick={() => { setFlipped((f) => !f); if (english) say(front); }} aria-label={english ? `${t.flip} · ${t.tapToListen}` : t.flip} data-say={english ? "" : undefined} aria-pressed={flipped}>
        <span className="face front">
          <span className={`fc-chip ${!card ? "new" : ""}`}>{state}</span>
          <span className="fc-term" dir={english ? "ltr" : "auto"}>{front}</span>
          <small className="fc-hint">{t.tapToFlip}</small>
        </span>
        <span className="face back">
          {emoji && <span className="fc-emoji" aria-hidden="true">{emoji}</span>}
          <span className="fc-meaning" dir="auto">{meaning}</span>
          <small className="fc-term-small" dir={english ? "ltr" : "auto"}>{front}</small>
        </span>
      </button>
    </>,
    !flipped ? <button className="btn primary wide big-cta" autoFocus onClick={() => setFlipped(true)}>{t.flip}</button>
      : <div className="grade-btns" role="group" aria-label={t.howWell}>
          {grades.map(([g, label, cls]) => (
            <button key={g} type="button" className={`grade ${cls}`} autoFocus={g === 2} onClick={() => rate(g)}>
              <strong>{label}</strong><small>{gapText(gaps[g])}</small>
            </button>
          ))}
        </div>,
  );
}
