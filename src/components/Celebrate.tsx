// Full-screen moments (level up, streak milestone) and small toasts (achievement unlocked, quest ready, energy back).
import { useEffect, useRef, useState } from "react";
import { create } from "zustand";
import { useT, mascotImg, Art } from "./ui";
import { Flame, AnimatedBar } from "./motion";
import { confetti, burst } from "../lib/fx";
import { sfx } from "../lib/sound";
import { haptic } from "../lib/haptics";
import { fd } from "../lib/text";
import { levelOf } from "../lib/levels";
import { achievementById } from "../lib/achievements";

export function LevelUp({ level, xp, onDone }: { level: number; xp: number; onDone(): void }) {
  const t = useT();
  useEffect(() => { sfx.levelUp(); haptic.celebrate(); confetti(120); }, []);
  const l = levelOf(xp);
  return (
    <div className="celebrate level-up" role="dialog" aria-modal="true" aria-labelledby="lvl-title" onClick={onDone}>
      <div className="celebrate-card" onClick={(e) => e.stopPropagation()}>
        <div className="level-badge"><span>{fd(level)}</span></div>
        <h2 id="lvl-title">{t.levelUp}</h2>
        <p className="big-sub">{t.levelN(fd(level))}</p>
        <p>{t.levelUpSub}</p>
        <AnimatedBar pct={l.pct} className="level-bar" label={t.xpToNext(fd(l.into), fd(l.need))} />
        <small>{t.xpToNext(fd(l.into), fd(l.need))}</small>
        <button className="btn primary wide big-cta" autoFocus onClick={onDone}>{t.continue}</button>
      </div>
    </div>
  );
}

export function StreakMilestone({ days, gems, onDone }: { days: number; gems: number; onDone(): void }) {
  const t = useT();
  const big = days >= 30;
  useEffect(() => { sfx.streak(); haptic.celebrate(); confetti(big ? 160 : 80, ["#ff9f43", "#ffd34d", "#ef7d7f", "#ffffff"]); }, [big]);
  return (
    <div className={`celebrate streak-up ${big ? "epic" : ""}`} role="dialog" aria-modal="true" aria-labelledby="streak-title" onClick={onDone}>
      <div className="celebrate-card" onClick={(e) => e.stopPropagation()}>
        <Flame on big size={big ? 140 : 110} />
        <h2 id="streak-title">{t.streakMilestone(fd(days))}</h2>
        <p>{t.streakMilestoneSub}</p>
        {gems > 0 && <p className="reward-pill"><Art name="gem" className="art-lead" />{t.gemsReward(fd(gems))}</p>}
        <button className="btn primary wide big-cta" autoFocus onClick={onDone}>{t.continue}</button>
      </div>
    </div>
  );
}

// ---------- toasts ----------
export type Toast = { id: number; kind: "achievement"; achievement: string } | { id: number; kind: "quest" } | { id: number; kind: "text"; text: string; icon: string };
type ToastInput = { kind: "achievement"; achievement: string } | { kind: "quest" } | { kind: "text"; text: string; icon: string };
let nextId = 1;
export const useToasts = create<{ list: Toast[]; push(t: ToastInput): void; drop(id: number): void }>((set) => ({
  list: [],
  push: (t) => set((s) => ({ list: [...s.list, { ...t, id: nextId++ } as Toast].slice(-3) })),
  drop: (id) => set((s) => ({ list: s.list.filter((x) => x.id !== id) })),
}));

function ToastItem({ toast }: { toast: Toast }) {
  const t = useT();
  const drop = useToasts((s) => s.drop);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (toast.kind === "achievement") { sfx.achievement(); haptic.celebrate(); burst(ref.current?.querySelector(".ti-ic") ?? null, 1); }
    const id = setTimeout(() => drop(toast.id), 3800);
    return () => clearTimeout(id);
  }, [toast, drop]);
  if (toast.kind === "achievement") {
    const a = achievementById(toast.achievement);
    const [name] = t.achievementTexts[toast.achievement as keyof typeof t.achievementTexts] ?? [toast.achievement];
    return <div className="toast-item ach" ref={ref}><span className="ti-ic">{a && <Art name={a.icon} />}</span><div><small>{t.achievementUnlocked}</small><strong>{name}</strong></div>{a && <span className="ti-gems"><Art name="gem" className="art-lead" />{fd(a.gems)}</span>}</div>;
  }
  if (toast.kind === "quest") return <div className="toast-item quest"><span className="ti-ic"><Art name="target" /></span><div><strong>{t.questReady}</strong></div></div>;
  return <div className="toast-item"><span className="ti-ic"><Art name={toast.icon} /></span><div><strong>{toast.text}</strong></div></div>;
}

export function Toasts() {
  const list = useToasts((s) => s.list);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted || !list.length) return null;
  return <div className="toasts" role="status" aria-live="polite">{list.map((x) => <ToastItem key={x.id} toast={x} />)}</div>;
}

export const MascotCheer = ({ mood = "celebrate" }: { mood?: "celebrate" | "think" | "wave" }) => <img className="end-mascot bounce" src={mascotImg(mood)} alt="" />;
