// The live cast: Barfi and his friends as rigged SVG characters sharing one tiny engine (engine.ts).
//
//   <Barfi state="correct" accessories={["pakol"]} />     the snow leopard (states: Live.tsx, outfits: accessories.ts)
//   <Kid who="gulnaz" state="talk" />                      a unit guide: ali | gulnaz | aryan | aida
//   <Mascot src={guide.image} state="wave" />              whichever character an image path from characters.json names
//   <MascotReaction kind="combo" />                        a short in-lesson celebration (<= 1.2 s), then back to idle
import { useEffect, useRef, useState } from "react";
import "./live.css";
import { Barfi as SvgBarfi, type BarfiProps } from "./Barfi";
import { Kid as SvgKid, kidForImage, type KidId } from "./Kid";
import { ArtBarfi as Barfi, ArtKid as Kid } from "./Art3D";
import type { LiveProps, LiveState } from "./Live";

// The app shows the 3D artwork, alive (Art3D.tsx). The drawn SVG cast stays available as SvgBarfi / SvgKid.
export { Barfi, Kid, SvgBarfi, SvgKid, kidForImage };
export type { BarfiProps, KidId, LiveProps, LiveState };
export { ACCESSORIES, SLOTS, outfit, accessoryById, type Accessory, type Slot } from "./accessories";

/** The resting state that matches one of the old still poses (barfi-think.webp -> think, and so on). */
export const stateForImage = (src: string): LiveState => (/barfi-think/.test(src) ? "think" : /barfi-celebrate/.test(src) ? "correct" : "idle");

/** The live character for an image path from content/characters.json: a guide, or Barfi for anything else. */
export function Mascot({ src, state, ...rest }: LiveProps & { src: string; accessories?: readonly string[]; still?: boolean; frame?: "body" | "bust" | "auto" }) {
  const who = kidForImage(src);
  const s = state ?? stateForImage(src);
  return who ? <Kid who={who} state={s} {...rest} /> : <Barfi state={s} {...rest} />;
}

/** How long each in-lesson reaction plays before Barfi settles back to idle (all at most 1.2 s). */
export const REACTION_MS = { correct: 800, combo: 1200, streak: 1100 } as const;

/**
 * A short, snappy celebration inside a lesson: correct (a quick smile), combo (smile and a wave, for 3 in a row) or
 * streak (an excited hop). Plays once each time it mounts or `kind` changes (pass a changing `key` to replay the same
 * kind), then returns to idle and calls onDone. Same name and props (kind, className, label) as the still-picture
 * adapter in components/MascotReaction.tsx, which can simply become `export { MascotReaction } from "../mascot";`.
 */
export type ReactionKind = keyof typeof REACTION_MS;
export function MascotReaction({ kind, className = "", label, onDone, accessories }: { kind: ReactionKind; className?: string; label?: string; onDone?(): void; accessories?: readonly string[] }) {
  const [state, setState] = useState<LiveState>(kind);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    setState(kind);
    const id = setTimeout(() => { setState("idle"); done.current?.(); }, REACTION_MS[kind]);
    return () => clearTimeout(id);
  }, [kind]);
  return <Barfi state={state === "idle" ? kind : state} className={`mascot-reaction mr-${kind} ${className}`} label={label} accessories={accessories} tappable={false} />;
}
