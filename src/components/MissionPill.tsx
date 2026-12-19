// Today's missions on the home screen as a small progress pill (a ring and "2/3"), opening a bottom sheet with
// the full list. Reads the same quests and counters as QuestList; nothing about the missions themselves changes here.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useStore, dailyOf, dailyCounters } from "../store";
import { questViews } from "../lib/quests";
import { useT, Icon } from "./ui";
import { QuestList } from "./QuestList";
import { useP } from "../i18n/polish";
import { useBack } from "../lib/back";
import { fd } from "../lib/text";

export function MissionPill({ onAll, className = "" }: { onAll(): void; className?: string }) {
  const t = useT(), p = useP(), s = useStore();
  const [open, setOpen] = useState(false);
  const pill = useRef<HTMLButtonElement>(null);
  const d = dailyOf(s);
  const views = questViews(d.quests, dailyCounters(s), d.claimed);
  const total = views.length || 3, done = views.filter((v) => v.done).length;
  const ready = views.some((v) => v.done && !v.claimed);
  const r = 9, c = 2 * Math.PI * r;
  const close = () => { setOpen(false); requestAnimationFrame(() => pill.current?.focus({ preventScroll: true })); };
  return (
    <>
      <button ref={pill} type="button" className={`mission-pill ${ready ? "ready" : ""} ${done === total ? "all-done" : ""} ${className}`} aria-haspopup="dialog" aria-expanded={open}
        aria-label={p.missionsOpen(fd(done), fd(total))} onClick={() => setOpen(true)}>
        <svg className="mp-ring" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r={r} className="mp-track" />
          <circle cx="12" cy="12" r={r} className="mp-fill" strokeDasharray={c} strokeDashoffset={c * (1 - done / total)} />
        </svg>
        <span aria-hidden="true">{p.missionsPill(fd(done), fd(total))}</span>
        {ready && <i className="mp-dot" aria-hidden="true" />}
      </button>
      {open && createPortal(<MissionSheet onClose={close} onAll={() => { setOpen(false); onAll(); }} title={t.dailyQuests} allLabel={t.allQuests} closeLabel={t.close} />, document.body)}
    </>
  );
}

function MissionSheet({ onClose, onAll, title, allLabel, closeLabel }: { onClose(): void; onAll(): void; title: string; allLabel: string; closeLabel: string }) {
  const closeBtn = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLElement>(null);
  useBack(true, onClose);
  useEffect(() => {
    closeBtn.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); onClose(); return; }
      // Keep Tab inside the sheet while it is open.
      if (e.key !== "Tab" || !sheet.current) return;
      const f = [...sheet.current.querySelectorAll<HTMLElement>("button:not(:disabled), a[href]")];
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", key);
    document.body.classList.add("sheet-open");
    return () => { document.removeEventListener("keydown", key); document.body.classList.remove("sheet-open"); };
  }, [onClose]);
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <section ref={sheet} className="sheet mission-sheet" role="dialog" aria-modal="true" aria-labelledby="mission-sheet-title" onClick={(e) => e.stopPropagation()}>
        <span className="sheet-grip" aria-hidden="true" />
        <header className="ms-head">
          <h2 id="mission-sheet-title"><Icon name="target" /> {title}</h2>
          <button ref={closeBtn} type="button" className="cs-close" onClick={onClose} aria-label={closeLabel}><Icon name="close" /></button>
        </header>
        <QuestList compact />
        <button type="button" className="btn wide ms-all" onClick={onAll}>{allLabel}</button>
      </section>
    </div>
  );
}
