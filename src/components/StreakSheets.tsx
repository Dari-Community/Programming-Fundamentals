// Sheets shown when the app opens, about the streak (see lib/streakRepair):
//  - the shield sheet, once per save: "Your shield saved your N-day streak!";
//  - the Streak Repair offer, once per broken streak, and its two quick review questions.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useStore, streakNow } from "../store";
import { Icon, useCourse, useT, mascotImg } from "./ui";
import { BarfiPreview } from "./BarfiPreview";
import { QuestionStep } from "../exercises/Question";
import { latestBreak, repairBlock, shieldNotice, REPAIR_QUESTIONS, type StreakBreak } from "../lib/streakRepair";
import { repairQuestions, type RepairQuestion } from "../lib/repairQuestions";
import { outfitAccessories } from "../lib/shop";
import { fd, today } from "../lib/text";
import { sfx } from "../lib/sound";
import { tier } from "../lib/haptics";
import { useShopText } from "../i18n/shop";
import type { Course } from "../content";
import "../shop.css";

export function StreakSheets({ onShop }: { onShop?(): void }) {
  const s = useStore();
  const d = today();
  const notice = shieldNotice(s.streak, s.freezes ?? 0, s.shieldDays ?? [], s.shieldSeen ?? "", d);
  const b = latestBreak(s.streak, s.freezes ?? 0, d, s.lastBreak);
  const canRepair = !!b && !repairBlock(b, s.repairs ?? [], d);
  // A repair started on this screen stays open until its end, even after the offer is marked as shown.
  const [repairing, setRepairing] = useState<StreakBreak | null>(null);
  if (repairing) return <RepairRun b={repairing} onClose={() => setRepairing(null)} />;
  if (notice) return <ShieldSheet count={notice.count} onClose={() => s.markShieldSeen(notice.day)} onShop={onShop && (() => { s.markShieldSeen(notice.day); onShop(); })} />;
  if (b && canRepair && s.repairOffered !== b.key)
    return <RepairOffer count={b.count} onStart={() => { s.markRepairOffered(b.key); setRepairing(b); }} onLater={() => s.markRepairOffered(b.key)} />;
  return null;
}

function Sheet({ id, children }: { id: string; children: ReactNode }) {
  return (
    <div className="streak-sheet" role="dialog" aria-modal="true" aria-labelledby={id}>
      <div className="card streak-sheet-card">{children}</div>
    </div>
  );
}

export function ShieldSheet({ count, onClose, onShop }: { count: number; onClose(): void; onShop?(): void }) {
  const x = useShopText().shield, freezes = useStore((s) => s.freezes ?? 0);
  // The shield saved the streak: a medium tap when the sheet opens.
  useEffect(() => { tier.medium(); }, []);
  const outfit = useStore((s) => s.outfit ?? []);
  return (
    <Sheet id="shield-sheet-title">
      <div className="ss-hero shield"><BarfiPreview accessories={outfitAccessories(outfit)} items={outfit} state="streak" size={112} chips={false} /><span className="ss-shield" aria-hidden="true"><Icon name="shield" /></span></div>
      <h2 id="shield-sheet-title">{x.title(fd(count))}</h2>
      <p>{x.body}</p>
      <p className="ss-note">{freezes > 0 ? x.left(fd(freezes)) : x.none}</p>
      <button className="btn primary wide" autoFocus onClick={onClose}>{x.ok}</button>
      {onShop && freezes === 0 && <button className="btn ghost wide" onClick={onShop}>{x.shop}</button>}
    </Sheet>
  );
}

export function RepairOffer({ count, onStart, onLater }: { count: number; onStart(): void; onLater(): void }) {
  const x = useShopText().repair;
  return (
    <Sheet id="repair-sheet-title">
      <div className="ss-hero repair"><img src={mascotImg("think")} alt="" width={112} height={112} /><span className="ss-flame" aria-hidden="true"><Icon name="fire" /></span></div>
      <h2 id="repair-sheet-title">{x.title}</h2>
      <p>{x.body(fd(count))}</p>
      <p className="ss-note">{x.until}</p>
      <button className="btn primary wide" autoFocus onClick={onStart}>{x.start}</button>
      <button className="btn ghost wide" onClick={onLater}>{x.later}</button>
    </Sheet>
  );
}

