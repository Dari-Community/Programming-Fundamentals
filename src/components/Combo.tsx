// The combo meter in the session header (only from 5 in a row) and the combo celebration (every 5): Barfi drops in.
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Icon, useT } from "./ui";
import { CharacterStage, characterReady } from "../three/CharacterStage";
import { DROP_MS, dropEnergy, dropTotalMs, moodForCombo } from "../three/levels";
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

/** Answers and the footer must stay uncovered: whatever the user taps to answer. */
const ANSWERS = ".session-body .choices, .session-body .choice, .session-body button, .session-body input, .session-body textarea, .session-body [contenteditable], .session-foot";

/**
 * Where the drop fits: just under the lesson header, as large as the space above the first answer allows
 * (40% of the screen width, at most 210 px, at least 120 px).
 */
function dropBox(): { top: number; size: number } | null {
  if (typeof document === "undefined") return null;
  const top = Math.round((document.querySelector(".session-top")?.getBoundingClientRect().bottom ?? 56) + 4);
  let answers = innerHeight;
  for (const el of document.querySelectorAll(ANSWERS)) {
    const r = el.getBoundingClientRect();
    if (r.height > 0 && r.bottom > top + 24) answers = Math.min(answers, r.top);
  }
  const room = answers - top - 8;
  return { top, size: Math.round(Math.max(120, Math.min(innerWidth * 0.46, 210, room))) };
}

/**
 * The combo moment at 5, 10, 15, 20, ... in a row: Barfi drops in from the top of the lesson, lands with a spring,
 * celebrates (a cheer at 5, a dance at 10 and 15, the full celebration from 20; see moodForCombo) with the count and
 * the combo word under him, then rises back out of view, all in about 2.2 s. It lives in the upper part of the
 * screen and takes no taps, so answering is never blocked.
 * Barfi drops in ONLY as the real 3D character (public/3d/barfi.glb loaded, WebGL working; see characterReady).
 * Without the model, without WebGL, or with reduced motion there is no Barfi at all, never the flat artwork moved by
 * CSS: the count, the combo word, the bonus, the confetti and the energy bolt show on their own (a fade with reduced
 * motion).
 */
export function ComboBlast({ blast }: { blast: Blast | null }) {
  const t = useT();
  const [show, setShow] = useState<Blast | null>(null);
  const [calm, setCalm] = useState(false);
  const [box, setBox] = useState<{ top: number; size: number } | null>(null);
  /** The 3D Barfi model is there and drawable (checked when the lesson starts). */
  const model = useRef(false);
  const [barfi, setBarfi] = useState(false);
  const boltRef = useRef<HTMLDivElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  // Barfi's 3D model (once it exists) is fetched and parsed when the lesson starts, not at the combo itself.
  useEffect(() => {
    let gone = false;
    const check = () => { void characterReady("barfi").then((ok) => { if (!gone) model.current = ok; }); };
    const idle = (window as Window & { requestIdleCallback?(cb: () => void): number }).requestIdleCallback;
    const id = idle ? idle(check) : window.setTimeout(check, 1500);
    return () => { gone = true; if (!idle) clearTimeout(id); };
  }, []);
  useEffect(() => {
    if (!blast) return;
    const quiet = reducedMotion();
    setCalm(quiet);
    setBarfi(model.current && !quiet);
    setBox(dropBox());
    setShow(blast);
    const lvl = celebrationLevel(blast.count);
    const timers: ReturnType<typeof setTimeout>[] = [];
    // The confetti bursts from the count as Barfi lands.
    if (!quiet) timers.push(setTimeout(() => burst(slotRef.current?.querySelector(".cd-num") ?? null, 0.6 + lvl * 0.3, LEVEL_COLORS[lvl]), DROP_MS.in - 60));
    if (blast.energy) {
      // The "+1 energy" bolt flies from the badge to the energy counter in the header, which pops when it lands.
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
    timers.push(setTimeout(() => setShow(null), Math.max(dropTotalMs(blast.count, quiet), blast.energy ? ENERGY_LANDS_MS + 200 : 0)));
    return () => timers.forEach(clearTimeout);
  }, [blast]);

  if (!show) return null;
  const lvl = celebrationLevel(show.count);
  const total = dropTotalMs(show.count, calm);
  const style = { "--cd-total": `${total}ms`, "--cd-in": `${DROP_MS.in}ms`, "--cd-out": `${DROP_MS.out}ms`, "--cd-out-at": `${total - DROP_MS.out}ms`,
    "--cd-bounce": dropEnergy(show.count).bounce, ...(box ? { "--cd-top": `${box.top}px`, "--cd-size": `${box.size}px` } : {}) } as CSSProperties;
  return (
    <>
      <div className="sr-only" role="status" aria-live="polite">
        {t.combo} {fd(show.count)} {t.comboTiers[WORD_TIER[lvl]]} {show.energy ? t.energyCombo(show.count) : ""}
      </div>
      <div key={show.key} ref={slotRef} className={`combo-drop lvl-${lvl} ${calm ? "calm" : ""} ${barfi ? "has-barfi" : "no-barfi"}`} style={style} aria-hidden="true">
        <div className="cd-fall">
          {barfi && (
            <div className="cd-moves">
              <CharacterStage who="barfi" mood={moodForCombo(show.count)} play={show.key} speed={dropEnergy(show.count).speed} className="cd-barfi"
                onFail={() => { setBarfi(false); model.current = false; }} />
            </div>
          )}
          <div className="cd-badge">
            <span className="cd-num" dir="ltr">{fd(show.count)}<span className="cd-x">x</span></span>
            <strong className="cd-word">{t.comboTiers[WORD_TIER[lvl]]}</strong>
            {show.bonus ? <small className="cd-bonus">{t.comboBonus(fd(show.bonus))}</small> : null}
            {show.energy && <div ref={boltRef} className="cd-energy"><span dir="ltr">+{fd(1)}</span><Icon name="bolt" /></div>}
          </div>
        </div>
      </div>
    </>
  );
}
