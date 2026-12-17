// Pull down from the top of the page to refresh (like a social feed). Touch only; a mouse keeps the Refresh button.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Art } from "./ui";
import { haptic } from "../lib/haptics";

const TRIGGER = 70, MAX = 110;

export function PullToRefresh({ onRefresh, label, children }: { onRefresh(): Promise<unknown>; label: string; children: ReactNode }) {
  // While the finger moves, the pull is written straight to CSS variables (transform and opacity only), so a pull
  // never re-renders the screen; React state changes only when the pull starts, ends or refreshes.
  const [pulling, setPulling] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const st = useRef({ y0: 0, active: false, armed: false, busy: false, pull: 0 });
  const refresh = useRef(onRefresh);
  refresh.current = onRefresh;

  useEffect(() => {
    const root = document.documentElement;
    const prev = root.style.overscrollBehaviorY;
    root.style.overscrollBehaviorY = "contain"; // the browser's own pull-to-reload would reload the whole app
    const s = st.current;
    const paint = (p: number) => {
      s.pull = p;
      const el = box.current;
      if (!el) return;
      el.style.setProperty("--pull", `${p}px`);
      el.style.setProperty("--pull-o", String(Math.min(1, p / TRIGGER)));
      el.style.setProperty("--pull-turn", `${p * 3}deg`);
    };
    const down = (e: TouchEvent) => {
      if (s.busy || window.scrollY > 0 || e.touches.length !== 1) return;
      s.y0 = e.touches[0].clientY; s.active = true; s.armed = false;
    };
    const move = (e: TouchEvent) => {
      if (!s.active) return;
      const dy = e.touches[0].clientY - s.y0;
      if (dy <= 0 || window.scrollY > 0) { if (s.pull) { paint(0); setPulling(false); } return; }
      const p = Math.min(MAX, dy * 0.5);
      if (p >= TRIGGER && !s.armed) { s.armed = true; haptic.tap(); setReady(true); }
      if (p < TRIGGER && s.armed) { s.armed = false; setReady(false); }
      if (!s.pull) setPulling(true);
      paint(p);
      if (e.cancelable) e.preventDefault();
    };
    const up = () => {
      if (!s.active) return;
      s.active = false;
      setReady(false);
      if (s.pull >= TRIGGER) {
        s.busy = true; setBusy(true); paint(TRIGGER * 0.8);
        const min = new Promise((r) => setTimeout(r, 700));
        void Promise.allSettled([refresh.current(), min]).then(() => { s.busy = false; paint(0); setBusy(false); setPulling(false); });
      } else { paint(0); setPulling(false); }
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

  return (
    <div ref={box} className={`ptr ${pulling ? "pulling" : ""} ${busy ? "busy" : ""}`}>
      <div className="ptr-ind" aria-hidden={!busy} role={busy ? "status" : undefined} aria-label={busy ? label : undefined}>
        <span className={`ptr-spin ${ready ? "ready" : ""}`}><Art name="repeat" /></span>
      </div>
      <div className="ptr-body">{children}</div>
    </div>
  );
}
