// Meet a letter (children's alphabet): the big letter, then its small letter, with one picture word. Its name and the
// word are read aloud as soon as it opens; tapping the card (or the listen button) plays them again.
import { useEffect, type ReactNode } from "react";
import { Speech, sayCard, useT } from "../components/ui";
import { say } from "../lib/speech";
import type { Lesson } from "../content/schema";
import type { GuideView } from "../guides";

type Section = Lesson["sections"][number];

/** What is read aloud for a letter: its name, then its picture word ("B … ball"). */
export const meetSpeech = (l: NonNullable<Section["letter"]>) => `${l.upper}. ${l.word}`;

export function MeetLetter({ section, frame, guide, footer }: {
  section: Section; guide: GuideView; footer: ReactNode;
  frame(body: ReactNode, footer: ReactNode): ReactNode;
}) {
  const t = useT();
  const l = section.letter!;
  const text = meetSpeech(l);
  useEffect(() => { const id = setTimeout(() => say(text), 350); return () => clearTimeout(id); }, [text]);
  return frame(
    <><p className="kicker">{t.meetTitle}</p>
      <div className="meet-card say-card" data-testid="meet" {...sayCard(text, t.tapToListen)}>
        <div className="meet-letters" dir="ltr" lang="en">
          <span className="meet-upper">{l.upper}</span>
          <span className="meet-lower">{l.lower}</span>
        </div>
        <div className="meet-word" dir="ltr" lang="en"><span className="meet-emoji" aria-hidden="true">{l.emoji}</span><strong>{l.word}</strong></div>
      </div>
      <Speech image={guide.image}>{section.text}</Speech>
      <button type="button" className="btn wide meet-listen" onClick={() => say(text)}><span aria-hidden="true">🔊</span> {t.meetListen}</button></>,
    footer,
  );
}
