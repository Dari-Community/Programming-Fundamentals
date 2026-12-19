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
import { hasWebGL, isLowEnd, loadGlb, watchVisible } from "./support";
import type { CharacterHandle } from "./characterScene";
import "./three.css";

export type CharacterId = "barfi" | KidId;

const ready = new Map<string, Promise<boolean>>();

/**
 * At most this many character canvases at once. Phones (iPhone Safari above all) keep only a handful of live WebGL
 * contexts and silently drop the oldest, which leaves a blank box; past the cap a moment shows its still picture.
 */
export const MAX_STAGES = 6;
let stages = 0;
/** Tests only: how many stages hold a WebGL context now. */
export const liveStages = () => stages;

/**
 * Whether the character can be drawn in real 3D: WebGL works, public/3d/<who>.glb exists and the model parses.
 * Checked once per page load; the first call also gets the model ready (three.js loaded, GLB parsed).
 */
export function characterReady(who: CharacterId): Promise<boolean> {
  let p = ready.get(who);
  if (!p) {
    p = (async () => {
      if (!hasWebGL()) return false;
      const glb = await loadGlb(who);
      if (!glb) return false;
      const { parseCharacter } = await import("./characterScene");
      await parseCharacter(who, glb);
      return true;
    })().catch(() => false);
    ready.set(who, p);
  }
  return p;
}

/** Gets a character ready ahead of its moment (e.g. when a lesson starts), so the stage appears without a hitch. */
export function preloadCharacter(who: CharacterId): void {
  void characterReady(who);
}

/** Tests only: forget what characterReady() found. */
export function resetCharacterReady(): void {
  ready.clear();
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
  /** Called when the 3D model cannot be drawn after all (no WebGL, no GLB, or loading failed). */
  onFail?: () => void;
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
    if (!hasWebGL() || stages >= MAX_STAGES) { failRef.current?.(); return; }
    stages++;
    let gone = false, stopWatch: (() => void) | null = null;
    (async () => {
      const glb = await loadGlb(who);
      if (gone) return;
      if (!glb) { failRef.current?.(); return; }
      const { createCharacter } = await import("./characterScene");
      if (gone) return;
      const h = await createCharacter(el, who, glb, { dpr: capDpr(window.devicePixelRatio, isLowEnd()), calm: reducedMotion(), lowEnd: isLowEnd(), frame, confetti,
        onLost: () => { if (!gone) failRef.current?.(); } });
      if (gone) { h.dispose(); return; }
      handle.current = h;
      const w = wantRef.current;
      const pick = nextClip(who, h.clips, w.want);
      if (pick) h.play(pick.clip, { loop: w.loop, speed: w.speed });
      stopWatch = watchVisible(el, (on) => h.setRunning(on));
      setLive(true);
    })().catch(() => { if (!gone) failRef.current?.(); });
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
