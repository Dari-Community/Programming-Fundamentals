// The end of a session. A passed run plays the full-screen lesson-end sequence (celebrate/EndSequence: results, XP into
// the level, then the daily streak on the first lesson of the day); a failed run shows the "try again" screen with its
// numbers. Anything queued after that (the level-up card for a run that skips the sequence, then any share card or
// certificate the run earned) follows.
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { useStore, streakNow } from "../store";
import { GoalRing, Icon, useT, mascotImg, Art } from "../components/ui";
import { CountUp, Flame } from "../components/motion";
import { Character } from "../components/Character";
import { LevelUp, StreakMilestone, DailyStreak } from "../components/Celebrate";
import { useBack } from "../lib/back";
import { useEnter } from "../exercises/common";
import { confetti, burst, reducedMotion } from "../lib/fx";
import { tier as buzz } from "../lib/haptics";
import { sfx } from "../lib/sound";
import { fd } from "../lib/text";
import { achievementById } from "../lib/achievements";
import type { FinishSummary } from "../store";
import type { RunKind } from "../lib/rewards";
import type { ShareMoment } from "../share/milestones";
import { EndSequence } from "../celebrate/EndSequence";
import { stepsFor } from "../celebrate/sequence";
import { recordAccuracy } from "../celebrate/accuracy";
import { useC } from "../i18n/celebrate";

// The share sheet (card drawing, file export) loads only when a milestone offers it.
const ShareMoments = lazy(() => import("../share/ShareMoments"));

// Each finished run counts once towards the average accuracy, even when React renders the screen twice.
const counted = new WeakMap<object, number>();

export interface SessionResult {
  kind: RunKind; passed: boolean; accuracy: number; secs: number;
  correct: number; wrong: number; answered: number;
  /** Energy left after the run (null in practice), and whether Barfi Super made it unlimited. */
  energy: number | null; plus: boolean; maxCombo: number;
  summary: FinishSummary;
  /** Share cards / certificates this run earned and that were not offered before (see share/milestones). */
  shares?: ShareMoment[];
}

