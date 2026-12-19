import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useStore, energyRefillsOf, gemsOf, plusOf, energyOf } from "../store";
import { LessonMood, Icon, Loading, sayCard, Speech, useT, useCourse, useLang, Art } from "../components/ui";
import { fd } from "../lib/text";
import { canRecognize, canSpeak } from "../lib/speech";
import { sfx } from "../lib/sound";
import { tier } from "../lib/haptics";
import { pathItems, doneChecker, examQuestions, findItem, type PathItem } from "../lib/path";
import { recordAnswer, sessionOutcome, startStats } from "../lib/session";
import { reviewQuestions } from "../lib/mistakes";
import { lessonExercises } from "../lib/curve";
import { comboHit, comboMiss, startCombo, celebrates, noticesBreak, type Combo } from "../lib/combo";
import { answerCost, canAnswer, LESSON_START_COST, msToFull, msToNext, winsEnergy, formatCountdown, MAX_ENERGY } from "../lib/energy";
import { itemById } from "../lib/shop";
import { checkPayConfigured, startCheckout, usePay, PAY_PRICES, type CheckoutProblem } from "../lib/pay";
import { arrangementCorrect, phrasesOf, wordsOf, type Phrase } from "../lib/exercises";
import { alternativeFor, listenOff, muteListening } from "../exercises/alternatives";
import type { Grade } from "../lib/srs";
import { buildPractice, type PracticeMode } from "../lib/practice";
import { guideFor, reviewGuide, type GuideView } from "../guides";
import { Interactive } from "../interactive";
import { ComboBlast, ComboMeter, ENERGY_LANDS_MS, type Blast } from "../components/Combo";
import { reducedMotion } from "../lib/fx";
import { useToasts } from "../components/Celebrate";
import { ContinueButton, EnergyLost, isExercise, type Step, type StepProps } from "../exercises/common";
import { QuestionStep } from "../exercises/Question";
import { PairsStep } from "../exercises/Pairs";
import { ArrangeStep } from "../exercises/Arrange";
import { ListenStep } from "../exercises/Listen";
import { SpeakStep } from "../exercises/Speak";
import { FlashStep } from "../exercises/Flash";
import { TraceStep } from "../exercises/Trace";
import { MeetLetter } from "../exercises/Meet";
import { CodeStep } from "../exercises/Code";
import { codeExercises, codeStage } from "../lib/codeExercises";
import { LessonComplete, type SessionResult } from "./LessonComplete";
import { runShareMoments } from "../share/milestones";
import { useBack } from "../lib/back";
import type { Course } from "../content";
import type { Lang } from "../content/schema";
import { Bidi } from "../components/Bidi";
import { CodeBlock } from "../components/CodeBlock";
import { hasRtl, isCodeExample } from "../lib/bidi";
import { useWarmNext } from "../lib/preload";
import { Barfi } from "../mascot";

export type Run = { type: "path"; itemId: string } | { type: "practice"; mode: PracticeMode };

function buildSteps(course: Course, it: PathItem, lang: Lang, mistakes: readonly string[]): Step[] {
  if (it.kind === "review") {
    const data = course.unitFiles[it.chapter].review;
    // Questions this unit's learner got wrong come first, newest mistake first.
    const again: Step[] = reviewQuestions(course, it.unit, mistakes).map(({ id, q }) => ({ kind: "question", q, id }));
    return [...again, { kind: "match", data }, { kind: "order", data }];
  }
  if (it.kind === "exam") return examQuestions(course, it).map(({ q, id }) => ({ kind: "question", q, id, exam: true }));
  const lesson = course.lessons[it.id];
  // A children's letter lesson opens straight on meeting its letter (the big letter, read aloud with its picture).
  const meets = lesson.sections.some((s) => !!s.letter);
  const steps: Step[] = meets ? [] : [{ kind: "intro", lesson }];
  if (lesson.concept.length) steps.push({ kind: "concept", lesson });
  lesson.sections.forEach((section) => steps.push({ kind: "section", section }));
  if (it.kind === "lesson" && it.index === 0 && course.id === "code") { const html = Interactive.diagram(it.chapter, lang); if (html) steps.push({ kind: "tryit", html, chapter: it.chapter }); }
  if (lesson.demo) { const html = Interactive.demo(lesson.demo, lang); if (html) steps.push({ kind: "tryit", html }); }
  // The exercises: word work early in the course, sentence and text work later (see lib/curve.ts).
  const exercises = lessonExercises(course, it.id, it.unit, it.index, { speech: canSpeak(), speaking: canRecognize() });
  // Coding lessons: tap the output, fill a token, build a line and a mini runner, gentler in a section's first units.
  const code: Step[] = course.id === "code" && it.kind === "lesson"
    ? codeExercises(it.id, lesson, codeStage(course.sections[it.section]?.units.indexOf(it.unit) ?? 0, it.section)).map((ex): Step => ({ kind: "code", ex }))
    : [];
  const mid = Math.ceil(exercises.length / 2);
  steps.push(...exercises.slice(0, mid), ...code, ...exercises.slice(mid));
  return steps;
}

