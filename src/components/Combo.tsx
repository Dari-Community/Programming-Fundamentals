// The combo meter in the session header (only from 5 in a row) and the full-screen combo celebration (every 5).
import { useEffect, useRef, useState } from "react";
import { Icon, useT, mascotImg } from "./ui";
import { celebrationLevel, noticesBreak, showsMeter } from "../lib/combo";
import { burst, confetti, reducedMotion, shake } from "../lib/fx";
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

/** Full-screen, tap-through celebration at 5, 10, 15, 20, ... in a row. It never blocks answering and is gone in about 2 s. */
export function ComboBlast({ blast }: { blast: Blast | null }) {
  const t = useT();
  const [show, setShow] = useState<Blast | null>(null);
  const boltRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!blast) return;
    setShow(blast);
    const lvl = celebrationLevel(blast.count);
    const calm = reducedMotion();
    const timers: ReturnType<typeof setTimeout>[] = [];
    if (!calm) {
      const colors = LEVEL_COLORS[lvl];
      const centre = { x: innerWidth / 2, y: innerHeight * 0.4 };
      timers.push(setTimeout(() => burst(centre, 1 + lvl * 0.8, colors), 120));
      if (lvl >= 2) timers.push(setTimeout(() => burst({ x: innerWidth * 0.2, y: innerHeight * 0.3 }, lvl, colors), 320), setTimeout(() => burst({ x: innerWidth * 0.8, y: innerHeight * 0.3 }, lvl, colors), 420));
      if (lvl >= 3) timers.push(setTimeout(() => confetti(40 + lvl * 25, colors), 200));
      shake(document.querySelector(".session"));
      if (lvl >= 3) timers.push(setTimeout(() => shake(document.querySelector(".session")), 450));
    }
    if (blast.energy) {
      // The "+1 energy" bolt flies to the energy counter in the header, which pops when it lands.
      const target = document.querySelector(".session-top .energy");
      const h = boltRef.current;
      if (target && h) {
        const r = target.getBoundingClientRect();
        h.style.setProperty("--tx", `${r.left + r.width / 2 - innerWidth / 2}px`);
        h.style.setProperty("--ty", `${r.top + r.height / 2 - innerHeight * 0.66}px`);
      }
    }
    timers.push(setTimeout(() => setShow(null), calm ? 1300 : BLAST_MS[lvl]));
    return () => timers.forEach(clearTimeout);
  }, [blast]);
  if (!show) return null;
  const lvl = celebrationLevel(show.count);
  return (
    <>
      <div className="sr-only" role="status" aria-live="polite">
        {t.combo} {fd(show.count)} {t.comboTiers[WORD_TIER[lvl]]} {show.energy ? t.energyCombo(show.count) : ""}
      </div>
      <div key={show.key} className={`cb lvl-${lvl}`} style={{ "--cb-ms": `${BLAST_MS[lvl]}ms` } as React.CSSProperties} aria-hidden="true">
        <div className="cb-bg" />
        <div className="cb-flash" />
        <div className="cb-rays" />
        <div className="cb-ring" />
        {lvl >= 3 && <div className="cb-ring two" />}
        {lvl >= 2 && (
          <div className="cb-flames">
            {Array.from({ length: 5 + lvl * 2 }, (_, i) => <span key={i} style={{ "--i": i, "--n": 5 + lvl * 2 } as React.CSSProperties} />)}
          </div>
        )}
        <div className="cb-center">
          <div className="cb-num" dir="ltr">{fd(show.count)}<span className="cb-x">x</span></div>
          <div className="cb-word">{t.comboTiers[WORD_TIER[lvl]]}</div>
          {show.bonus ? <div className="cb-bonus">{t.comboBonus(fd(show.bonus))}</div> : null}
        </div>
        <img className="cb-mascot" src={mascotImg("celebrate")} alt="" />
        {show.energy && <div ref={boltRef} className="cb-energy"><span dir="ltr">+{fd(1)}</span><Icon name="bolt" /></div>}
      </div>
    </>
  );
}
