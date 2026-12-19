// <Live3D who="barfi" moment="lessonComplete" still={...} />: a character moment drawn in real 3D. The `still` picture
// shows only where 3D truly can't run (reduced motion, no WebGL, no model, or the browser keeps taking WebGL away);
// a slow or failed download, a busy moment (too many stages) or a lost context waits and tries again, with the box
// kept empty meanwhile, so a slow phone network never leaves a character as a flat picture. Never a picture moved
// with CSS. three.js loads only when the 3D path is taken (CharacterStage's own chunk).
import { useEffect, useRef, useState, type ReactNode } from "react";
import { reducedMotion } from "../lib/fx";
import { CharacterStage, characterState, type CharacterId, type StageFail } from "./CharacterStage";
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

/** Waits before trying 3D again after a passing failure (ms): quick at first, then every half minute at most. */
export const RETRY_MS = [1000, 3000, 8000, 15000, 30000];
/** Contexts the browser may take away from one moment in a row before it counts as "WebGL can't run here". */
export const MAX_LOST = 4;
/** A stage mounts when its box comes this close to the screen, and lets its WebGL context go when it is far away. */
const NEAR = "300px";

type Phase = "wait" | "3d" | "still";

export function Live3D({ who, moment, mood, play, loop, frame, confetti, className = "", still = null, onTap, label }: Live3DProps) {
  const m = mood ?? (moment ? MOMENT_MOOD[moment] : "idle");
  const box = useRef<HTMLSpanElement>(null);
  const [phase, setPhase] = useState<Phase>("wait");
  // bumped to ask again (a retry); also the stage's key, so a retry mounts a fresh stage (a new WebGL context)
  const [attempt, setAttempt] = useState(0);
  const tries = useRef(0), lost = useRef(0);
  const [near, setNear] = useState(true);

  // Only boxes on or near the screen hold a WebGL context (a long home path has a guide per chapter).
  useEffect(() => {
    const el = box.current;
    if (!el || typeof IntersectionObserver !== "function") return;
    const io = new IntersectionObserver((es) => setNear(es.some((e) => e.isIntersecting)), { rootMargin: NEAR });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const retryTimer = useRef(0);
  const retryLater = () => {
    const ms = RETRY_MS[Math.min(tries.current, RETRY_MS.length - 1)];
    tries.current++;
    setPhase("wait");
    window.clearTimeout(retryTimer.current);
    retryTimer.current = window.setTimeout(() => setAttempt((n) => n + 1), ms);
  };
  useEffect(() => () => window.clearTimeout(retryTimer.current), []);
  // Back online or back to the app: try at once instead of waiting out the pause.
  useEffect(() => {
    if (phase !== "wait" || !tries.current) return;
    const now = () => { if (document.visibilityState !== "hidden") { window.clearTimeout(retryTimer.current); setAttempt((n) => n + 1); } };
    window.addEventListener("online", now);
    document.addEventListener("visibilitychange", now);
    return () => { window.removeEventListener("online", now); document.removeEventListener("visibilitychange", now); };
  }, [phase]);

  useEffect(() => {
    let gone = false;
    if (reducedMotion()) { setPhase("still"); return; }
    void characterState(who).then((s) => {
      if (gone) return;
      if (s === "retry") retryLater(); else setPhase(s);
    });
    return () => { gone = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [who, attempt]);
  // a new character starts its own count
  useEffect(() => { tries.current = 0; lost.current = 0; }, [who]);

  const onFail = (why: StageFail) => {
    if (why === "webgl" || why === "missing") { setPhase("still"); return; }
    if (why === "lost" && ++lost.current >= MAX_LOST) { setPhase("still"); return; }
    retryLater();
  };

  const tap = onTap ? { role: "button", tabIndex: 0, onClick: onTap, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") onTap(); } } : {};
  const on3d = phase === "3d";
  return (
    <span ref={box} className={`live3d ${on3d ? "is-3d" : phase === "still" ? "is-still" : "is-wait"} ${className}`} data-who={who} data-mood={m} aria-label={label} {...(label && !onTap ? { role: "img" } : {})} {...tap}>
      {on3d && near ? <CharacterStage key={attempt} who={who} mood={m} play={play} loop={loop ?? loops(m)} frame={frame} confetti={confetti} onFail={onFail} />
        : on3d || phase === "wait" ? <span className="char-stage is-wait" aria-hidden="true" />
          : still}
    </span>
  );
}

/** The picture a 3D moment shows where 3D can't run: the artwork standing still (no CSS motion, no fake blinks). */
export function StillArt({ src, className = "" }: { src: string; className?: string }) {
  return <img className={`char-still ${className}`} src={src} alt="" draggable={false} />;
}
