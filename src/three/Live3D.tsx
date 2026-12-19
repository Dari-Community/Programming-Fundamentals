// <Live3D who="barfi" moment="lessonComplete" still={...} />: a character moment drawn in real 3D when it can be
// (WebGL, model present, motion allowed), otherwise the `still` picture standing still, or nothing. Never a flat
// picture moved with CSS. three.js loads only when the 3D path is taken (CharacterStage's own chunk).
import { useEffect, useState, type ReactNode } from "react";
import { reducedMotion } from "../lib/fx";
import { CharacterStage, characterReady, type CharacterId } from "./CharacterStage";
import { MOMENT_MOOD, loops, type Moment } from "./moments";
import type { Mood } from "./moods";

export interface Live3DProps {
  who: CharacterId;
  /** The moment (picks the mood from the mapping table) or a mood directly. */
  moment?: Moment;
  mood?: Mood;
  /** Change it to play a fresh variation (e.g. a tap counter). */
  play?: number | string;
  /** Override the mood's own looping. */
  loop?: boolean;
  frame?: "body" | "bust" | "auto";
  confetti?: boolean;
  className?: string;
  /** Shown when 3D can't run: a static picture (no CSS motion) or nothing. */
  still?: ReactNode;
  onTap?: () => void;
  label?: string;
}

export function Live3D({ who, moment, mood, play, loop, frame, confetti, className = "", still = null, onTap, label }: Live3DProps) {
  const m = mood ?? (moment ? MOMENT_MOOD[moment] : "idle");
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => {
    let gone = false;
    if (reducedMotion()) { setOk(false); return; }
    void characterReady(who).then((r) => { if (!gone) setOk(r); });
    return () => { gone = true; };
  }, [who]);
  const tap = onTap ? { role: "button", tabIndex: 0, onClick: onTap, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") onTap(); } } : {};
  return (
    <span className={`live3d ${ok ? "is-3d" : "is-still"} ${className}`} data-who={who} data-mood={m} aria-label={label} {...(label && !onTap ? { role: "img" } : {})} {...tap}>
      {ok ? <CharacterStage who={who} mood={m} play={play} loop={loop ?? loops(m)} frame={frame} confetti={confetti} onFail={() => setOk(false)} />
        : ok === false ? still : null}
    </span>
  );
}

/** The picture a 3D moment shows where 3D can't run: the artwork standing still (no CSS motion, no fake blinks). */
export function StillArt({ src, className = "" }: { src: string; className?: string }) {
  return <img className={`char-still ${className}`} src={src} alt="" draggable={false} />;
}
