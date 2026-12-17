// Pull down from the top of the page to refresh (like a social feed). Touch only; a mouse keeps the Refresh button.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Art } from "./ui";
import { haptic } from "../lib/haptics";

const TRIGGER = 70, MAX = 110;

export function PullToRefresh({ onRefresh, label, children }: { onRefresh(): Promise<unknown>; label: string; children: ReactNode }) {
  const [pull, setPull] = useState(0);
  const [busy, setBusy] = useState(false);
  const st = useRef({ y0: 0, active: false, armed: false, busy: false, pull: 0 });
  const refresh = useRef(onRefresh);
  refresh.current = onRefresh;

  useEffect(() => {
    const root = document.documentElement;
    const prev = root.style.overscrollBehaviorY;
    root.style.overscrollBehaviorY = "contain"; // the browser's own pull-to-reload would reload the whole app
    const s = st.current;
    const down = (e: TouchEvent) => {
      if (s.busy || window.scrollY > 0 || e.touches.length !== 1) return;
      s.y0 = e.touches[0].clientY; s.active = true; s.armed = false;
    };
    const move = (e: TouchEvent) => {
      if (!s.active) return;
      const dy = e.touches[0].clientY - s.y0;
      if (dy <= 0 || window.scrollY > 0) { if (s.pull) { s.pull = 0; setPull(0); } return; }
      const p = Math.min(MAX, dy * 0.5);
      if (p >= TRIGGER && !s.armed) { s.armed = true; haptic.tap(); }
      if (p < TRIGGER) s.armed = false;
      s.pull = p; setPull(p);
      if (e.cancelable) e.preventDefault();
    };
    const up = () => {
      if (!s.active) return;
      s.active = false;
      if (s.pull >= TRIGGER) {
        s.busy = true; setBusy(true); s.pull = TRIGGER * 0.8; setPull(s.pull);
        const min = new Promise((r) => setTimeout(r, 700));
        void Promise.allSettled([refresh.current(), min]).then(() => { s.busy = false; s.pull = 0; setBusy(false); setPull(0); });
      } else { s.pull = 0; setPull(0); }
    };
    window.addEventListener("touchstart", down, { passive: true });
    window.addEventListener("touchmove", move, { passive: false });
    window.addEventListener("touchend", up);
    window.addEventListener("touchcancel", up);
    return () => {
      root.style.overscrollBehaviorY = prev;
      window.removeEventListener("touchstart", down);
      window.removeEventListener("touchmove", move);
      window.removeEventListener("touchend", up);
      window.removeEventListener("touchcancel", up);
    };
  }, []);

  const ready = pull >= TRIGGER;
  return (
    <div className={`ptr ${pull ? "pulling" : ""} ${busy ? "busy" : ""}`}>
      <div className="ptr-ind" aria-hidden={!busy} role={busy ? "status" : undefined} aria-label={busy ? label : undefined}
        style={{ height: pull, opacity: Math.min(1, pull / TRIGGER) }}>
        <span className={`ptr-spin ${ready ? "ready" : ""}`} style={{ transform: busy ? undefined : `rotate(${pull * 3}deg)` }}><Art name="repeat" /></span>
      </div>
      {children}
    </div>
  );
}