/** English phrases near a lesson (its own first, then its neighbours), for asking a listening phrase another way. */
function phrasePool(course: Course, stepId: string): Phrase[] {
  const keys = Object.keys(course.lessons);
  const at = Math.max(0, keys.indexOf(stepId.split("#")[0]));
  const near = [at, at - 1, at + 1, at - 2, at + 2].filter((i) => i >= 0 && i < keys.length);
  return near.flatMap((i) => phrasesOf(course.lessons[keys[i]])).filter((p) => { const n = wordsOf(p.text).length; return n >= 1 && n <= 9; });
}

const newSessionId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

interface Props { run: Run; onExit(): void; onRestart(): void; onAskTeacher?(draft: string): void }

export function Session(props: Props) {
  const { course, failed, retry } = useCourse();
  if (!course) return <Loading screen failed={failed} onRetry={retry} />;
  return <SessionFor {...props} course={course} />;
}

function SessionFor({ run, onExit, onRestart, onAskTeacher, course }: Props & { course: Course }) {
  const t = useT(), lang = useLang();
  const store = useStore();
  const items = useMemo(() => pathItems(course), [course]);
  const practice = run.type === "practice";
  // Resolved once: a jump exam's list of skipped items must not change while it runs.
  const [it] = useState(() => run.type === "path" ? findItem(course, items, run.itemId, doneChecker(items, useStore.getState().completed)) : null);
  const [alreadyDone] = useState(() => !!it && useStore.getState().completed.includes(it.id));
  const altText = { writeIntro: t.altWrite, chooseIntro: t.altChoose };
  const [steps, setSteps] = useState<Step[]>(() => {
    const s = useStore.getState();
    const built = run.type === "practice" ? buildPractice(run.mode, course, s, new Date().toLocaleDateString("en-CA")) : it ? buildSteps(course, it, lang, s.mistakes ?? []) : [];
    // "I can't listen now" was pressed a few minutes ago: ask listening steps another way.
    return listenOff() ? built.map((st) => (st.kind === "listen" ? alternativeFor(st, phrasePool(course, st.id), altText) : st)) : built;
  });
  const cantListen = () => {
    muteListening();
    setSteps((all) => all.map((st, i) => (i >= pos && st.kind === "listen" ? alternativeFor(st, phrasePool(course, st.id), altText) : st)));
    toast({ kind: "text", icon: "speaker-off", text: t.listenOffFor });
  };
  const [pos, setPos] = useState(0);
  const stats = useRef(startStats(Date.now()));
  const combo = useRef<Combo>(startCombo());
  const [comboCount, setComboCount] = useState(0);
  const [broke, setBroke] = useState(0);
  const [blast, setBlast] = useState<Blast | null>(null);
  // Energy lives in the store (it regenerates over time); practice sessions and Barfi Super never spend it.
  const plus = useStore((s) => plusOf(s));
  // Read energy without a clock: the header counter ticks on its own (LiveEnergyCount), so the session and the
  // exercise on screen are not re-rendered every second.
  const storedEnergy = useStore((s) => s.energy);
  const free = practice || plus;
  const energy = free ? Infinity : energyOf({ energy: storedEnergy });
  const [lostEnergy, setLostEnergy] = useState(0);
  const [phase, setPhase] = useState<"play" | "empty" | "end">("play");
  const [quitting, setQuitting] = useState(false);
  // Android back during a lesson: ask whether to quit; a second press keeps learning.
  useBack(phase === "play", () => setQuitting((q) => !q));
  const [result, setResult] = useState<SessionResult | null>(null);
  const finished = useRef(false);
  const sessionId = useRef(newSessionId());
  const wrongs = useRef<string[]>([]);
  const toast = useToasts((s) => s.push);
  const guide: GuideView = !it || it.kind === "review" ? reviewGuide(lang) : guideFor(course, it.chapter, lang);
  const speech = !!course.speech;
  // The next card's pictures and text are prepared in the background (one card ahead).
  useWarmNext(steps[pos + 1], [guide.image]);
  // Combo bonus XP counts only on a first completion of a path item (see lib/rewards.ts).
  const bonusActive = !!it && !alreadyDone;

  const answer = (ok: boolean, step?: Step) => {
    if (step?.kind === "flash") { store.reviewed(step.id, ok); return; }
    const isQuestion = step?.kind === "question";
    const r = recordAnswer(stats.current, ok, { question: isQuestion && !practice, exam: (isQuestion && step.exam) || practice });
    stats.current = r.stats;
    // Tracing never costs energy: a child's miss only replays the demo (see exercises/Trace).
    const tracing = isQuestion && step.q.type === "trace";
    const cost = free ? 0 : answerCost(ok, { pairMatch: step?.kind === "match" || step?.kind === "pairs", tracing });
    const left = cost ? store.spendEnergy(cost) : energyOf(useStore.getState());
    if (ok) {
      const before = combo.current.bonus;
      const { combo: c } = comboHit(combo.current);
      combo.current = c;
      sfx.correct();
      // Combos stay quiet until 5 in a row; every 5 (5, 10, 15, ...) gets the full-screen celebration and +1 energy.
      if (celebrates(c.count)) {
        const bolt = !free && winsEnergy(c.count, left);
        setTimeout(() => sfx.combo(c.count), 120);
        if (bolt) {
          // The energy counter goes up when the flying bolt lands on it (at once with reduced motion).
          const lands = reducedMotion() ? 0 : ENERGY_LANDS_MS;
          setTimeout(() => useStore.getState().gainEnergy(1), lands);
          setTimeout(() => sfx.energy(), Math.max(0, lands - 120));
        }
        tier.medium();
        setBlast({ key: Date.now(), count: c.count, energy: bolt, bonus: bonusActive && c.bonus > before ? c.bonus - before : null });
      } else tier.light();
      setBroke(0);
    } else {
      const { combo: c, broke: b } = comboMiss(combo.current);
      combo.current = c;
      setBroke(b);
      sfx.wrong(); tier.wrong();
      if (noticesBreak(b)) setTimeout(() => sfx.comboBreak(), 260);
      if (isQuestion) {
        const q = step.q;
        const ans = q.type === "mcq" ? q.options[q.answer] : q.type === "tf" ? (q.answer ? t.true : t.false) : q.type === "fill" ? q.answer[0] : q.letter;
        wrongs.current.push(`${q.prompt} → ${ans}`);
      }
    }
    setComboCount(combo.current.count);
    setLostEnergy(ok ? 0 : cost);
    if (isQuestion && step.id) store.answered(step.id, ok, !step.retry);
    if (r.retry && isQuestion) setSteps((all) => [...all, { ...step, retry: true }]); // ask again at the end
  };
  /** Out of energy: the session pauses (nothing is lost) until energy comes back, a refill, or Plus. */
  const needsEnergy = (i: number) => i < steps.length && isExercise(steps[i]) && !canAnswer(useStore.getState().energy, Date.now(), free);
  const advance = () => {
    setBroke(0); setLostEnergy(0);
    if (pos + 1 < steps.length) {
      if (needsEnergy(pos + 1)) { sfx.lose(); setEmptyMid(false); return setPhase("empty"); }
      return setPos(pos + 1);
    }
    finish();
  };
  // Out of energy in the middle of a match or order step: when energy is back that step starts again.
  const [emptyMid, setEmptyMid] = useState(false);
  const [round, setRound] = useState(0);
  const outOfEnergy = useCallback(() => { sfx.lose(); tier.error(); setEmptyMid(true); setPhase("empty"); }, []);
  // Starting a lesson, review or exam costs LESSON_START_COST (practice and Barfi Super are free). Paid once, when the
  // session opens; with no energy the out-of-energy screen comes first and the start is paid when energy is back.
  const startPaid = useRef(false);
  const payStart = () => {
    if (startPaid.current || run.type !== "path" || !steps.length) return true;
    const st = useStore.getState();
    if (plusOf(st)) { startPaid.current = true; return true; }
    if (energyOf(st) < LESSON_START_COST) return false;
    startPaid.current = true;
    st.spendEnergy(LESSON_START_COST);
    return true;
  };
  // A session that opens on an exercise (exams, reviews) with no energy shows the out-of-energy screen first.
  useEffect(() => {
    if (!payStart() || (pos === 0 && needsEnergy(0))) { setEmptyMid(true); setPhase("empty"); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const resume = () => {
    if (!payStart() || (emptyMid && needsEnergy(pos))) return;
    setPhase("play");
    if (emptyMid) setRound((n) => n + 1);
    else if (pos + 1 < steps.length) setPos(pos + 1); else finish();
  };
  function finish() {
    if (finished.current) return; // a double tap on Continue must never finish twice
    finished.current = true;
    const s = stats.current;
    const accuracy = s.answered ? Math.round((s.correct / s.answered) * 100) : 100;
    const outcome = it ? sessionOutcome(it, s, { alreadyDone, unitLessons: course.units[it.unit].lessons }) : { passed: true, accuracy, earned: 0, extra: [] as string[] };
    const completedBefore = useStore.getState().completed;
    const summary = store.finishRun({
      sessionId: sessionId.current, kind: it ? it.kind : "practice", itemId: it?.id, course: course.id,
      passed: outcome.passed, correct: s.correct, answered: s.answered, mistakes: s.mistakes,
      maxCombo: combo.current.max, comboBonus: combo.current.bonus, extra: outcome.extra,
      words: it?.kind === "lesson" && course.id === "en" ? course.lessons[it.id]?.concept.length ?? 0 : 0,
      unitComplete: it?.kind === "exam" && outcome.passed,
    });
    if (outcome.passed) { sfx.win(); if (summary.goalHit) sfx.goal(); } else sfx.lose();
    if (summary.questsReady.length) setTimeout(() => toast({ kind: "quest" }), 1800);
    setResult({
      kind: it ? it.kind : "practice", passed: outcome.passed, accuracy: outcome.accuracy, secs: Math.round((Date.now() - s.started) / 1000),
      correct: s.correct, wrong: s.mistakes, answered: s.answered, energy: free ? null : energyOf(useStore.getState()), plus, maxCombo: combo.current.max, summary,
      shares: summary.duplicate ? [] : runShareMoments({ course, passed: outcome.passed, streakBefore: summary.streakBefore, streakAfter: summary.streakAfter,
        item: it, firstTime: summary.firstTime, completedBefore, completedAfter: useStore.getState().completed }),
    });
    setPhase("end");
  }

  if (!steps.length) return (
    <section className="end-screen">
      <Barfi className="end-mascot" state="correct" /><h1>{t.nothingDue} <Art name="party" /></h1>
      <div className="end-actions"><button className="btn primary wide" onClick={onExit}>{t.backHome}</button></div>
    </section>
  );

  if (phase === "empty") return <OutOfEnergy onResume={resume} onExit={onExit} />;
  if (phase === "end" && result) return <LessonComplete result={result} onExit={onExit} onAgain={onRestart}
    onAskTeacher={onAskTeacher && wrongs.current.length ? () => onAskTeacher(wrongs.current.slice(0, 3).join("\n")) : undefined} />;

  const step = steps[pos];
  const exam = it?.kind === "exam";
  const frame = (body: ReactNode, footer: ReactNode, opts?: { mood?: "good" | "bad" }) => (
    <div className={`session ${it?.kind ?? "practice"} ${opts?.mood ? `mood-${opts.mood}` : ""}`}>
      <header className="session-top">
        <button className="icon-btn" aria-label={t.quit} onClick={() => setQuitting(true)}><Icon name="close" /></button>
        <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={pos}>
          <span style={{ transform: `scaleX(${Math.max(0.02, pos / steps.length)})` }} className={comboCount >= 5 ? "hot" : ""} />
        </div>
        <ComboMeter count={comboCount} broke={broke} />
        {exam ? <span className="exam-count">{fd(pos + 1)}/{fd(steps.length)}</span>
          : practice ? null : <LiveEnergyCount plus={plus} label={t.energyLabel} />}
      </header>
      <div key={`${pos}-${round}`} className="session-body step-in"><LessonMood.Provider value={opts?.mood}>{body}</LessonMood.Provider></div>
      <footer className={`session-foot ${opts?.mood ?? ""}`}><EnergyLost.Provider value={lostEnergy}>{footer}</EnergyLost.Provider></footer>
      {quitting && (
        <div className="modal" onClick={() => setQuitting(false)}>
          <div className="modal-card" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <Barfi className="quit-barfi" state="wrong" /><h3>{t.quitTitle}</h3><p>{t.quitSub}</p>
            <button className="btn primary" autoFocus onClick={() => setQuitting(false)}>{t.keepLearning}</button>
            <button className="btn ghost danger" onClick={onExit}>{t.quit}</button>
          </div>
        </div>
      )}
    </div>
  );
  const cont = <ContinueButton onClick={advance} disabled={quitting} />;
  const common: StepProps = { frame, guide, speech, quitting, broke, onAnswer: (ok) => answer(ok, step), onNext: advance };
  // Flashcards: "again" brings the card back at the end of this session, as well as resetting its gap.
  const flashTotal = steps.filter((x) => x.kind === "flash").length;
  const flashIndex = steps.slice(0, pos + 1).filter((x) => x.kind === "flash").length;
  const onRate = (g: Grade) => {
    if (step.kind !== "flash") return;
    store.rated(step.id, g);
    if (g === 0) setSteps((all) => [...all, { ...step }]);
  };

  // The celebration sits outside the step, so moving to the next step never replays or cuts it.
  return <>{stepView()}<ComboBlast blast={blast} /></>;
  function stepView() {
  switch (step.kind) {
    case "intro":
      return frame(<><p className="kicker">{t.intro}</p><h1 className="step-title"><Bidi text={step.lesson.title} /></h1>
        <Speech image={guide.image} moment="lessonStart"><strong>{guide.name}</strong><Bidi text={step.lesson.lead} /></Speech></>, cont);
    case "concept":
      return frame(<><p className="kicker">{t.newWords}</p><h1 className="step-title"><Bidi text={step.lesson.title} /></h1>
        <div className="concepts grid2">{step.lesson.concept.map((c, i) => (
          <div key={c.term} className={`concept${speech ? " say-card" : ""}`} {...(speech ? sayCard(c.term, t.tapToListen) : {})} style={{ "--d": `${i * 70}ms` } as React.CSSProperties}><span className="emoji">{c.emoji}</span>
            <strong dir={speech ? "ltr" : undefined}>{speech ? c.term : <Bidi text={c.term} />}</strong><p><Bidi text={c.meaning} /></p></div>
        ))}</div></>, cont);
    case "section": {
      const s = step.section;
      if (s.letter) return <MeetLetter key={pos} section={s} frame={frame} guide={guide} footer={cont} />;
      return frame(<><h1 className="step-title"><Bidi text={s.title} /></h1>
        <Speech image={guide.image}><Bidi text={s.text} /></Speech>
        {!speech && isCodeExample(s.steps) && !s.phrases?.length ? (
          <div className="example code-example"><span className="label">{t.example}: <Bidi text={s.exampleTitle} /></span><CodeBlock lines={s.steps} label={`${t.example}: ${s.exampleTitle ?? ""}`} /></div>
        ) : (s.steps?.length || s.phrases?.length) ? (
          <div className="example"><span className="label">{t.example}: <Bidi text={s.exampleTitle} /></span>
            <ol>
              {s.steps?.map((x) => <li key={x} dir={hasRtl(x) ? "rtl" : "ltr"}><Bidi text={x} /></li>)}
              {s.phrases?.map((p) => <li key={p.text} className="en-line say-card" {...sayCard(p.text, t.tapToListen)}><span dir="ltr">{p.text}</span><small>{p.meaning}</small></li>)}
            </ol>
          </div>) : null}</>, cont);
    }
    case "tryit": return frame(<><p className="kicker">{t.tryIt}</p><TryIt html={step.html} chapter={step.chapter} lang={lang} /></>, cont);
    case "question": if (step.q.type === "trace") return <TraceStep key={`${pos}-${round}`} step={step} {...common} />;
      return <QuestionStep key={`${pos}-${round}`} step={step} {...common} />;
    case "match": return <PairsStep key={`${pos}-${round}`} {...common} kicker={step.data.title} title={t.matchTitle} pairs={step.data.pairs} done={step.data.intro} ltrLeft={speech} energy={energy} outOfEnergy={outOfEnergy} />;
    case "pairs": return <PairsStep key={`${pos}-${round}`} {...common} title={t.pairsTitle} kicker={t.newWords} pairs={step.pairs} ltrLeft={speech} energy={energy} outOfEnergy={outOfEnergy} />;
    case "order": return <ArrangeStep key={`${pos}-${round}`} {...common} kicker={t.orderTitle} source={step.data.orderTitle} hint={t.orderHint} tiles={step.data.order} need={step.data.order.length}
      answer={step.data.order} isRight={(c) => c.every((x, k) => x === step.data.order[k]) && c.length === step.data.order.length} retryUntilRight numbered ltr={speech} energy={energy} outOfEnergy={outOfEnergy} />;
    case "reorder": return <ArrangeStep key={`${pos}-${round}`} {...common} kicker={t.reorderTitle} hint={t.reorderHint} tiles={step.sentences} need={step.sentences.length}
      answer={step.sentences} isRight={(c) => c.length === step.sentences.length && c.every((x, k) => x === step.sentences[k])} numbered ltr={speech} energy={energy} outOfEnergy={outOfEnergy} />;
    case "arrange": return <ArrangeStep key={`${pos}-${round}`} {...common} kicker={t.arrangeTitle} source={step.phrase.meaning} hint={step.extra.length ? t.buildHint : t.orderHint} tiles={[...step.words, ...step.extra]} need={step.words.length}
      answer={step.words} isRight={(c) => arrangementCorrect(c, step.phrase.text)} ltr say={step.phrase.text} energy={energy} outOfEnergy={outOfEnergy} />;
    case "listen": return <ListenStep key={`${pos}-${round}`} {...common} phrase={step.phrase} onCantListen={cantListen} />;
    case "speak": return <SpeakStep key={`${pos}-${round}`} {...common} phrase={step.phrase} />;
    case "code": return <CodeStep key={`${pos}-${round}`} {...common} ex={step.ex} />;
    case "flash": return <FlashStep key={`${pos}-${round}`} {...common} id={step.id} front={step.front} back={step.back} english={step.english} onRate={onRate} index={flashIndex} total={flashTotal} />;
  }
  }
}

/** The current energy, re-read every second so regeneration shows up while the screen is open. */
function useEnergyTick() {
  const stored = useStore((s) => s.energy);
  const [now, setNow] = useState(() => Date.now());
  const full = energyOf({ energy: stored }, now) >= MAX_ENERGY;
  useEffect(() => {
    if (full) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [full]);
  return energyOf({ energy: stored }, Math.max(now, Date.now()));
}

function LiveEnergyCount({ plus, label }: { plus: boolean; label: string }) {
  return <EnergyCount energy={useEnergyTick()} plus={plus} label={label} />;
}

function EnergyCount({ energy, plus, label }: { energy: number; plus: boolean; label: string }) {
  const [anim, setAnim] = useState<"" | "lose" | "gain">(""), prev = useRef(energy);
  useEffect(() => {
    if (energy !== prev.current) { const kind = energy < prev.current ? "lose" : "gain"; setAnim(""); requestAnimationFrame(() => setAnim(kind)); }
    prev.current = energy;
  }, [energy]);
  return <span className={`energy ${anim} ${plus ? "plus" : ""}`} title={label}><Icon name="bolt" /><span className="sr-only">{label}: </span>
    <span key={plus ? "inf" : energy} className="energy-num">{plus ? "∞" : fd(energy)}</span></span>;
}

/** Out of energy: wait (live countdown), use a stored refill, refill with gems, or get Barfi Super. */
export function OutOfEnergy({ onResume, onExit, preview }: { onResume(): void; onExit(): void; preview?: { configured: boolean } }) {
  const t = useT(), store = useStore();
  const toast = useToasts((s) => s.push);
  useBack(!preview, onExit);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);
  const configured = usePay((p) => p.configured);
  const busy = usePay((p) => p.busy);
  const [problem, setProblem] = useState<CheckoutProblem | "gems" | null>(null);
  useEffect(() => { if (!preview) void checkPayConfigured(); }, [preview]);
  const energy = energyOf(store, now);
  const ready = energy > 0 || plusOf(store, now);
  const refills = energyRefillsOf(store);
  const price = itemById("energy-refill")!.price;
  const gems = gemsOf(store);
  const showPlus = preview ? preview.configured : configured === true;
  const refilled = () => { sfx.energy(); toast({ kind: "text", icon: "bolt", text: t.refillUsed }); onResume(); };
  return (
    <section className="end-screen energy-empty">
      <Barfi className="end-mascot" state="sleepy" />
      <div className="energy-meter" aria-hidden="true"><Icon name="bolt" /><span>{fd(energy)}/{fd(MAX_ENERGY)}</span></div>
      <h1>{t.outOfEnergy}</h1><p>{t.outOfEnergySub}</p>
      <p className="energy-countdown" role="timer" aria-live="off">
        <span>{t.nextEnergyIn(fd(formatCountdown(msToNext(store.energy, now))))}</span>
        <small>{t.fullEnergyIn(fd(formatCountdown(msToFull(store.energy, now))))}</small>
      </p>
      {problem && <p className="backup-note bad" role="status">{problem === "gems" ? t.buyProblems.gems : t.payProblems[problem]}</p>}
      <div className="end-actions">
        {ready && <button className="btn primary wide" onClick={onResume}>{t.continue}</button>}
        {!ready && refills > 0 && <button className="btn primary wide" onClick={() => { if (store.useEnergyRefill()) refilled(); }}><Art name="bolt" className="art-lead" />{t.useRefill(fd(refills))}</button>}
        {!ready && refills === 0 && <button className="btn primary wide buy-refill" onClick={() => {
          const p = store.buyEnergyRefill();
          if (p === "gems") { setProblem("gems"); sfx.wrong(); return; }
          if (!p) refilled();
        }}><Icon name="gem" /> {t.refillForGems(fd(price))} <small className="have">({fd(gems)})</small></button>}
        {!ready && showPlus && <button className="btn wide plus-btn" disabled={busy !== null} onClick={async () => {
          setProblem(null);
          const p = await startCheckout("plus30");
          if (p) setProblem(p);
        }}><span className="plus-badge">{t.plusName}</span> {t.plusUnlimited} · {t.afn(fd(PAY_PRICES.plus30))}</button>}
        <button className="btn ghost wide" onClick={onExit}>{t.backHome}</button>
      </div>
    </section>
  );
}

function TryIt({ html, chapter, lang }: { html: string; chapter?: string; lang: Lang }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (ref.current) Interactive.bind(ref.current, chapter, lang); }, [html, chapter, lang]);
  // The demos are built from our own content files, never from user input.
  return <div className="try-it" ref={ref} dangerouslySetInnerHTML={{ __html: html }} />;
}
