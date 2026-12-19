// The combo meter in the session header (only from 5 in a row) and the inline combo celebration (every 5).
import { useEffect, useRef, useState } from "react";
import { Icon, useT } from "./ui";
import { MascotReaction } from "./MascotReaction";
import { celebrationLevel, noticesBreak, showsMeter } from "../lib/combo";
import { burst, reducedMotion } from "../lib/fx";
import { fd } from "../lib/text";

const LEVEL_COLORS: Record<number, string[]> = {
  1: ["#ffd34d", "#ffb020", "#ffffff", "#4f93db"],
  2: ["#ff9f43", "#ffd34d", "#ff6b4a", "#ffffff"],
  3: ["#b07cff", "#ef7d7f", "#ffd34d", "#4f93db", "#ffffff"],
  4: ["#ffd34d", "#ff6b6b", "#b07cff", "#2fc6b8", "#4f93db", "#ffffff"],
};
/** Combo words for the levels: 5 → comboTiers[3], 10 → [5], 15 → [6], 20+ → [7]. */
const WORD_TIER = [0, 3, 5, 6, 7] as const;
/** When the flying bolt lands on the energy counter (ms); the counter updates then. */
export const ENERGY_LANDS_MS = 1150;
/** How long the celebration stays on screen (ms). Calm (reduced motion) is shorter. */
export const BLAST_MS = [0, 1600, 1750, 1900, 2050] as const;

export interface Blast { key: number; count: number; energy: boolean; bonus: number | null }

/** A small, still counter that appears only once the combo reaches 5. */
export function ComboMeter({ count, broke }: { count: number; broke: number }) {
  const t = useT();
  const [cracked, setCracked] = useState(false);
  useEffect(() => {
    if (!noticesBreak(broke)) return;
    setCracked(true);
    const id = setTimeout(() => setCracked(false), 700);
    return () => clearTimeout(id);
  }, [broke]);
  if (!showsMeter(count) && !cracked) return <div className="combo idle" aria-hidden="true" />;
  const lvl = celebrationLevel(cracked ? broke : count);
  return (
    <div className={`combo lvl-${lvl} ${cracked ? "cracked" : ""}`} title={t.combo}>
      <span key={cracked ? "x" : lvl} className="combo-num"><Icon name="bolt" />{fd(cracked ? broke : count)}</span>
      <span className="sr-only">{t.combo} {fd(count)}</span>
    </div>
  );
}

/** How long the inline celebration stays (ms): short and snappy, it never covers the question. */
const SLOT_MS = 1500;

/**
 * The combo moment at 5, 10, 15, 20, ... in a row: a small inline slot above the answer footer with the mascot's
 * reaction, the count and the combo word. It never blocks answering and is gone in about 1.5 s.
 */
export function ComboBlast({ blast }: { blast: Blast | null }) {
  const t = useT();
  const [show, setShow] = useState<Blast | null>(null);
  const boltRef = useRef<HTMLDivElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!blast) return;
    setShow(blast);
    const lvl = celebrationLevel(blast.count);
    const calm = reducedMotion();
    const timers: ReturnType<typeof setTimeout>[] = [];
    if (!calm) timers.push(setTimeout(() => burst(slotRef.current?.querySelector(".cs-num") ?? null, 0.6 + lvl * 0.3, LEVEL_COLORS[lvl]), 140));
    if (blast.energy) {
      // The "+1 energy" bolt flies from the slot to the energy counter in the header, which pops when it lands.
      requestAnimationFrame(() => {
        const target = document.querySelector(".session-top .energy");
        const h = boltRef.current;
        if (target && h) {
          const r = target.getBoundingClientRect(), from = h.getBoundingClientRect();
          h.style.setProperty("--tx", `${r.left + r.width / 2 - (from.left + from.width / 2)}px`);
          h.style.setProperty("--ty", `${r.top + r.height / 2 - (from.top + from.height / 2)}px`);
        }
      });
    }
    timers.push(setTimeout(() => setShow(null), calm ? Math.min(SLOT_MS, BLAST_MS[lvl]) : Math.max(SLOT_MS, ENERGY_LANDS_MS + 200)));
    return () => timers.forEach(clearTimeout);
  }, [blast]);

  if (!show) return null;
  const lvl = celebrationLevel(show.count);
  return (
    <>
      <div className="sr-only" role="status" aria-live="polite">
        {t.combo} {fd(show.count)} {t.comboTiers[WORD_TIER[lvl]]} {show.energy ? t.energyCombo(show.count) : ""}
      </div>
      <div key={show.key} ref={slotRef} className={`combo-slot lvl-${lvl}`} aria-hidden="true">
        <MascotReaction kind="combo" className="cs-mascot" />
        <div className="cs-text">
          <span className="cs-num" dir="ltr">{fd(show.count)}<span className="cs-x">x</span></span>
          <strong className="cs-word">{t.comboTiers[WORD_TIER[lvl]]}</strong>
          {show.bonus ? <small className="cs-bonus">{t.comboBonus(fd(show.bonus))}</small> : null}
        </div>
        {show.energy && <div ref={boltRef} className="cs-energy"><span dir="ltr">+{fd(1)}</span><Icon name="bolt" /></div>}
      </div>
    </>
  );
}
