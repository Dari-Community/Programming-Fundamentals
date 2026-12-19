// The lesson-end sequence: a full-screen, multi-step celebration after a passed run.
//   1. results   Barfi cheers, the title, "you earned N XP" and three stat tiles that land one after another.
//   2. progress  an XP coin flies from Barfi into the level counter, which ticks up while the bar fills.
//   3. streak    (first lesson of the day) the grey flame squashes, ignites into the live 3D flame (src/three), the day
//                count rolls up, today is stamped.
// What shows when lives in sequence.ts (pure and tested); this file only draws the current beat and plays its sound,
// haptics and particles. Every move is transform or opacity; with reduced motion each step opens on its last beat.
import { Live3D, StillArt } from "../three/Live3D";
import { useEffect, useMemo, useReducer, useRef, useState, type CSSProperties, type ReactNode } from "react";
import "./celebrate.css";
import { Barfi } from "../mascot";
import type { LiveState } from "../mascot";
import { Art, mascotImg } from "../components/ui";
import { useToasts } from "../components/Celebrate";
import { useBack } from "../lib/back";
import { useEnter } from "../exercises/common";
import { burst, confetti, reducedMotion, sparkle } from "../lib/fx";
import { sfx } from "../lib/sound";
import { fd, today } from "../lib/text";
import { levelOf } from "../lib/levels";
import { isNative, PUBLIC_SITE } from "../lib/platform";
import { useC } from "../i18n/celebrate";
import { feel } from "./feel";
import { LiveFlame } from "../three/LiveFlame";
import { flameLook } from "../three/levels";
import { hasWebGL } from "../three/support";
import {
  beatMs, beatName, currentStep, isDone, isReady, isStreakMilestone, levelValue, reached, sequenceReducer, startSequence,
  weekFromSaturday, type SequenceState, type Step,
} from "./sequence";

const FIRE = ["#ff9b3d", "#ff5f8f", "#b45cff", "#ffd36b", "#ffffff"];

export interface EndSequenceProps {
  steps: Step[];
  /** The headline on the results step. */
  title: string;
  /** Barfi dances on perfect and unit-complete runs. */
  big: boolean;
  xp: number; accuracy: number; secs: number;
  xpBefore: number; xpAfter: number;
  /** Average accuracy in this course over recent runs, and the course's name. */
  avgAccuracy: number; courseName: string;
  streakBefore: number; streakAfter: number;
  /** Gems a streak milestone gave (0 when none). */
  milestoneGems: number;
  /** Days of this week the learner studied (history from the store: day -> XP). */
  history: Record<string, number>;
  firstName: string;
  /** Extra lines under the stat tiles (goal reached, achievements, energy…). */
  extras?: ReactNode;
  /** Text for the share button on each step. */
  shareText(step: Step): string;
  onDone(): void;
}

export function EndSequence(p: EndSequenceProps) {
  const c = useC();
  const [state, dispatch] = useReducer(sequenceReducer, p.steps, (steps) =>
    startSequence(steps, { milestone: isStreakMilestone(p.streakAfter), instant: reducedMotion() }));
  const done = useRef(p.onDone);
  done.current = p.onDone;

  // Each beat plays for its time, then the next starts by itself; the last one waits for the button.
  useEffect(() => {
    const ms = beatMs(state);
    if (!ms) return;
    const id = setTimeout(() => dispatch({ type: "tick" }), ms);
    return () => clearTimeout(id);
  }, [state]);
  useEffect(() => { if (isDone(state)) done.current(); }, [state]);

  const next = () => dispatch({ type: "next" });
  useEnter(next, !isDone(state));
  useBack(!isDone(state), next);

  const step = currentStep(state);
  if (!step) return null;
  const skip = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("button, a")) return;
    dispatch({ type: "skip" });
  };
  const ready = isReady(state);
  const cta = step === "results" ? (p.xp > 0 ? c.claim : c.continue) : step === "progress" ? c.continue : c.nice(p.firstName);
  return (
    <section className={`cs cs-${step} ${state.instant ? "cs-instant" : ""}`} onClick={skip} aria-live="polite" data-beat={beatName(state) ?? ""}>
      <div className="cs-stage" key={step}>
        {step === "results" && <Results {...p} state={state} />}
        {step === "progress" && <Progress {...p} state={state} />}
        {step === "streak" && <Streak {...p} state={state} />}
      </div>
      <footer className={`cs-actions ${ready ? "in" : ""}`} aria-hidden={!ready}>
        <ShareButton text={p.shareText(step)} disabled={!ready} />
        <button className="btn primary wide big-cta cs-cta" onClick={next} disabled={!ready} autoFocus>{cta}</button>
      </footer>
      {!ready && <span className="sr-only">{c.skipHint}</span>}
    </section>
  );
}

