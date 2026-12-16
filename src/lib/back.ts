// The Android back button. Open layers (sheets, dialogs, the lesson's quit question) register a handler while they
// are open; the newest one handles a back press first. With nothing open, the app navigates back, and only the home
// screen leaves the app. On the website nothing listens to this.
import { useEffect, useRef } from "react";

type Handler = () => void;
const stack: { id: number; run: () => void }[] = [];
let nextId = 1;

/** Register a back handler; returns the function that removes it. */
export function pushBack(run: Handler): () => void {
  const id = nextId++;
  stack.push({ id, run });
  return () => { const i = stack.findIndex((h) => h.id === id); if (i >= 0) stack.splice(i, 1); };
}

/** Handle one back press: the newest layer closes. False when nothing was open. */
export function handleBack(): boolean {
  const top = stack[stack.length - 1];
  if (!top) return false;
  top.run();
  return true;
}

export const backDepth = () => stack.length;

/** While `active`, the back button calls `onBack` (newest registration wins). */
export function useBack(active: boolean, onBack: Handler) {
  const ref = useRef(onBack);
  ref.current = onBack;
  useEffect(() => (active ? pushBack(() => ref.current()) : undefined), [active]);
}
