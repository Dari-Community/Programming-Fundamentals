import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useStore, heartRefillsOf } from "../store";
import { Icon, Loading, SayButton, Speech, useT, useCourse, useLang, mascotImg } from "../components/ui";
import { fd } from "../lib/text";
import { canRecognize, canSpeak } from "../lib/speech";
import { sfx } from "../lib/sound";
import { haptic } from "../lib/haptics";
import { pathItems, doneChecker, examQuestions, findItem, type PathItem } from "../lib/path";
import { outOfHearts, recordAnswer, regainHeart, sessionOutcome, startStats } from "../lib/session";
import { questionId, reviewQuestions } from "../lib/mistakes";
import { comboHit, comboMiss, startCombo, winsHeart, celebrates, celebrationLevel, noticesBreak, EXTRA_HEARTS_CAP, type Combo } from "../lib/combo";
import { deriveExercises, arrangementCorrect } from "../lib/exercises";
import { buildPractice, type PracticeMode } from "../lib/practice";
import { heartsFor } from "../lib/config";
import { guideFor, reviewGuide, type GuideView } from "../guides";
import { Interactive } from "../interactive";
import { ComboBlast, ComboMeter, HEART_LANDS_MS, type Blast } from "../components/Combo";
import { reducedMotion } from "../lib/fx";
import { useToasts } from "../components/Celebrate";
import { ContinueButton, HeartLost, type Step, type StepProps } from "../exercises/common";
import { QuestionStep } from "../exercises/Question";
import { PairsStep } from "../exercises/Pairs";
import { ArrangeStep } from "../exercises/Arrange";
import { ListenStep } from "../exercises/Listen";
import { SpeakStep } from "../exercises/Speak";
import { FlashStep } from "../exercises/Flash";
import { LessonComplete, type SessionResult } from "./LessonComplete";
import type { Course } from "../content";
import type { Lang } from "../content/schema";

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
  const steps: Step[] = [{ kind: "intro", lesson }];
  if (lesson.concept.length) steps.push({ kind: "concept", lesson });
  lesson.sections.forEach((section) => steps.push({ kind: "section", section }));
  if (it.kind === "lesson" && it.index === 0 && course.id === "code") { const html = Interactive.diagram(it.chapter, lang); if (html) steps.push({ kind: "tryit", html, chapter: it.chapter }); }
  if (lesson.demo) { const html = Interactive.demo(lesson.demo, lang); if (html) steps.push({ kind: "tryit", html }); }
  if (lesson.challenge) steps.push({ kind: "question", q: lesson.challenge, id: questionId(it.id, "c") });
  // Extra exercises made from this lesson's own concepts and phrases (see lib/exercises.ts).
  const derived = deriveExercises(it.id, lesson, { english: !!course.speech, speech: canSpeak(), speaking: canRecognize() });
  const pairs = derived.find((d) => d.kind === "pairs");
  if (pairs) steps.push(pairs);
  const practice: Step[] = lesson.practice.map((q, i) => ({ kind: "question", q, id: questionId(it.id, i) }));
  const half = Math.ceil(practice.length / 2);
  steps.push(...practice.slice(0, half));
  for (const d of derived) if (d.kind === "arrange" || d.kind === "listen") steps.push(d);
  steps.push(...practice.slice(half));
  for (const d of derived) if (d.kind === "speak") steps.push(d);
  return steps;
}

const newSessionId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

interface Props { run: Run; onExit(): void; onRestart(): void; onAskTeacher?(draft: string): void }

