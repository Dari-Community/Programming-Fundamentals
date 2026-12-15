// A character that feels alive: breathing, blinking, talking while it speaks, a happy jump on a right answer,
// a sad droop on a wrong one and a dance at the end of a lesson. Pure CSS transforms on the existing artwork,
// plus eyelid layers drawn over the eyes so the blink is a real blink, not a sliding photo.
// With prefers-reduced-motion every animation stops (styles.css) and the character simply stands still.
import { useState } from "react";

interface Eye { x: number; y: number; w: number; h: number; lid: string }
/** Eye centres, sizes (in % of the image) and the skin or fur colour of the eyelid, per artwork. */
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

export function Character({ src, className = "" }: { src: string; className?: string }) {
  // Each character blinks on its own rhythm, so two on screen never blink together.
  const [timing] = useState(() => ({ "--blink-delay": `${(Math.random() * 3).toFixed(2)}s`, "--blink-every": `${(3.6 + Math.random() * 2).toFixed(2)}s`, "--breathe-delay": `${(-Math.random() * 3).toFixed(2)}s` }));
  const eyes = rigFor(src);
  return (
    <span className={`char ${className}`} style={timing as React.CSSProperties} aria-hidden="true">
      <span className="char-body">
        <img src={src} alt="" draggable={false} />
        {eyes?.map((e, i) => (
          <i key={i} className="char-lid" style={{ left: `${e.x - e.w / 2}%`, top: `${e.y - e.h / 2}%`, width: `${e.w}%`, height: `${e.h}%`, "--lid": e.lid } as React.CSSProperties} />
        ))}
      </span>
    </span>
  );
}
