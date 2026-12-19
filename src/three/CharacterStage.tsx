// <CharacterStage who="barfi" mood="cheer" />: one character, drawn in 3D from public/3d/<who>.glb when that file
// exists, playing a random variation of the mood asked for (clips named <mood>_<n>, see moods.ts). Until the GLB
// exists, without WebGL, or if loading fails, it shows the SVG character in the matching state.
// three.js and the GLB load only when a stage mounts (their own chunk), never in the main bundle.
import { useEffect, useRef, useState } from "react";
import { Barfi, Kid, type KidId } from "../mascot";
import { reducedMotion } from "../lib/fx";
import { capDpr } from "./levels";
import { fallbackState, nextClip, type Mood } from "./moods";
import { hasWebGL, isLowEnd, loadGlb, watchVisible } from "./support";
import type { CharacterHandle } from "./characterScene";
import "./three.css";

export type CharacterId = "barfi" | KidId;

/**
 * Gets a character ready ahead of its moment (e.g. when a lesson starts): fetches its GLB and, when there is one,
 * loads three.js and parses the model, so the stage appears without a hitch. Does nothing without WebGL or a GLB.
 */
export function preloadCharacter(who: CharacterId): void {
  if (!hasWebGL()) return;
  void loadGlb(who).then(async (glb) => {
    if (!glb) return;
    const { parseCharacter } = await import("./characterScene");
    await parseCharacter(who, glb);
  }).catch(() => {});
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
  /** Barfi's outfit for the SVG fallback. */
  accessories?: readonly string[];
  className?: string;
}

export function CharacterStage({ who, mood, clip, play, loop = true, speed = 1, accessories, className = "" }: CharacterStageProps) {
  const want = mood ?? clip ?? "idle";
  const host = useRef<HTMLSpanElement>(null);
  const handle = useRef<CharacterHandle | null>(null);
  const [live, setLive] = useState(false);
  const wantRef = useRef({ want, loop, speed });
  wantRef.current = { want, loop, speed };

  useEffect(() => {
    const el = host.current;
    if (!el || !hasWebGL()) return;
    let gone = false, stopWatch: (() => void) | null = null;
    (async () => {
      const glb = await loadGlb(who);
      if (!glb || gone) return;
      const { createCharacter } = await import("./characterScene");
      if (gone) return;
      const h = await createCharacter(el, who, glb, { dpr: capDpr(window.devicePixelRatio, isLowEnd()), calm: reducedMotion() });
      if (gone) { h.dispose(); return; }
      handle.current = h;
      const w = wantRef.current;
      const pick = nextClip(who, h.clips, w.want);
      if (pick) h.play(pick.clip, { loop: w.loop, speed: w.speed });
      stopWatch = watchVisible(el, (on) => h.setRunning(on));
      setLive(true);
    })().catch(() => { /* keep the SVG character */ });
    return () => { gone = true; stopWatch?.(); handle.current?.dispose(); handle.current = null; setLive(false); };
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

  const state = fallbackState(want);
  return (
    <span ref={host} className={`char-stage ${live ? "is-live" : ""} ${className}`} data-who={who} data-mood={want} aria-hidden="true">
      {!live && (
        <span className="cst-fallback" key={String(play ?? "")}>
          {who === "barfi" ? <Barfi state={state} accessories={accessories} tappable={false} /> : <Kid who={who} state={state} tappable={false} />}
        </span>
      )}
    </span>
  );
}