export function Session(props: Props) {
  const { course, failed, retry } = useCourse();
  if (!course) return <Loading failed={failed} onRetry={retry} />;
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
  const [steps, setSteps] = useState<Step[]>(() => {
    const s = useStore.getState();
    if (run.type === "practice") return buildPractice(run.mode, course, s, new Date().toLocaleDateString("en-CA"));
    return it ? buildSteps(course, it, lang, s.mistakes ?? []) : [];
  });
  const maxHearts = heartsFor(course.id);
  const [pos, setPos] = useState(0);
  const stats = useRef(startStats(Date.now(), maxHearts));
  const combo = useRef<Combo>(startCombo());
  const [comboCount, setComboCount] = useState(0);
  const [broke, setBroke] = useState(0);
  const [blast, setBlast] = useState<Blast | null>(null);
  const heartTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(heartTimer.current), []);
  const [hearts, setHearts] = useState(maxHearts);
  const [lostHeart, setLostHeart] = useState(false);
  const [phase, setPhase] = useState<"play" | "dead" | "end">("play");
  const [quitting, setQuitting] = useState(false);
  const [result, setResult] = useState<SessionResult | null>(null);
  const finished = useRef(false);
  const sessionId = useRef(newSessionId());
  const wrongs = useRef<string[]>([]);
  const toast = useToasts((s) => s.push);
  const guide: GuideView = !it || it.kind === "review" ? reviewGuide(lang) : guideFor(course, it.chapter, lang);
  const speech = !!course.speech;
  // Combo bonus XP counts only on a first completion of a path item (see lib/rewards.ts).
  const bonusActive = !!it && !alreadyDone;

  const answer = (ok: boolean, step?: Step) => {
    if (step?.kind === "flash") { store.reviewed(step.id, ok); return; }
    const isQuestion = step?.kind === "question";
    const heartsBefore = stats.current.hearts;
    const r = recordAnswer(stats.current, ok, { question: isQuestion && !practice, exam: (isQuestion && step.exam) || practice });
    stats.current = r.stats;
    let heartLater = false;
    if (ok) {
      const before = combo.current.bonus;
      const { combo: c } = comboHit(combo.current);
      combo.current = c;
      sfx.correct();
      // Combos stay quiet until 5 in a row; every 5 (5, 10, 15, ...) gets the full-screen celebration.
      if (celebrates(c.count)) {
        const heart = !practice && winsHeart(c.count, stats.current.hearts, maxHearts);
        if (heart) { stats.current = regainHeart(stats.current, maxHearts + EXTRA_HEARTS_CAP); heartLater = !reducedMotion(); }
        setTimeout(() => sfx.combo(c.count), 120);
        if (heart) setTimeout(() => sfx.heart(), HEART_LANDS_MS - 120);
        haptic.combo(3 + celebrationLevel(c.count));
        setBlast({ key: Date.now(), count: c.count, heart, bonus: bonusActive && c.bonus > before ? c.bonus - before : null });
      } else haptic.correct();
      setBroke(0);
    } else {
      const { combo: c, broke: b } = comboMiss(combo.current);
      combo.current = c;
      setBroke(b);
      sfx.wrong(); haptic.wrong();
      if (noticesBreak(b)) setTimeout(() => sfx.comboBreak(), 260);
      if (isQuestion) {
        const q = step.q;
        const ans = q.type === "mcq" ? q.options[q.answer] : q.type === "tf" ? (q.answer ? t.true : t.false) : q.answer[0];
        wrongs.current.push(`${q.prompt} → ${ans}`);
      }
    }
    setComboCount(combo.current.count);
    setLostHeart(stats.current.hearts < heartsBefore);
    clearTimeout(heartTimer.current);
    // A heart won by a combo shows on the counter when the flying heart lands there.
    if (heartLater) { setHearts(heartsBefore); heartTimer.current = setTimeout(() => setHearts(stats.current.hearts), HEART_LANDS_MS); }
    else setHearts(stats.current.hearts);
    if (isQuestion && step.id) store.answered(step.id, ok, !step.retry);
    if (r.retry && isQuestion) setSteps((all) => [...all, { ...step, retry: true }]); // ask again at the end, like Duolingo
  };
  const advance = () => {
    setBroke(0); setLostHeart(false);
    if (!practice && outOfHearts(stats.current)) { sfx.lose(); setDeadMid(false); return setPhase("dead"); }
    if (pos + 1 < steps.length) return setPos(pos + 1);
    finish();
  };
  // Out of hearts in the middle of a match or order step: after a refill that step starts again.
  const [deadMid, setDeadMid] = useState(false);
  const [round, setRound] = useState(0);
  const dead = useCallback(() => { sfx.lose(); setDeadMid(true); setPhase("dead"); }, []);
  function finish() {
    if (finished.current) return; // a double tap on Continue must never finish twice
    finished.current = true;
    const s = stats.current;
    const accuracy = s.answered ? Math.round((s.correct / s.answered) * 100) : 100;
    const outcome = it ? sessionOutcome(it, s, { alreadyDone, unitLessons: course.units[it.unit].lessons }) : { passed: true, accuracy, earned: 0, extra: [] as string[] };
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
      correct: s.correct, wrong: s.mistakes, answered: s.answered, hearts: s.hearts, maxHearts: practice ? 0 : maxHearts, maxCombo: combo.current.max, summary,
    });
    setPhase("end");
  }

  if (!steps.length) return (
    <section className="end-screen">
      <img className="end-mascot" src={mascotImg("think")} alt="" /><h1>{t.nothingDue}</h1>
      <div className="end-actions"><button className="btn primary wide" onClick={onExit}>{t.backHome}</button></div>
    </section>
  );

  if (phase === "dead") {
    const refills = heartRefillsOf(store);
    return (
      <section className="end-screen">
        <img className="end-mascot" src={mascotImg("think")} alt="" />
        <div className="hearts-empty" aria-hidden="true">{Array.from({ length: maxHearts }, (_, i) => <span key={i} style={{ "--i": i } as React.CSSProperties}><Icon name="heart" /></span>)}</div>
        <h1>{t.outOfHearts}</h1><p>{t.outOfHeartsSub}</p><p className="hint-line">❤️ {t.heartRegainHint}</p>
        <div className="end-actions">
          {refills > 0 && <button className="btn primary wide" onClick={() => {
            if (!store.spendHeartRefill()) return;
            stats.current = regainHeart(stats.current, maxHearts, maxHearts);
            setHearts(stats.current.hearts); sfx.heart(); toast({ kind: "text", icon: "❤️", text: t.refillUsed });
            setPhase("play");
            if (deadMid) setRound((n) => n + 1);
            else if (pos + 1 < steps.length) setPos(pos + 1); else finish();
          }}>❤️‍🩹 {t.useRefill(fd(refills))}</button>}
          <button className={`btn wide ${refills > 0 ? "ghost" : "primary"}`} onClick={onRestart}>{t.tryAgain}</button>
          <button className="btn ghost wide" onClick={onExit}>{t.backHome}</button>
        </div>
      </section>
    );
  }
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
          : practice ? null : <HeartCount hearts={hearts} label={t.heartsLabel} />}
      </header>
      <div key={`${pos}-${round}`} className="session-body step-in">{body}</div>
      <footer className={`session-foot ${opts?.mood ?? ""}`}><HeartLost.Provider value={lostHeart}>{footer}</HeartLost.Provider></footer>
      {quitting && (
        <div className="modal" onClick={() => setQuitting(false)}>
          <div className="modal-card" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <img src={mascotImg("think")} alt="" /><h3>{t.quitTitle}</h3><p>{t.quitSub}</p>
            <button className="btn primary" autoFocus onClick={() => setQuitting(false)}>{t.keepLearning}</button>
            <button className="btn ghost danger" onClick={onExit}>{t.quit}</button>
          </div>
        </div>
      )}
    </div>
  );
  const cont = <ContinueButton onClick={advance} disabled={quitting} />;
  const common: StepProps = { frame, guide, speech, quitting, broke, onAnswer: (ok) => answer(ok, step), onNext: advance };

  // The celebration sits outside the step, so moving to the next step never replays or cuts it.
  return <>{stepView()}<ComboBlast blast={blast} /></>;
  function stepView() {
  switch (step.kind) {
    case "intro":
      return frame(<><p className="kicker">{t.intro}</p><h1 className="step-title">{step.lesson.title}</h1>
        <Speech image={guide.image}><strong>{guide.name}</strong>{step.lesson.lead}</Speech></>, cont);
    case "concept":
      return frame(<><p className="kicker">{t.newWords}</p><h1 className="step-title">{step.lesson.title}</h1>
        <div className="concepts">{step.lesson.concept.map((c, i) => (
          <div key={c.term} className="concept" style={{ "--d": `${i * 70}ms` } as React.CSSProperties}><span className="emoji">{c.emoji}</span>
            <strong dir={speech ? "ltr" : undefined}>{c.term}{speech && <SayButton text={c.term} />}</strong><p>{c.meaning}</p></div>
        ))}</div></>, cont);
    case "section": {
      const s = step.section;
      return frame(<><h1 className="step-title">{s.title}</h1>
        <Speech image={guide.image}>{s.text}</Speech>
        {(s.steps?.length || s.phrases?.length) ? (
          <div className="example"><span className="label">{t.example}: {s.exampleTitle}</span>
            <ol>
              {s.steps?.map((x) => <li key={x} dir="auto">{x}</li>)}
              {s.phrases?.map((p) => <li key={p.text} className="en-line"><span dir="ltr"><SayButton text={p.text} />{p.text}</span><small>{p.meaning}</small></li>)}
            </ol>
          </div>) : null}</>, cont);
    }
    case "tryit": return frame(<><p className="kicker">{t.tryIt}</p><TryIt html={step.html} chapter={step.chapter} lang={lang} /></>, cont);
    case "question": return <QuestionStep key={`${pos}-${round}`} step={step} {...common} />;
    case "match": return <PairsStep key={`${pos}-${round}`} {...common} kicker={step.data.title} title={t.matchTitle} pairs={step.data.pairs} done={step.data.intro} ltrLeft={speech} hearts={hearts} outOfHearts={dead} />;
    case "pairs": return <PairsStep key={`${pos}-${round}`} {...common} title={t.pairsTitle} kicker={t.newWords} pairs={step.pairs} ltrLeft={speech} hearts={hearts} outOfHearts={dead} />;
    case "order": return <ArrangeStep key={`${pos}-${round}`} {...common} kicker={t.orderTitle} title={step.data.orderTitle} hint={t.orderHint} tiles={step.data.order} need={step.data.order.length}
      answer={step.data.order} isRight={(c) => c.every((x, k) => x === step.data.order[k]) && c.length === step.data.order.length} retryUntilRight numbered ltr={speech} hearts={hearts} outOfHearts={dead} />;
    case "arrange": return <ArrangeStep key={`${pos}-${round}`} {...common} kicker={t.arrangeTitle} title={step.phrase.meaning} hint={t.orderHint} tiles={[...step.words, ...step.extra]} need={step.words.length}
      answer={step.words} isRight={(c) => arrangementCorrect(c, step.phrase.text)} ltr say={step.phrase.text} hearts={hearts} outOfHearts={dead} />;
    case "listen": return <ListenStep key={`${pos}-${round}`} {...common} phrase={step.phrase} />;
    case "speak": return <SpeakStep key={`${pos}-${round}`} {...common} phrase={step.phrase} />;
    case "flash": return <FlashStep key={`${pos}-${round}`} {...common} front={step.front} back={step.back} english={step.english} />;
  }
  }
}

function HeartCount({ hearts, label }: { hearts: number; label: string }) {
  const [anim, setAnim] = useState<"" | "lose" | "gain">(""), prev = useRef(hearts);
  useEffect(() => {
    if (hearts !== prev.current) { const kind = hearts < prev.current ? "lose" : "gain"; setAnim(""); requestAnimationFrame(() => setAnim(kind)); }
    prev.current = hearts;
  }, [hearts]);
  return <span className={`hearts ${anim}`} title={label}><Icon name="heart" /><span className="sr-only">{label}: </span><span key={hearts} className="hearts-num">{fd(hearts)}</span></span>;
}

function TryIt({ html, chapter, lang }: { html: string; chapter?: string; lang: Lang }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (ref.current) Interactive.bind(ref.current, chapter, lang); }, [html, chapter, lang]);
  // The demos are built from our own content files, never from user input.
  return <div className="try-it" ref={ref} dangerouslySetInnerHTML={{ __html: html }} />;
}
