// The combo meter in the session header and the milestone announcement.
import { useEffect, useRef, useState } from "react";
import { useT } from "./ui";
import { TIER_NAMES, comboTier } from "../lib/combo";
import { burst, shake } from "../lib/fx";
import { fd } from "../lib/text";

const TIER_COLORS: Record<number, string[]> = {
  3: ["#ffd34d", "#4f93db", "#ffffff"],
  4: ["#ff9f43", "#ffd34d", "#ffffff"],
  5: ["#ef7d7f", "#ffd34d", "#7a4fb3"],
  6: ["#7a4fb3", "#ef7d7f", "#ffd34d", "#4f93db"],
  7: ["#ffd34d", "#ff6b6b", "#7a4fb3", "#2f9c95", "#ffffff"],
};

export interface Announce { key: number; count: number; tier: number; bonus: number | null }

export function ComboMeter({ count, broke, announce }: { count: number; broke: number; announce: Announce | null }) {
  const t = useT();
  const tier = comboTier(count);
  const ref = useRef<HTMLDivElement>(null);
  const [bump, setBump] = useState(0);
  const [cracked, setCracked] = useState(false);
  useEffect(() => { if (count > 0) setBump((n) => n + 1); }, [count]);
  useEffect(() => {
    if (broke < 2) return;
    setCracked(true);
    const id = setTimeout(() => setCracked(false), 700);
    return () => clearTimeout(id);
  }, [broke]);
  useEffect(() => {
    if (!announce || announce.tier < 3) return;
    burst(ref.current, announce.tier - 2, TIER_COLORS[announce.tier] ?? TIER_COLORS[3]);
    if (announce.tier >= 5) shake(document.querySelector(".session"));
  }, [announce]);
  if (count < 2 && !cracked) return <div className="combo idle" aria-hidden="true" />;
  return (
    <div ref={ref} className={`combo tier-${tier} ${TIER_NAMES[tier]} ${cracked ? "cracked" : ""}`} title={t.combo}>
      <span key={bump} className="combo-num"><small>×</small>{fd(cracked ? broke : count)}</span>
      <span className="sr-only">{t.combo} {fd(count)}</span>
    </div>
  );
}

export function ComboAnnouncement({ a }: { a: Announce | null }) {
  const t = useT();
  const [show, setShow] = useState<Announce | null>(null);
  useEffect(() => {
    if (!a) return;
    setShow(a);
    const id = setTimeout(() => setShow(null), a.tier >= 6 ? 1800 : 1300);
    return () => clearTimeout(id);
  }, [a]);
  if (!show) return null;
  return (
    <div key={show.key} className={`combo-announce tier-${show.tier} ${TIER_NAMES[show.tier]}`} role="status" aria-live="polite">
      <strong>{t.comboTiers[show.tier]}</strong>
      <span className="ca-count">{t.combo} ×{fd(show.count)}</span>
      {show.bonus ? <span className="ca-bonus">{t.comboBonus(fd(show.bonus))}</span> : null}
    </div>
  );
}