type StepProps = EndSequenceProps & { state: SequenceState };

/** Runs `fn` once when the step reaches `beat` (and not again on re-renders). */
function useOnBeat(state: SequenceState, beat: Parameters<typeof reached>[1], fn: () => void) {
  const fired = useRef(false);
  const f = useRef(fn);
  f.current = fn;
  const hit = reached(state, beat);
  useEffect(() => {
    if (!hit || fired.current) return;
    fired.current = true;
    f.current();
  }, [hit]);
}

// ---------- 1. results ----------

function Results({ state, title, big, xp, accuracy, secs, extras }: StepProps) {
  const c = useC();
  const hero = useRef<HTMLDivElement>(null);
  useOnBeat(state, "enter", () => { if (!state.instant) confetti(big ? 130 : 80); sfx.win(); });
  useOnBeat(state, "tile1", () => { feel.tile(); sfx.select(); });
  useOnBeat(state, "tile2", () => { feel.tile(); sfx.select(); });
  useOnBeat(state, "tile3", () => { feel.tile(); sfx.select(); });
  const time = `${fd(Math.floor(secs / 60))}:${fd(String(secs % 60).padStart(2, "0"))}`;
  const tiles = [
    { tone: "gold", label: c.tileXp, icon: "bolt", value: fd(xp), beat: "tile1" as const },
    { tone: "green", label: c.tileAccuracy, icon: "target", value: `${fd(accuracy)}٪`, beat: "tile2" as const },
    { tone: "blue", label: c.tileTime, icon: "hourglass", value: time, beat: "tile3" as const },
  ];
  return (
    <>
      <div className="cs-hero" ref={hero}><Live3D who="barfi" moment="lessonComplete" className="cs-barfi" still={<StillArt src={mascotImg("celebrate")} />} /></div>
      <h1 className="cs-title">{title}</h1>
      <p className="cs-sub">{xp > 0 ? c.earned(fd(xp)) : c.noXp}</p>
      <div className="cs-tiles">
        {tiles.map((x) => (
          <div key={x.tone} className={`cs-tile ${x.tone} ${reached(state, x.beat) ? "in" : ""}`}>
            <span className="cs-tile-label">{x.label}</span>
            <strong className="cs-tile-value"><Art name={x.icon} className="cs-tile-ic" /><bdi>{x.value}</bdi></strong>
          </div>
        ))}
      </div>
      {extras && <div className={`cs-extras ${reached(state, "ready") ? "in" : ""}`}>{extras}</div>}
    </>
  );
}

// ---------- 2. progress ----------

/** A number with one decimal, in Persian digits with the Persian decimal sign. */
const fdec = (v: number) => fd(v.toFixed(1)).replace(".", "٫");

function Progress({ state, xpBefore, xpAfter, avgAccuracy, courseName }: StepProps) {
  const c = useC();
  const before = levelOf(xpBefore), after = levelOf(xpAfter);
  const levelUp = after.level > before.level;
  const from = levelValue(before), to = Math.max(from, levelValue(after));
  const [shown, setShown] = useState(from);
  const head = useRef<HTMLSpanElement>(null);
  const counting = reached(state, "count");

  // The counter ticks up by tenths while "count" plays (straight to the end when skipped or with reduced motion).
  useEffect(() => {
    if (!counting) return;
    if (state.instant || reached(state, "fill")) { setShown(to); return; }
    const steps = Math.max(1, Math.round((to - from) * 10));
    const every = Math.max(40, Math.min(160, 600 / steps));
    let n = 0;
    const id = setInterval(() => {
      n++;
      setShown(Math.min(to, Math.round((from + n / 10) * 10) / 10));
      sfx.tick();
      if (n >= steps) clearInterval(id);
    }, every);
    return () => clearInterval(id);
  }, [counting, from, to, state]);

  useOnBeat(state, "fly", () => { if (!state.instant) sfx.claim(); });
  useOnBeat(state, "fill", () => { if (levelUp) { sfx.levelUp(); feel.levelUp(); } });
  useOnBeat(state, "line", () => { feel.fill(); sfx.goal(); if (!state.instant) sparkle(head.current); if (levelUp && !state.instant) confetti(90); });

  // Bar: before the fill it sits at the old place; it fills to the new place (to the end and round again on a level up).
  const filled = reached(state, "fill");
  const wrapped = levelUp && reached(state, "line");
  const pct = !filled ? before.pct : levelUp ? (wrapped ? after.pct : 1) : after.pct;
  const mood: LiveState = reached(state, "line") ? "idle" : "correct";
  return (
    <>
      <div className="cs-hero small"><Barfi className="cs-barfi" state={mood} /></div>
      <div className={`cs-counter ${counting ? "in" : ""}`}>
        <span className="cs-coin-slot"><Coin />{!state.instant && !counting && <FlyingCoin />}</span>
        <strong className={`cs-level-num ${shown !== from ? "bump" : ""}`} key={shown}><bdi>{fdec(shown)}</bdi></strong>
      </div>
      <div className={`cs-bar-wrap ${counting ? "in" : ""}`}>
        <span className="cs-bar-end">{c.level} {fd(wrapped ? after.level : before.level)}</span>
        <span className={`cs-bar ${wrapped ? "wrapped" : ""}`} key={wrapped ? "b2" : "b1"} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct * 100)}>
          <span className="cs-bar-fill" style={{ transform: `scaleX(${pct})` }} />
          <span className="cs-bar-head-track" style={{ "--p": pct } as CSSProperties}><span className="cs-bar-head" ref={head} /></span>
        </span>
        <span className="cs-bar-end">{fd((wrapped ? after.level : before.level) + 1)}</span>
      </div>
      {levelUp && <p className={`cs-levelup ${wrapped ? "in" : ""}`}><Art name="trophy" className="art-lead" />{c.levelUp(fd(after.level))}</p>}
      <p className={`cs-line ${reached(state, "line") ? "in" : ""}`}>{courseName ? c.progressLine(courseName, fd(avgAccuracy)) : c.progressLineShort(fd(avgAccuracy))}</p>
    </>
  );
}