export function LessonComplete({ result, onExit, onAgain, onAskTeacher }: { result: SessionResult; onExit(): void; onAgain(): void; onAskTeacher?(): void }) {
  const t = useT();
  const s = useStore();
  const { passed, summary: sum } = result;
  const r = sum.rewards;
  const unit = passed && result.kind === "exam" && sum.firstTime;
  const perfect = passed && r.perfectRun && result.kind !== "practice";
  const tier = !passed ? "fail" : unit ? "unit" : perfect ? "perfect" : "normal";
  const title = !passed ? t.examFailed : unit ? t.unitComplete : perfect ? t.perfectLesson
    : result.kind === "exam" ? t.examPassed : result.kind === "review" ? t.reviewDone : t.lessonDone;
  const c = useC();
  // The sequence: results, then XP into the level, then the streak (see celebrate/sequence.ts for which show when).
  const steps = stepsFor({ passed, xp: r.total, streakMoment: sum.streakMoment, duplicate: sum.duplicate });
  const [inSequence, setInSequence] = useState(steps.length > 0);
  const [xpAfter] = useState(() => s.xp);
  if (!counted.has(result)) counted.set(result, passed ? recordAccuracy(s.course, result.accuracy) : result.accuracy);
  const avgAccuracy = counted.get(result) ?? result.accuracy;
  type Overlay = "level" | "streak" | "daily" | "share";
  const [overlay, setOverlay] = useState<"none" | Overlay>("none");
  const xpRef = useRef<HTMLDivElement>(null);
  // Milestone days show the milestone (with its gems) instead of the daily streak moment, never both.
  const streakOverlay: Overlay | null = sum.streakMoment === "milestone" && sum.streakMilestone ? "streak" : sum.streakMoment === "daily" ? "daily" : null;
  // The sequence already shows the level and the streak; without it (a failed run) those cards still follow. Share
  // cards and certificates the run earned come last either way.
  const queue = () => [...(steps.length ? [] : [sum.levelAfter > sum.levelBefore ? "level" : null, streakOverlay]), result.shares?.length ? "share" : null].filter(Boolean) as Overlay[];
  const [pending, setPending] = useState(queue);

  // How the end feels in the hand: a failed exam is an error buzz, a finished unit the heavy success, any other finished
  // lesson a medium tap (the sequence then adds its own beats: level up, streak).
  useEffect(() => { if (!passed) { if (result.kind === "exam") buzz.error(); } else if (tier === "unit") buzz.heavy(); else buzz.medium(); }, []);
  useEffect(() => {
    if (!passed || steps.length) return;
    const count = tier === "unit" ? 180 : tier === "perfect" ? 130 : 80;
    const colors = tier === "unit" ? ["#ffd34d", "#ff9f43", "#ef7d7f", "#7a4fb3", "#ffffff"] : undefined;
    confetti(count, colors);
    if (tier === "unit" && !reducedMotion()) { const id = setTimeout(() => confetti(120, colors), 900); return () => clearTimeout(id); }
  }, [passed, tier]);
  useEffect(() => { if (r.total > 0 && !steps.length) { const id = setTimeout(() => { burst(xpRef.current, 1.2); sfx.claim(); }, 1300); return () => clearTimeout(id); } }, [r.total]);

  const next = () => {
    if (overlay !== "none") return;
    if (pending.length) { setOverlay(pending[0]); setPending(pending.slice(1)); return; }
    onExit();
  };
  useEnter(next, overlay === "none" && !inSequence);
  useBack(overlay === "none" && !inSequence, next);
  const closeOverlay = () => { setOverlay("none"); if (!pending.length) onExit(); else { setOverlay(pending[0]); setPending(pending.slice(1)); } };

  const parts = [
    { label: t.rewardBase, v: r.base }, { label: t.rewardPerfect, v: r.perfect }, { label: t.rewardCombo, v: r.combo }, { label: t.rewardUnit, v: r.unit },
  ].filter((x) => x.v > 0);
  const replayNote = passed && r.total === 0 ? (result.kind === "practice" ? t.practiceNoXp : t.replayNoXp) : null;

  if (inSequence) {
    const extras: ReactNode[] = [];
    if (sum.goalHit) extras.push(<span key="goal" className="cs-chip"><GoalRing size={20} />{t.goalDone}</span>);
    if (sum.usedFreeze) extras.push(<span key="freeze" className="cs-chip"><Art name="shield" />{t.freezeUsed}</span>);
    // At most three badge chips; the rest are counted in one "+N" chip (the badge grid lists them all).
    for (const id of sum.achievements.slice(0, sum.achievements.length > 3 ? 2 : 3)) {
      const a = achievementById(id); const txt = t.achievementTexts[id as keyof typeof t.achievementTexts];
      extras.push(<span key={id} className="cs-chip">{a && <Art name={a.icon} />}{txt?.[0]}{a && a.gems > 0 && <b>+{fd(a.gems)}</b>}</span>);
    }
    if (sum.achievements.length > 3) extras.push(<span key="more" className="cs-chip"><Art name="trophy" />+{fd(sum.achievements.length - 2)}</span>);
    if (sum.energyBonus > 0 && !result.plus) extras.push(<span key="energy" className="cs-chip"><Art name="bolt" />{t.energyBonus(fd(sum.energyBonus))}</span>);
    if (onAskTeacher) extras.push(<button key="teacher" type="button" className="cs-link" onClick={onAskTeacher}>{t.askTeacher}</button>);
    const first = (s.profile?.name ?? "").trim().split(/\s+/)[0] ?? "";
    const course = (t.courses as Record<string, readonly string[] | undefined>)[s.course]?.[1] ?? "";
    return (
      <EndSequence steps={steps} big={tier === "unit" || tier === "perfect"}
        title={tier === "unit" ? t.unitComplete : tier === "perfect" ? c.perfectTitle : c.titles[(r.total + result.correct) % c.titles.length]}
        xp={r.total} accuracy={result.accuracy} secs={result.secs} xpBefore={Math.max(0, xpAfter - r.total)} xpAfter={xpAfter}
        avgAccuracy={avgAccuracy} courseName={course} streakBefore={sum.streakBefore} streakAfter={sum.streakAfter}
        milestoneGems={sum.milestoneGems} history={s.history ?? {}} firstName={first}
        extras={extras.length ? extras : undefined}
        shareText={(step) => (step === "streak" ? c.shareStreak(fd(sum.streakAfter)) : c.shareXp(fd(r.total), fd(sum.streakAfter)))}
        onDone={() => { setInSequence(false); if (pending.length) { setOverlay(pending[0]); setPending(pending.slice(1)); } else onExit(); }} />
    );
  }

  return (
    <section className={`end-screen tier-${tier} ${passed ? "win" : ""}`}>
      <Character className={`end-mascot ${passed ? "dance" : "sad"}`} src={mascotImg(passed ? "celebrate" : "think")} state={passed ? "complete" : "wrong"} />
      <h1 className="end-title">{title}</h1>
      {result.kind === "exam" && <p>{t.score(fd(result.correct), fd(result.answered))}</p>}
      {sum.goalHit && <p className="goal-hit"><GoalRing size={28} /> {t.goalDone}</p>}
      {sum.usedFreeze && <p className="goal-hit"><Art name="shield" className="art-lead" />{t.freezeUsed}</p>}

      <div className="xp-total" ref={xpRef}>
        <span className="xp-plus">+</span><CountUp value={r.total} from={0} delay={350} duration={1100} ticks /><span className="xp-unit">XP</span>
      </div>
      {parts.length > 1 && <div className="reward-chips">{parts.map((p, i) => <span key={p.label} className="reward-chip" style={{ "--d": `${500 + i * 160}ms` } as React.CSSProperties}>{p.label} <b>+{fd(p.v)}</b></span>)}</div>}
      {replayNote && <p className="hint-line">{replayNote}</p>}

      <div className="end-stats">
        <div className="end-stat green" style={{ "--d": "200ms" } as React.CSSProperties}><span>{t.accuracy}</span><strong><CountUp value={result.accuracy} from={0} delay={400} />٪</strong></div>
        <div className="end-stat gold" style={{ "--d": "300ms" } as React.CSSProperties}><span>{t.maxCombo}</span><strong><Art name="bolt" />×<CountUp value={result.maxCombo} from={0} delay={500} /></strong></div>
        <div className="end-stat blue" style={{ "--d": "400ms" } as React.CSSProperties}><span>{t.time}</span><strong>{fd(Math.floor(result.secs / 60))}:{fd(String(result.secs % 60).padStart(2, "0"))}</strong></div>
      </div>
      <div className="end-mini">
        <span><Icon name="check" /> {t.correctCount} {fd(result.correct)}</span>
        <span className="bad"><Icon name="close" /> {t.wrongCount} {fd(result.wrong)}</span>
        {result.energy !== null && <span className="energy-left"><Icon name="bolt" /> {t.energyLeft} {result.plus ? "∞" : fd(result.energy)}{sum.energyBonus > 0 && !result.plus && <b className="energy-bonus"> {t.energyBonus(fd(sum.energyBonus))}</b>}</span>}
        {passed && <span className="streak"><Flame on={streakNow(s) > 0} size={18} /> {t.streakDays(fd(sum.streakAfter))}</span>}
      </div>

      {sum.achievements.length > 0 && (
        <div className="end-achievements">
          <h2>{t.newAchievements}</h2>
          {sum.achievements.map((id, i) => {
            const a = achievementById(id); const txt = t.achievementTexts[id as keyof typeof t.achievementTexts];
            return <div key={id} className="ach-card unlock" style={{ "--d": `${900 + i * 250}ms` } as React.CSSProperties}><span className="ach-ic">{a && <Art name={a.icon} />}</span><div><strong>{txt?.[0]}</strong><small>{txt?.[1]}</small></div><span className="ach-gems"><Art name="gem" className="art-lead" />{fd(a?.gems ?? 0)}</span></div>;
          })}
        </div>
      )}
      {sum.milestoneGems > 0 && <p className="reward-pill"><Art name="gem" className="art-lead" />{t.gemsReward(fd(sum.milestoneGems))}</p>}

      <div className="end-actions">
        {onAskTeacher && <button className="btn ghost wide" onClick={onAskTeacher}><Art name="teacher" className="art-lead" />{t.askTeacher}</button>}
        {!passed && <button className="btn ghost wide" onClick={onAgain}>{t.tryAgain}</button>}
        <button className="btn primary wide big-cta" onClick={next}>{t.continue}</button>
      </div>
      {overlay === "level" && <LevelUp level={sum.levelAfter} xp={s.xp} onDone={closeOverlay} />}
      {overlay === "streak" && sum.streakMilestone && <StreakMilestone days={sum.streakMilestone} gems={sum.milestoneGems} onDone={closeOverlay} />}
      {overlay === "share" && result.shares && <Suspense fallback={null}><ShareMoments moments={result.shares} onDone={closeOverlay} /></Suspense>}
      {overlay === "daily" && <DailyStreak from={sum.streakBefore} to={sum.streakAfter} history={s.history ?? {}} onDone={closeOverlay} />}
    </section>
  );
}
