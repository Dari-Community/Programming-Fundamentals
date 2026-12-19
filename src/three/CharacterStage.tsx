// <CharacterStage who="barfi" mood="cheer" />: one character, drawn in 3D from public/3d/<who>.glb, playing a random
// variation of the mood asked for (clips named <mood>_<n>, see moods.ts). Character motion is real 3D only: until the
// GLB exists, without WebGL, or if loading fails, the stage draws nothing (never the flat artwork moved by CSS).
// Callers that need to know ahead of time ask characterReady() and leave the moment out when it says no.
// three.js and the GLB load only when a stage mounts (their own chunk), never in the main bundle.
import { useEffect, useRef, useState } from "react";
import type { KidId } from "../mascot";
import { reducedMotion } from "../lib/fx";
import { capDpr } from "./levels";
import { nextClip, type Mood } from "./moods";
import { hasWebGL, isIOS, isLowEnd, loadGlb, watchVisible } from "./support";
import type { CharacterHandle } from "./characterScene";
import "./three.css";

export type CharacterId = "barfi" | KidId;

/**
 * At most this many character canvases at once. Phones (iPhone Safari above all) keep only a handful of live WebGL
 * contexts and silently drop the oldest, which leaves a blank box; a stage past the cap waits for a free slot (Live3D
 * tries again) instead of turning into a picture.
 */
export const MAX_STAGES = 6;
let stages = 0;
/** Tests only: how many stages hold a WebGL context now. */
export const liveStages = () => stages;

/**
 * "3d": the character can be drawn (WebGL works, the model is there and parses). "still": it never can on this page
 * (no WebGL, or no model file). "retry": it could not be got ready just now (a download that failed on a slow network,
 * a parse that failed under memory pressure); ask again a little later. Only "3d" and "still" are remembered.
 */
export type CharacterState = "3d" | "still" | "retry";

const known = new Map<string, Promise<CharacterState>>();

/** Whether the character can be drawn in real 3D now; the first call also gets the model ready (three.js, GLB parsed). */
export function characterState(who: CharacterId): Promise<CharacterState> {
  let p = known.get(who);
  if (!p) {
    p = (async (): Promise<CharacterState> => {
      if (!hasWebGL()) return "still";
      let glb: ArrayBuffer | null;
      try { glb = await loadGlb(who); } catch { return "retry"; }
      if (!glb) return "still";
      try {
        const { parseCharacter } = await import("./characterScene");
        await parseCharacter(who, glb);
        return "3d";
      } catch {
        return "retry";
      }
    })();
    const mine = p;
    void p.then((s) => { if (s === "retry" && known.get(who) === mine) known.delete(who); });
    known.set(who, p);
  }
  return p;
}

/** Same as characterState(who) === "3d" (older callers). */
export const characterReady = (who: CharacterId): Promise<boolean> => characterState(who).then((s) => s === "3d");

/** Why a mounted stage could not draw: "webgl" no WebGL at all; "missing" no model file; "busy" too many stages on screen; "lost" the browser
 *  took the context away; "error" the model or the scene failed. "webgl" and "missing" are final; the rest are worth a retry. */
export type StageFail = "webgl" | "missing" | "busy" | "lost" | "error";

/** Gets a character ready ahead of its moment (e.g. when a lesson starts), so the stage appears without a hitch. */
export function preloadCharacter(who: CharacterId): void {
  void characterReady(who);
}

/** Tests only: forget what characterReady() found. */
export function resetCharacterReady(): void {
  known.clear();
}

export interface CharacterStageProps {
  who: CharacterId;
  /** The mood to play; a random variation of it each time `play` changes. */
  mood?: Mood;
  /** Same as mood (older name). */
  clip?: Mood;
  /** Change it (e.g. a counter) to pick and play a fresh variation of the same mood. */
  play?: number | string;
  /** Loop the clip (default) or play it once and hold the last frame. */
  loop?: boolean;
  /** Clip playback speed (1 = as made). */
  speed?: number;
  className?: string;
  /** Called when the 3D model cannot be drawn after all, with the reason (see StageFail). */
  onFail?: (why: StageFail) => void;
  /** "body" (default): the whole character standing; "bust": head and shoulders; "auto": by the box's shape. */
  frame?: "body" | "bust" | "auto";
  /** Confetti on the clip's celebration beats (default true; never with reduced motion). */
  confetti?: boolean;
}

export function CharacterStage({ who, mood, clip, play, loop = true, speed = 1, className = "", onFail, frame = "body", confetti = true }: CharacterStageProps) {
  const want = mood ?? clip ?? "idle";
  const host = useRef<HTMLSpanElement>(null);
  const handle = useRef<CharacterHandle | null>(null);
  const [live, setLive] = useState(false);
  const wantRef = useRef({ want, loop, speed });
  wantRef.current = { want, loop, speed };
  const failRef = useRef(onFail);
  failRef.current = onFail;

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    if (!hasWebGL()) { failRef.current?.("webgl"); return; }
    if (stages >= MAX_STAGES) { failRef.current?.("busy"); return; }
    stages++;
    let gone = false, stopWatch: (() => void) | null = null;
    (async () => {
      const glb = await loadGlb(who);
      if (gone) return;
      if (!glb) { failRef.current?.("missing"); return; }
      const { createCharacter } = await import("./characterScene");
      if (gone) return;
      const h = await createCharacter(el, who, glb, { dpr: capDpr(window.devicePixelRatio, isLowEnd()), calm: reducedMotion(), 
        // iPhone Safari drops a WebGL context under memory pressure: keep one GPU face texture there (not ten)
        lowEnd: isLowEnd() || isIOS(), frame, confetti,
        onLost: () => { if (!gone) failRef.current?.("lost"); } });
      if (gone) { h.dispose(); return; }
      handle.current = h;
      const w = wantRef.current;
      const pick = nextClip(who, h.clips, w.want);
      if (pick) h.play(pick.clip, { loop: w.loop, speed: w.speed });
      stopWatch = watchVisible(el, (on) => h.setRunning(on));
      setLive(true);
    })().catch(() => { if (!gone) failRef.current?.("error"); });
    return () => { gone = true; stages--; stopWatch?.(); handle.current?.dispose(); handle.current = null; setLive(false); };
  }, [who]);

  // A new mood (or a new `play`) picks a fresh variation; the first one is picked when the model loads.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const h = handle.current;
    if (!h) return;
    const pick = nextClip(who, h.clips, want);
    if (pick) h.play(pick.clip, { loop, speed });
  }, [who, want, play, loop, speed]);

  // Only the 3D canvas is ever drawn here; there is no 2D stand-in.
  return <span ref={host} className={`char-stage ${live ? "is-live" : ""} ${className}`} data-who={who} data-mood={want} aria-hidden="true" />;
}