function RepairRun({ b, onClose }: { b: StreakBreak; onClose(): void }) {
  const { course } = useCourse();
  if (!course) return <Sheet id="repair-loading"><img src={mascotImg("think")} alt="" width={96} height={96} /><p id="repair-loading" className="ss-note">…</p></Sheet>;
  return <RepairQuiz course={course} b={b} onClose={onClose} />;
}

/** Two questions; a wrong answer comes back at the end (like a lesson) until both are answered right. */
function RepairQuiz({ course, b, onClose }: { course: Course; b: StreakBreak; onClose(): void }) {
  const t = useT(), x = useShopText().repair, s = useStore();
  const qs = useMemo<RepairQuestion[]>(() => repairQuestions(course, s.completed ?? [], s.mistakes ?? [], b.key), [course, b.key]); // eslint-disable-line react-hooks/exhaustive-deps
  const [queue, setQueue] = useState<RepairQuestion[]>(qs);
  const [right, setRight] = useState(0);
  const [done, setDone] = useState<null | "ok" | "expired">(qs.length < REPAIR_QUESTIONS ? "expired" : null);
  const last = useRef<boolean | null>(null);
  const total = Math.min(REPAIR_QUESTIONS, qs.length);
  if (done) {
    const ok = done === "ok";
    return (
      <Sheet id="repair-done-title">
        <div className="ss-hero"><BarfiPreview accessories={outfitAccessories(s.outfit ?? [])} items={s.outfit ?? []} state={ok ? "streak" : "think"} size={112} chips={false} /></div>
        <h2 id="repair-done-title">{ok ? x.done(fd(streakNow(s))) : x.expired}</h2>
        {ok && <p>{x.doneBody}</p>}
        <button className="btn primary wide" autoFocus onClick={onClose}>{x.close}</button>
      </Sheet>
    );
  }
  const cur = queue[0];
  const next = () => {
    const ok = last.current;
    last.current = null;
    const rest = queue.slice(1);
    if (ok) {
      const n = right + 1;
      setRight(n);
      if (n >= total) { const repaired = useStore.getState().repairStreak(); if (repaired) { sfx.claim(); tier.heavy(); } setDone(repaired ? "ok" : "expired"); return; }
      setQueue(rest);
    } else setQueue([...rest, cur]);
  };
  const frame = (body: ReactNode, footer: ReactNode, opts?: { mood?: "good" | "bad" }) => (
    <div className={`session practice repair-run ${opts?.mood ? `mood-${opts.mood}` : ""}`} role="dialog" aria-modal="true" aria-label={x.kicker}>
      <header className="session-top">
        <button className="icon-btn" aria-label={t.quit} onClick={onClose}><Icon name="close" /></button>
        <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={right} aria-label={x.step(fd(Math.min(right + 1, total)), fd(total))}>
          <span style={{ transform: `scaleX(${Math.max(0.02, right / total)})` }} />
        </div>
        <span className="exam-count">{fd(Math.min(right + 1, total))}/{fd(total)}</span>
      </header>
      <div key={`${cur.id}-${right}-${queue.length}`} className="session-body step-in"><p className="kicker repair-kicker"><Icon name="fire" /> {x.kicker}</p>{body}</div>
      <footer className={`session-foot ${opts?.mood ?? ""}`}>{footer}</footer>
    </div>
  );
  return <QuestionStep key={`${cur.id}-${right}-${queue.length}`} step={{ kind: "question", q: cur.q, id: cur.id }} frame={frame}
    guide={{ image: mascotImg("think"), name: "", home: "" }} speech={false} quitting={false} broke={0}
    onAnswer={(ok) => { last.current = ok; }} onNext={next} />;
}