const Coin = () => (
  <svg className="cs-coin" viewBox="0 0 40 40" aria-hidden="true">
    <circle cx="20" cy="20" r="18" fill="#2c8fd6" />
    <circle cx="20" cy="20" r="18" fill="none" stroke="#1d6aa6" strokeWidth="3" />
    <path d="M20 8 l9 7 -3.5 13 h-11 L11 15z" fill="#bfe6ff" />
    <path d="M20 8 l9 7 -9 3 -9 -3z" fill="#fff" opacity=".85" />
  </svg>
);

/** The coin flies in an arc from Barfi down into the counter, a glowing comet trail behind it. */
const FlyingCoin = () => (
  <span className="cs-fly" aria-hidden="true">
    {[4, 3, 2, 1].map((i) => <span key={i} className="cs-trail" style={{ "--i": i } as CSSProperties} />)}
    <span className="cs-fly-coin"><Coin /></span>
  </span>
);

// ---------- 3. streak ----------

function Streak({ state, streakBefore, streakAfter, history, milestoneGems }: StepProps) {
  const c = useC();
  const flame = useRef<HTMLDivElement>(null);
  const stamp = useRef<HTMLSpanElement>(null);
  const milestone = isStreakMilestone(streakAfter);
  useOnBeat(state, "ignite", () => { sfx.streak(); feel.ignite(streakAfter); if (!state.instant) burst(flame.current, milestone ? 1.6 : 1.1, FIRE); });
  useOnBeat(state, "roll", () => { if (!state.instant) sfx.tick(); });
  useOnBeat(state, "stamp", () => { feel.stamp(); sfx.match(); if (!state.instant) sparkle(stamp.current, FIRE); });
  useOnBeat(state, milestone ? "burst" : "stamp", () => {
    if (!milestone) return;
    feel.milestone(streakAfter); sfx.achievement();
    if (!state.instant) { confetti(streakAfter >= 100 ? 220 : 150, FIRE); burst(flame.current, 2, FIRE); }
  });

  const lit = reached(state, "ignite");
  // The live 3D flame grows with the streak (bigger and hotter on a milestone); its own embers replace the CSS ones.
  const look = useMemo(() => flameLook(streakAfter, milestone), [streakAfter, milestone]);
  const live3d = hasWebGL();
  const d = today();
  const week = weekFromSaturday(d);
  return (
    <>
      <div className={`cs-flame-box ${milestone ? "milestone" : ""} ${live3d ? "has-3d" : ""}`} ref={flame}>
        <span className={`cs-flame-glow ${lit ? "in" : ""}`} aria-hidden="true" />
        {!lit && <span className={`cs-flame gray ${reached(state, "squash") ? "squash" : ""}`}><StreakFlame gray /></span>}
        {lit && <span className="cs-flame lit"><LiveFlame look={look} fallback={<StreakFlame />} /></span>}
        {lit && !state.instant && !live3d && <Embers many={milestone} />}
      </div>
      <div className="cs-days" aria-label={`${fd(streakAfter)} ${c.streakLabel}`}>
        <span className={`cs-day-num old ${reached(state, "roll") ? "out" : ""}`} aria-hidden="true"><bdi>{fd(streakBefore)}</bdi></span>
        {reached(state, "roll") && <span className="cs-day-num new" aria-hidden="true"><bdi>{fd(streakAfter)}</bdi></span>}
      </div>
      <p className={`cs-streak-label ${reached(state, "label") ? "in" : ""}`}>{c.streakLabel}</p>
      {milestone && <p className={`cs-milestone ${reached(state, "burst") ? "in" : ""}`}>{c.streakMilestone(fd(streakAfter))}
        {milestoneGems > 0 && <span className="cs-gems"><Art name="gem" className="art-lead" />+{fd(milestoneGems)}</span>}</p>}
      <div className={`cs-week ${reached(state, "week") ? "in" : ""}`} aria-hidden="true">
        {week.map((x, i) => {
          const isToday = x === d;
          const on = isToday ? reached(state, "stamp") : x < d && (history[x] ?? 0) > 0;
          return (
            <span key={x} className={`cs-wd ${on ? "on" : ""} ${isToday ? "today" : ""} ${x > d ? "future" : ""}`}>
              <em>{c.weekdays[i]}</em>
              <i ref={isToday ? stamp : undefined}>{on && <Check />}</i>
            </span>
          );
        })}
      </div>
      <p className={`cs-help ${reached(state, "week") ? "in" : ""}`}>{c.streakHelp}</p>
    </>
  );
}

