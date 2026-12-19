// A character that feels alive: breathing, blinking, talking while it speaks, a happy jump on a right answer,
// a sad droop on a wrong one and a dance at the end of a lesson. Pure CSS transforms on the existing artwork,
// plus eyelid layers drawn over the eyes so the blink is a real blink, not a sliding photo.
// With prefers-reduced-motion every animation stops (styles.css) and the character simply stands still.
import { useState } from "react";
import { rigFor, motionFor } from "../mascot/Art3D";
import type { LiveState } from "../mascot";

export { rigFor } from "../mascot/Art3D";

export function Character({ src, className = "", state }: { src: string; className?: string; state?: LiveState }) {
  // Each character blinks on its own rhythm, so two on screen never blink together.
  const [timing] = useState(() => ({ "--blink-delay": `${(Math.random() * 3).toFixed(2)}s`, "--blink-every": `${(3.6 + Math.random() * 2).toFixed(2)}s`, "--breathe-delay": `${(-Math.random() * 3).toFixed(2)}s` }));
  const eyes = rigFor(src);
  return (
    <span className={`char ${state ? motionFor(state) : ""} ${className}`} style={timing as React.CSSProperties} aria-hidden="true">
      <span className="char-body">
        <img src={src} alt="" draggable={false} />
        {eyes?.map((e, i) => (
          <i key={i} className="char-lid" style={{ left: `${e.x - e.w / 2}%`, top: `${e.y - e.h / 2}%`, width: `${e.w}%`, height: `${e.h}%`, "--lid": e.lid } as React.CSSProperties} />
        ))}
      </span>
    </span>
  );
}
