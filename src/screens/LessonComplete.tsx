// The end of a session: tiered celebration (normal, perfect, unit complete), counting XP, reward cards,
// new achievements, then the level-up and streak-milestone moments.
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useStore, streakNow } from "../store";
import { GoalRing, Icon, useT, mascotImg, Art } from "../components/ui";
import { CountUp, Flame } from "../components/motion";
import { Character } from "../components/Character";
import { LevelUp, StreakMilestone, DailyStreak } from "../components/Celebrate";
import { useBack } from "../lib/back";
import { useEnter } from "../exercises/common";
import { confetti, burst, reducedMotion } from "../lib/fx";
import { sfx } from "../lib/sound";
import { fd } from "../lib/text";
import { achievementById } from "../lib/achievements";
import type { FinishSummary } from "../store";
import type { RunKind } from "../lib/rewards";
import type { ShareMoment } from "../share/milestones";

// The share sheet (card drawing, file export) loads only when a milestone offers it.
const ShareMoments = lazy(() => import("../share/ShareMoments"));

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
  type Overlay = "level" | "streak" | "daily" | "share";
  const [overlay, setOverlay] = useState<"none" | Overlay>("none");
  const xpRef = useRef<HTMLDivElement>(null);
  // Milestone days show the milestone (with its gems) instead of the daily streak moment, never both.
  const streakOverlay: Overlay | null = sum.streakMoment === "milestone" && sum.streakMilestone ? "streak" : sum.streakMoment === "daily" ? "daily" : null;
  const queue = () => [sum.levelAfter > sum.levelBefore ? "level" : null, streakOverlay, result.shares?.length ? "share" : null].filter(Boolean) as Overlay[];
  const [pending, setPending] = useState(queue);

  useEffect(() => {
    if (!passed) return;
    const count = tier === "unit" ? 180 : tier === "perfect" ? 130 : 80;
    const colors = tier === "unit" ? ["#ffd34d", "#ff9f43", "#ef7d7f", "#7a4fb3", "#ffffff"] : undefined;
    confetti(count, colors);
    if (tier === "unit" && !reducedMotion()) { const id = setTimeout(() => confetti(120, colors), 900); return () => clearTimeout(id); }
  }, [passed, tier]);
  useEffect(() => { if (r.total > 0) { const id = setTimeout(() => { burst(xpRef.current, 1.2); sfx.claim(); }, 1300); return () => clearTimeout(id); } }, [r.total]);

  const next = () => {
    if (overlay !== "none") return;
    if (pending.length) { setOverlay(pending[0]); setPending(pending.slice(1)); return; }
    onExit();
  };
  useEnter(next, overlay === "none");
  useBack(overlay === "none", next);
  const closeOverlay = () => { setOverlay("none"); if (!pending.length) onExit(); else { setOverlay(pending[0]); setPending(pending.slice(1)); } };

  const parts = [
    { label: t.rewardBase, v: r.base }, { label: t.rewardPerfect, v: r.perfect }, { label: t.rewardCombo, v: r.combo }, { label: t.rewardUnit, v: r.unit },
  ].filter((x) => x.v > 0);
  const replayNote = passed && r.total === 0 ? (result.kind === "practice" ? t.practiceNoXp : t.replayNoXp) : null;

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
