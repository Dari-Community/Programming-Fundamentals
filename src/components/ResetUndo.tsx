// "Erase progress" asks first in the app's own dialog, then offers Undo for a few seconds.
// The undo bar lives at the app root, because erasing the profile sends the learner back to onboarding.
import { useEffect, useState } from "react";
import { useStore } from "../store";
import { useT, Art } from "./ui";
import { Barfi } from "../mascot";

export const UNDO_MS = 7000;
type Snapshot = Record<string, unknown>;
let pending: { snap: Snapshot; until: number } | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((f) => f());

/** Erase progress now, keeping what was there so Undo can put it back. */
export function resetWithUndo() {
  const all = useStore.getState() as unknown as Snapshot;
  const snap: Snapshot = {};
  for (const [k, v] of Object.entries(all)) if (typeof v !== "function") snap[k] = v;
  useStore.getState().reset();
  pending = { snap, until: Date.now() + UNDO_MS };
  emit();
}
/** Put the erased progress back (newest save time, so the cloud keeps the restored copy). */
export function undoReset() {
  if (!pending) return;
  useStore.setState({ ...pending.snap, updatedAt: Date.now() });
  pending = null; emit();
}

export function ResetConfirm({ onClose }: { onClose(): void }) {
  const t = useT();
  return (
    <div className="modal" onClick={onClose}>
      <div className="modal-card reset-card" role="alertdialog" aria-modal="true" aria-labelledby="reset-title" onClick={(e) => e.stopPropagation()}>
        <Barfi state="wrong" />
        <h3 id="reset-title">{t.resetTitle}</h3>
        <p>{t.resetConfirm}</p>
        <button className="btn primary" autoFocus onClick={onClose}>{t.resetKeep}</button>
        <button className="btn ghost danger" onClick={() => { onClose(); resetWithUndo(); }}>{t.reset}</button>
      </div>
    </div>
  );
}

export function ResetUndoBar() {
  const t = useT();
  const [, force] = useState(0);
  useEffect(() => { const f = () => force((n) => n + 1); listeners.add(f); return () => { listeners.delete(f); }; }, []);
  useEffect(() => {
    if (!pending) return;
    const id = setTimeout(() => { pending = null; emit(); }, Math.max(0, pending.until - Date.now()));
    return () => clearTimeout(id);
  });
  if (!pending) return null;
  return (
    <div className="undo-bar" role="status" style={{ "--undo-ms": `${UNDO_MS}ms` } as React.CSSProperties}>
      <Art name="repeat" className="art-lead" />
      <span>{t.resetDone}</span>
      <button className="undo-btn" onClick={undoReset}>{t.undo}</button>
      <i className="undo-timer" aria-hidden="true" />
    </div>
  );
}
