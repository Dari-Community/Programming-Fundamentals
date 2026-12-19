// The live 3D streak flame. Draws `fallback` (the current SVG flame) until three.js has loaded, and keeps it when
// WebGL is missing or the scene fails. three.js comes in its own chunk, only when a big streak moment shows.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { capDpr, type FlameLook } from "./levels";
import { hasWebGL, isLowEnd, watchVisible } from "./support";
import { reducedMotion } from "../lib/fx";
import type { FlameHandle } from "./flameScene";
import "./three.css";

export function LiveFlame({ look, fallback, className = "" }: { look: FlameLook; fallback: ReactNode; className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const handle = useRef<FlameHandle | null>(null);
  const [live, setLive] = useState(false);
  const lookRef = useRef(look);
  lookRef.current = look;

  useEffect(() => {
    const el = host.current;
    if (!el || !hasWebGL()) return;
    let gone = false, stopWatch: (() => void) | null = null;
    import("./flameScene").then(({ createFlame }) => {
      if (gone) return;
      const low = isLowEnd();
      const h = createFlame(el, { look: lookRef.current, calm: reducedMotion(), lowEnd: low, dpr: capDpr(window.devicePixelRatio, low) });
      handle.current = h;
      stopWatch = watchVisible(el, (on) => h.setRunning(on));
      setLive(true);
    }).catch(() => { /* keep the fallback */ });
    return () => { gone = true; stopWatch?.(); handle.current?.dispose(); handle.current = null; };
  }, []);

  useEffect(() => { handle.current?.setLook(look); }, [look]);

  return (
    <div ref={host} className={`live-flame ${live ? "is-live" : ""} ${className}`} aria-hidden="true">
      {!live && <div className="lf-fallback">{fallback}</div>}
    </div>
  );
}
