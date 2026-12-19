// The cast as the app has always drawn them: the 3D-rendered artwork (public/img: barfi-wave / -celebrate / -think,
// char-ali / -gulnaz / -aryan / -aida), brought to life with CSS: breathing, real eyelid blinks, a happy jump on a
// right answer, a droop on a wrong one, a dance at the end of a lesson, talking while the voice reads, and a hop
// when tapped. Same props as the drawn SVG cast (Barfi.tsx, Kid.tsx), so every screen keeps its states.
// With prefers-reduced-motion everything stands still (game.css / live.css).
import { useState, type CSSProperties } from "react";
import type { LiveProps, LiveState } from "./Live";
import type { KidId } from "./Kid";

const base = () => (typeof import.meta !== "undefined" && import.meta.env?.BASE_URL) || "/";
const IMG = { wave: "barfi-wave.webp", celebrate: "barfi-celebrate.webp", think: "barfi-think.webp" } as const;

interface Eye { x: number; y: number; w: number; h: number; lid: string }
/** Eye centres, sizes (in % of the image) and the colour of the eyelid, per artwork (from the original Character). */
const RIGS: Record<string, Eye[]> = {
  "char-aida": [{ x: 29, y: 41, w: 16, h: 8, lid: "#e89e70" }, { x: 59, y: 41, w: 16, h: 8, lid: "#e89d72" }],
  "char-ali": [{ x: 31, y: 32, w: 12, h: 6, lid: "#e79e72" }, { x: 54, y: 32, w: 12, h: 6, lid: "#ea9f74" }],
  "char-aryan": [{ x: 34, y: 42, w: 17, h: 10, lid: "#e79c73" }, { x: 65, y: 42, w: 17, h: 10, lid: "#e79b75" }],
  "char-gulnaz": [{ x: 35, y: 42, w: 16, h: 8, lid: "#f1a67f" }, { x: 65, y: 42, w: 16, h: 8, lid: "#efa67c" }],
  "barfi-think": [{ x: 49, y: 27, w: 15, h: 11, lid: "#d0d6df" }, { x: 77, y: 25, w: 14, h: 12, lid: "#e5f3f1" }],
  "barfi-wave": [{ x: 41, y: 25, w: 13, h: 10, lid: "#d4d7e4" }, { x: 63, y: 23, w: 13, h: 11, lid: "#ebf7f7" }],
};
export const rigFor = (src: string): Eye[] | null => {
  const m = /([a-z]+-[a-z]+)(?:[-.][^/]*)?\.webp/.exec(src);
  return m ? RIGS[m[1]] ?? null : null;
};

/** Which of Barfi's three poses fits a state. */
export const barfiPose = (state: LiveState): keyof typeof IMG =>
  state === "correct" || state === "combo" || state === "streak" || state === "complete" ? "celebrate"
    : state === "think" || state === "curious" || state === "searching" || state === "wrong" || state === "sleepy" ? "think" : "wave";

/** The motion class for a state (game.css / live.css): dance, sad, cheer (one jump), talking, sleepy, bob. */
export const motionFor = (state: LiveState): string =>
  state === "complete" ? "dance" : state === "wrong" ? "sad" : state === "correct" || state === "combo" || state === "streak" ? "cheer"
    : state === "talk" ? "talking" : state === "sleepy" ? "sleepy" : state === "loading" || state === "searching" ? "bob" : "";

/** One piece of artwork, alive. */
export function ArtCharacter({ src, state = "idle", className = "", label, tappable = true, onTap }: LiveProps & { src: string }) {
  const [timing] = useState(() => ({ "--blink-delay": `${(Math.random() * 3).toFixed(2)}s`, "--blink-every": `${(3.6 + Math.random() * 2).toFixed(2)}s`, "--breathe-delay": `${(-Math.random() * 3).toFixed(2)}s` }));
  const [hop, setHop] = useState(0);
  const eyes = rigFor(src);
  return (
    <span className={`char-art ${motionFor(state)} ${hop ? `hop hop-${hop % 2}` : ""} ${className}`} style={timing as CSSProperties} data-state={state}
      role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}
      onPointerDown={tappable ? () => { setHop((h) => h + 1); onTap?.(); } : undefined}>
      <span className="char-body" key={state}>
        <img src={src} alt="" draggable={false} />
        {eyes?.map((e, i) => (
          <i key={i} className="char-lid" style={{ left: `${e.x - e.w / 2}%`, top: `${e.y - e.h / 2}%`, width: `${e.w}%`, height: `${e.h}%`, "--lid": e.lid } as CSSProperties} />
        ))}
      </span>
    </span>
  );
}

/** Barfi in the pose that fits his state. Outfits are worn only by the drawn preview for now (accessories ignored). */
export function ArtBarfi({ accessories: _accessories, className = "", ...rest }: LiveProps & { accessories?: readonly string[] }) {
  const pose = barfiPose(rest.state ?? "idle");
  return <ArtCharacter src={`${base()}img/${IMG[pose]}`} className={`art-barfi ${className}`} {...rest} />;
}

/** A unit guide (ali, gulnaz, aryan, aida). */
export function ArtKid({ who, className = "", ...rest }: LiveProps & { who: KidId }) {
  return <ArtCharacter src={`${base()}img/char-${who}.webp`} className={`art-kid art-kid-${who} ${className}`} {...rest} />;
}
