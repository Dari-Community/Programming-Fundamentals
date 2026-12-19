// Connects the study clock (lib/studyTime) to the page and the store: counts while a run is open, pauses when the
// app is hidden or idle, and saves the counted time into `studyLog` of the synced progress.
import { useEffect } from "react";
import { useStore } from "../store";
import { addStudy, createStudyClock, localDay, type StudyDay } from "./studyTime";

const FLUSH_MS = 30_000;
let clock: ReturnType<typeof createStudyClock> | null = null;

function save(add: Record<string, Partial<StudyDay>>) {
  if (!Object.keys(add).length) return;
  try { useStore.setState((s) => ({ studyLog: addStudy(s.studyLog, add, localDay(Date.now())) })); } catch { /* never break learning */ }
}
const flush = () => { if (clock) save(Object.fromEntries(Object.entries(clock.take()).map(([d, s]) => [d, { s }]))); };

function start() {
  if (clock || typeof document === "undefined") return clock;
  const c = createStudyClock({ visible: document.visibilityState !== "hidden" });
  clock = c;
  const poke = () => c.activity();
  for (const e of ["pointerdown", "keydown", "wheel", "touchstart", "scroll"]) window.addEventListener(e, poke, { passive: true, capture: true });
  document.addEventListener("visibilitychange", () => { c.setVisible(document.visibilityState !== "hidden"); flush(); });
  window.addEventListener("pagehide", () => { c.setVisible(false); flush(); });
  window.addEventListener("pageshow", () => c.setVisible(document.visibilityState !== "hidden"));
  setInterval(flush, FLUSH_MS);
  return c;
}

/** Count learning time while `studying` is true (a run is open). Mounted once, at the app's root. */
export function useStudyClock(studying: boolean) {
  useEffect(() => {
    const c = start();
    if (!c) return;
    c.setStudying(studying);
    if (!studying) flush();
  }, [studying]);
}