const Check = () => <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10.5l3.2 3.2L15 6.8" fill="none" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" /></svg>;

/** The streak flame: a soft teardrop with a bright core, grey before it lights and an orange-pink-purple gradient after. */
function StreakFlame({ gray = false }: { gray?: boolean }) {
  const id = useRef(`csf${Math.random().toString(36).slice(2, 8)}`).current;
  return (
    <svg viewBox="0 0 120 140" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}o`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#ff8a3d" /><stop offset=".55" stopColor="#f2558f" /><stop offset="1" stopColor="#a855f7" />
        </linearGradient>
        <linearGradient id={`${id}i`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#ffe3b0" /><stop offset="1" stopColor="#ffb36b" />
        </linearGradient>
      </defs>
      <path d="M60 8 C76 30 104 52 104 88 A44 44 0 0 1 16 88 C16 66 28 52 36 44 C38 58 44 64 50 64 C48 44 52 24 60 8 Z"
        fill={gray ? "#5d6677" : `url(#${id}o)`} />
      <path d="M60 66 C70 78 80 88 80 102 A20 20 0 0 1 40 102 C40 90 50 78 60 66 Z" fill={gray ? "#7a8394" : `url(#${id}i)`} opacity={gray ? 0.7 : 1} />
    </svg>
  );
}

/** Embers that float up from the flame once it lights (a few, transform and opacity only). */
function Embers({ many }: { many: boolean }) {
  const n = many ? 14 : 8;
  return (
    <span className="cs-embers" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <i key={i} style={{ "--x": `${((i * 37) % 100) - 50}px`, "--d": `${(i * 137) % 900}ms`, "--s": `${0.6 + ((i * 53) % 50) / 100}`, "--c": FIRE[i % 3] } as CSSProperties} />
      ))}
    </span>
  );
}

// ---------- share ----------

function ShareButton({ text, disabled }: { text: string; disabled: boolean }) {
  const c = useC();
  const push = useToasts((s) => s.push);
  const busy = useRef(false);
  const share = async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      if (isNative()) {
        try { const { Share } = await import("@capacitor/share"); await Share.share({ title: "Barfi", text, url: PUBLIC_SITE }); return; }
        catch (e) { if (String((e as Error)?.message ?? e).toLowerCase().includes("cancel")) return; }
      } else if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        try { await navigator.share({ title: "Barfi", text, url: PUBLIC_SITE }); return; }
        catch (e) { if ((e as Error)?.name === "AbortError") return; }
      }
      try { await navigator.clipboard.writeText(`${text} ${PUBLIC_SITE}`); push({ kind: "text", text: c.shared, icon: "sparkles" }); } catch { /* no clipboard */ }
    } finally { busy.current = false; }
  };
  return (
    <button type="button" className="btn cs-share" onClick={() => void share()} disabled={disabled} aria-label={c.share} title={c.share}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4m0 0l-4 4m4-4l4 4M6 12v6.5A1.5 1.5 0 007.5 20h9a1.5 1.5 0 001.5-1.5V12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </button>
  );
}
