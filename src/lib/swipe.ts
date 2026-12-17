// Horizontal swipes on flashcards. Which way means "I knew it" follows the reading direction: in Dari and Pashto
// (right to left) the next card lies to the left, so a swipe to the left says "knew it" and a swipe to the right
// "again"; in a left-to-right page it is the mirror. Swipes that start at the screen edge belong to the system back
// gesture, and mostly vertical moves belong to scrolling; both are ignored.

export type SwipeAnswer = "knew" | "again" | null;

export const SWIPE_MIN = 60;
export const EDGE = 24;

/** What a finished horizontal move means, or null when it is not a swipe. */
export function classifySwipe(dx: number, dy: number, dir: "rtl" | "ltr"): SwipeAnswer {
  if (Math.abs(dx) < SWIPE_MIN || Math.abs(dx) < Math.abs(dy) * 1.5) return null;
  const towardStart = dir === "rtl" ? dx > 0 : dx < 0; // toward the side the line starts on
  return towardStart ? "again" : "knew";
}

/** A touch that starts this close to the left or right screen edge is the system's back gesture. */
export const fromEdge = (x: number, width: number) => x < EDGE || x > width - EDGE;

/** Follows one finger on an element: drags it sideways (transform only) and reports a finished swipe. */
export function attachSwipe(el: HTMLElement, onSwipe: (a: Exclude<SwipeAnswer, null>) => void, dir: () => "rtl" | "ltr") {
  let x0 = 0, y0 = 0, active = false, horizontal: boolean | null = null, dx = 0;
  const reset = () => { el.style.transform = ""; el.style.transition = ""; el.classList.remove("swiping"); };
  const down = (e: TouchEvent) => {
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    if (fromEdge(t.clientX, window.innerWidth)) return;
    x0 = t.clientX; y0 = t.clientY; active = true; horizontal = null; dx = 0;
  };
  const move = (e: TouchEvent) => {
    if (!active) return;
    const t = e.touches[0];
    dx = t.clientX - x0; const dy = t.clientY - y0;
    if (horizontal === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) horizontal = Math.abs(dx) > Math.abs(dy) * 1.5;
    if (!horizontal) { if (horizontal === false) active = false; return; }
    if (e.cancelable) e.preventDefault();
    el.classList.add("swiping");
    el.style.transition = "none";
    el.style.transform = `translateX(${dx * 0.6}px) rotate(${dx * 0.02}deg)`;
  };
  const up = (e: TouchEvent) => {
    if (!active) return;
    active = false;
    const t = e.changedTouches[0];
    const a = horizontal ? classifySwipe(t.clientX - x0, t.clientY - y0, dir()) : null;
    reset();
    if (a) onSwipe(a);
  };
  el.addEventListener("touchstart", down, { passive: true });
  el.addEventListener("touchmove", move, { passive: false });
  el.addEventListener("touchend", up);
  el.addEventListener("touchcancel", () => { active = false; reset(); });
  return () => { el.removeEventListener("touchstart", down); el.removeEventListener("touchmove", move); el.removeEventListener("touchend", up); reset(); };
}
