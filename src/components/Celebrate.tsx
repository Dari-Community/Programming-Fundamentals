// Full-screen moments (level up, streak milestone) and small toasts (achievement unlocked, quest ready, energy back).
import { Live3D, StillArt } from "../three/Live3D";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { create } from "zustand";
import { useT, Art, mascotImg } from "./ui";
import { Flame, AnimatedBar, CountUp } from "./motion";
import { confetti, burst } from "../lib/fx";
import { sfx } from "../lib/sound";
import { tier } from "../lib/haptics";
import { addDays, fd, today, weekStart } from "../lib/text";
import { levelOf } from "../lib/levels";
import { achievementById } from "../lib/achievements";
import { useBack } from "../lib/back";
import { Barfi } from "../mascot";
import { LiveFlame } from "../three/LiveFlame";
import { flameLook } from "../three/levels";

export function LevelUp({ level, xp, onDone }: { level: number; xp: number; onDone(): void }) {
  const t = useT();
  useEffect(() => { sfx.levelUp(); tier.heavy(); confetti(120); }, []);
  useBack(true, onDone);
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

/** A big streak flame: the live 3D flame (src/three), sized by the streak; the drawn flame without WebGL. */
function BigFlame({ days, milestone = false, size }: { days: number; milestone?: boolean; size: number }) {
  const look = useMemo(() => flameLook(days, milestone), [days, milestone]);
  return (
    <span className="big-flame" style={{ width: size, height: Math.round(size * 1.1) } as CSSProperties}>
      <LiveFlame look={look} fallback={<Flame on big size={size} />} />
    </span>
  );
}

export function StreakMilestone({ days, gems, onDone }: { days: number; gems: number; onDone(): void }) {
  const t = useT();
  const big = days >= 30;
  useEffect(() => { sfx.streak(); tier.heavy(days); confetti(big ? 160 : 80, ["#ff9f43", "#ffd34d", "#ef7d7f", "#ffffff"]); }, [big]);
  useBack(true, onDone);
  return (
    <div className={`celebrate streak-up ${big ? "epic" : ""}`} role="dialog" aria-modal="true" aria-labelledby="streak-title" onClick={onDone}>
      <div className="celebrate-card" onClick={(e) => e.stopPropagation()}>
        <Live3D who="barfi" moment={big ? "milestone" : "streak"} className="streak-barfi" still={<StillArt src={mascotImg("celebrate")} />} />
        <BigFlame days={days} milestone size={big ? 140 : 110} />
        <h2 id="streak-title">{t.streakMilestone(fd(days))}</h2>
        <p>{t.streakMilestoneSub}</p>
        {gems > 0 && <p className="reward-pill"><Art name="gem" className="art-lead" />{t.gemsReward(fd(gems))}</p>}
        <button className="btn primary wide big-cta" autoFocus onClick={onDone}>{t.continue}</button>
      </div>
    </div>
  );
}

/**
 * The daily streak moment: the first lesson each day that grows the streak. The flame ignites and grows, the day count
 * rolls up from yesterday's number, and today's dot in this week's row fills in. Milestone days show StreakMilestone instead.
 */
export function DailyStreak({ from, to, history, onDone }: { from: number; to: number; history: Record<string, number>; onDone(): void }) {
  const t = useT();
  useEffect(() => {
    const id = setTimeout(() => { sfx.streak(); tier.heavy(to); }, 350);
    const c = setTimeout(() => confetti(50, ["#ff9f43", "#ffd34d", "#ef7d7f", "#ffffff"]), 900);
    return () => { clearTimeout(id); clearTimeout(c); };
  }, []);
  useBack(true, onDone);
  const d = today(), w = weekStart(d);
  const days = Array.from({ length: 7 }, (_, i) => addDays(w, i));
  const cheer = t.streakCheers[to % t.streakCheers.length];
  return (
    <div className="celebrate streak-up daily-streak" role="dialog" aria-modal="true" aria-labelledby="ds-title" onClick={onDone}>
      <div className="celebrate-card ds-card" onClick={(e) => e.stopPropagation()}>
        <div className="ds-flame"><span className="ds-glow" aria-hidden="true" /><BigFlame days={to} size={150} /></div>
        <p className="ds-count" aria-label={t.streakDays(fd(to))}><CountUp value={to} from={from} delay={700} duration={900} ticks /></p>
        <h2 id="ds-title">{from > 0 ? t.streakExtended : t.streakStarted}</h2>
        <div className="ds-week" aria-hidden="true">
          {days.map((x, i) => {
            const on = x === d || (x < d && (history[x] ?? 0) > 0);
            return <span key={x} className={`ds-day ${on ? "on" : ""} ${x === d ? "today" : ""} ${x > d ? "future" : ""}`}><i>{on ? "✓" : ""}</i><em>{t.weekdays[i]}</em></span>;
          })}
        </div>
        <p>{cheer}</p>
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
    if (toast.kind === "achievement") { sfx.achievement(); tier.medium(); burst(ref.current?.querySelector(".ti-ic") ?? null, 1); }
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

export const MascotCheer = ({ mood = "celebrate" }: { mood?: "celebrate" | "think" | "wave" }) => <Barfi className="end-mascot" state={mood === "celebrate" ? "complete" : mood} />;
