import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useStore } from "../store";
import { Icon, GoalRing, Loading, SayButton, Speech, useT, useCourse, useLang, mascotImg } from "../components/ui";
import { fd, pick, shuffle } from "../lib/text";
import { grade } from "../lib/grading";
import { say } from "../lib/speech";
import { sfx } from "../lib/sound";
import { pathItems, type PathItem } from "../lib/path";
import { outOfHearts, recordAnswer, sessionOutcome, startStats } from "../lib/session";
import { questionId, reviewQuestions } from "../lib/mistakes";
import { guideFor, reviewGuide, type GuideView } from "../guides";
import { Interactive } from "../interactive";
import type { Course } from "../content";
import type { Lang, Lesson, Question, UnitFile } from "../content/schema";

type Step =
  | { kind: "intro" | "concept"; lesson: Lesson }
  | { kind: "section"; section: Lesson["sections"][number] }
  | { kind: "tryit"; html: string; chapter?: string }
  | { kind: "question"; q: Question; id?: string; exam?: boolean; retry?: boolean }
  | { kind: "match" | "order"; data: UnitFile["review"] };

function buildSteps(course: Course, it: PathItem, lang: Lang, mistakes: readonly string[]): Step[] {
  if (it.kind === "review") {
    const data = course.unitFiles[it.chapter].review;
    // Questions this unit's learner got wrong come first, newest mistake first.
    const again: Step[] = reviewQuestions(course, it.unit, mistakes).map(({ id, q }) => ({ kind: "question", q, id }));
    return [...again, { kind: "match", data }, { kind: "order", data }];
  }
  if (it.kind === "exam") return course.unitFiles[it.chapter].exam.map((q, i) => ({ kind: "question", q, id: questionId(it.id, i), exam: true }));
  const lesson = course.lessons[it.id];
  const steps: Step[] = [{ kind: "intro", lesson }];
  if (lesson.concept.length) steps.push({ kind: "concept", lesson });
  lesson.sections.forEach((section) => steps.push({ kind: "section", section }));
  if (it.kind === "lesson" && it.index === 0 && course.id === "code") { const html = Interactive.diagram(it.chapter, lang); if (html) steps.push({ kind: "tryit", html, chapter: it.chapter }); }
  if (lesson.demo) { const html = Interactive.demo(lesson.demo, lang); if (html) steps.push({ kind: "tryit", html }); }
  if (lesson.challenge) steps.push({ kind: "question", q: lesson.challenge, id: questionId(it.id, "c") });
  lesson.practice.forEach((q, i) => steps.push({ kind: "question", q, id: questionId(it.id, i) }));
  return steps;
}

interface Props { itemId: string; onExit(): void; onRestart(id: string): void }
interface Result { passed: boolean; earned: number; accuracy: number; secs: number; goalHit: boolean; usedFreeze: boolean }

export function Session(props: Props) {
  const { course, failed, retry } = useCourse();
  if (!course) return <Loading failed={failed} onRetry={retry} />;
  return <SessionFor {...props} course={course} />;
}

function SessionFor({ itemId, onExit, onRestart, course }: Props & { course: Course }) {
  const t = useT(), lang = useLang();
  const store = useStore();
  const items = useMemo(() => pathItems(course), [course]);
  const it = items.find((x) => x.id === itemId)!;
  const [steps, setSteps] = useState(() => buildSteps(course, it, lang, useStore.getState().mistakes ?? []));
  const [pos, setPos] = useState(0);
  const stats = useRef(startStats());
  const [hearts, setHearts] = useState(stats.current.hearts);
  const [phase, setPhase] = useState<"play" | "dead" | "end">("play");
  const [quitting, setQuitting] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const guide: GuideView = it.kind === "review" ? reviewGuide(lang) : guideFor(course, it.chapter, lang);
  const speech = !!course.speech;

  const answer = (ok: boolean, step?: Step) => {
    const isQuestion = step?.kind === "question";
    const r = recordAnswer(stats.current, ok, { question: isQuestion, exam: isQuestion && step.exam });
    stats.current = r.stats;
    setHearts(r.stats.hearts);
    if (ok) sfx.correct(); else sfx.wrong();
    if (isQuestion && step.id) store.answered(step.id, ok, !step.retry);
    if (r.retry && isQuestion) setSteps((all) => [...all, { ...step, retry: true }]); // ask again at the end, like Duolingo
  };
  const advance = () => {
    if (outOfHearts(stats.current)) { sfx.lose(); return setPhase("dead"); }
    if (pos + 1 < steps.length) return setPos(pos + 1);
    finish();
  };
  function finish() {
    const s = stats.current;
    const { passed, accuracy, earned, extra } = sessionOutcome(it, s, { alreadyDone: store.completed.includes(it.id), unitLessons: course.units[it.unit].lessons });
    const { goalHit, usedFreeze } = passed ? store.complete(it.id, earned, extra) : { goalHit: false, usedFreeze: false };
    if (passed) { sfx.win(); if (goalHit) sfx.goal(); } else sfx.lose();
    setResult({ passed, earned, accuracy, secs: Math.round((Date.now() - s.started) / 1000), goalHit, usedFreeze });
    setPhase("end");
  }

  if (phase === "dead") return (
    <section className="end-screen">
      <img className="end-mascot" src={mascotImg("think")} alt="" />
      <h1>{t.outOfHearts}</h1><p>{t.outOfHeartsSub}</p>
      <div className="end-actions">
        <button className="btn primary wide" onClick={() => onRestart(it.id)}>{t.tryAgain}</button>
        <button className="btn ghost wide" onClick={onExit}>{t.backHome}</button>
      </div>
    </section>
  );
  if (phase === "end" && result) return <EndScreen it={it} result={result} correct={stats.current.correct} answered={stats.current.answered} onExit={onExit} onAgain={() => onRestart(it.id)} />;

  const step = steps[pos];
  const exam = it.kind === "exam";
  const frame = (body: ReactNode, footer: ReactNode) => (
    <div className={`session ${it.kind}`}>
      <header className="session-top">
        <button className="icon-btn" aria-label={t.quit} onClick={() => setQuitting(true)}><Icon name="close" /></button>
        <div className="progress"><span style={{ width: `${Math.round((pos / steps.length) * 100)}%` }} /></div>
        {exam ? <span className="exam-count">{fd(pos + 1)}/{fd(steps.length)}</span>
          : <HeartCount hearts={hearts} label={t.heartsLabel} />}
      </header>
      <div className="session-body">{body}</div>
      <footer className="session-foot">{footer}</footer>
      {quitting && (
        <div className="modal" onClick={() => setQuitting(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <img src={mascotImg("think")} alt="" /><h3>{t.quitTitle}</h3><p>{t.quitSub}</p>
            <button className="btn primary" autoFocus onClick={() => setQuitting(false)}>{t.keepLearning}</button>
            <button className="btn ghost danger" onClick={onExit}>{t.quit}</button>
          </div>
        </div>
      )}
    </div>
  );
  const cont = <ContinueButton onClick={advance} disabled={quitting} />;
  const common = { frame, guide, speech, quitting };

  switch (step.kind) {
    case "intro":
      return frame(<><p className="kicker">{t.intro}</p><h1 className="step-title">{step.lesson.title}</h1>
        <Speech image={guide.image}><strong>{guide.name}</strong>{step.lesson.lead}</Speech></>, cont);
    case "concept":
      return frame(<><p className="kicker">{t.newWords}</p><h1 className="step-title">{step.lesson.title}</h1>
        <div className="concepts">{step.lesson.concept.map((c) => (
          <div key={c.term} className="concept"><span className="emoji">{c.emoji}</span>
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
    case "question": return <QuestionStep key={pos} step={step} {...common} onAnswer={(ok) => answer(ok, step)} onNext={advance} />;
    case "match": return <MatchStep key={pos} data={step.data} {...common} onAnswer={(ok) => answer(ok)} onNext={advance} outOfHearts={() => { sfx.lose(); setPhase("dead"); }} hearts={hearts} />;
    case "order": return <OrderStep key={pos} data={step.data} {...common} onAnswer={(ok) => answer(ok)} onNext={advance} hearts={hearts} outOfHearts={() => { sfx.lose(); setPhase("dead"); }} />;
  }
}

function HeartCount({ hearts, label }: { hearts: number; label: string }) {
  const [shake, setShake] = useState(false), prev = useRef(hearts);
  useEffect(() => { if (hearts < prev.current) { setShake(false); requestAnimationFrame(() => setShake(true)); } prev.current = hearts; }, [hearts]);
  return <span className={`hearts ${shake ? "shake" : ""}`} title={label}><Icon name="heart" /><span className="sr-only">{label}: </span>{fd(hearts)}</span>;
}

function ContinueButton({ onClick, disabled, danger = false }: { onClick(): void; disabled?: boolean; danger?: boolean }) {
  const t = useT();
  useEnter(onClick, !disabled);
  return <button className={`btn wide ${danger ? "danger" : "primary"}`} autoFocus onClick={onClick}>{t.continue}</button>;
}

function useEnter(fn: () => void, active = true) {
  const ref = useRef(fn); ref.current = fn;
  useEffect(() => {
    if (!active) return;
    const h = (e: KeyboardEvent) => { if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); ref.current(); } };
    const id = setTimeout(() => window.addEventListener("keydown", h), 0);
    return () => { clearTimeout(id); window.removeEventListener("keydown", h); };
  }, [active]);
}

function Feedback({ ok, message, hint, almost, onNext }: { ok: boolean; message?: ReactNode; hint?: string; almost?: string; onNext(): void }) {
  const t = useT();
  const [praise] = useState(() => pick(t.correct));
  return (
    <div className={`session-foot-inner ${ok ? "good" : "bad"}`}>
      <div className="fb" role="status" aria-live="polite">
        <span className="fb-ic"><Icon name={ok ? "check" : "close"} /></span>
        <div><strong>{ok ? (almost ? t.almostTitle : praise) : t.wrongTitle}</strong>
          {ok && almost && <p className="almost">{t.almostHint} <b dir="auto">{almost}</b></p>}
          {ok ? (message ? <p>{message}</p> : null) : <><p className="ans" dir="auto">{message}</p><p>{hint || t.wrongHint}</p></>}</div>
      </div>
      <ContinueButton onClick={onNext} danger={!ok} />
    </div>
  );
}

interface StepProps {
  frame(body: ReactNode, footer: ReactNode): ReactNode;
  guide: GuideView; speech: boolean; quitting: boolean;
  onAnswer(ok: boolean): void; onNext(): void;
}

function QuestionStep({ step, frame, guide, onAnswer, onNext }: StepProps & { step: Extract<Step, { kind: "question" }> }) {
  const t = useT();
  const q = step.q;
  const [value, setValue] = useState<string | null>(null);
  const [ok, setOk] = useState<boolean | null>(null);
  const [almost, setAlmost] = useState(false);
  useEffect(() => { if (q.speak) { const id = setTimeout(() => say(q.speak!), 250); return () => clearTimeout(id); } }, [q.speak]);
  const check = () => { if (value === null || ok !== null || (q.type === "fill" && !value.trim())) return; const r = grade(q, value); setOk(r.correct); setAlmost(r.almost); onAnswer(r.correct); };
  useEnter(check, ok === null);
  useEffect(() => {
    if (q.type !== "mcq" || ok !== null) return;
    const h = (e: KeyboardEvent) => { const n = Number(e.key); if (n >= 1 && n <= q.options.length) setValue(String(n - 1)); };
    window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h);
  }, [q, ok]);
  const heading = q.type === "tf" ? t.trueOrFalse : q.type === "fill" ? t.fillBlank : t.chooseAnswer;
  const answerText = q.type === "mcq" ? q.options[q.answer] : q.type === "tf" ? (q.answer ? t.true : t.false) : q.answer[0];
  const cls = (v: string) => `choice ${value === v ? "selected" : ""} ${ok !== null && value === v ? (ok ? "right" : "wrong") : ""}`;
  let control: ReactNode;
  if (q.type === "mcq") control = <div className="choices">{q.options.map((o, i) => <button key={i} className={cls(String(i))} aria-pressed={value === String(i)} disabled={ok !== null} onClick={() => setValue(String(i))}><span className="key">{fd(i + 1)}</span><span dir="auto">{o}</span></button>)}</div>;
  else if (q.type === "tf") control = <div className="choices tf">
    <button className={cls("true")} disabled={ok !== null} onClick={() => setValue("true")}><span className="tf-ic ok"><Icon name="check" /></span>{t.true}</button>
    <button className={cls("false")} disabled={ok !== null} onClick={() => setValue("false")}><span className="tf-ic no"><Icon name="close" /></span>{t.false}</button></div>;
  else control = <input className={`answer-input ${ok === null ? "" : ok ? "right" : "wrong"}`} aria-label={t.typeAnswer} type="text" autoComplete="off" autoFocus dir="auto" placeholder={t.typeAnswer} disabled={ok !== null} value={value ?? ""} onChange={(e) => setValue(e.target.value)} />;
  return frame(
    <><p className="kicker">{heading}</p>
      <Speech image={step.exam ? mascotImg("wave") : guide.image}>
        {q.speak && <SayButton text={q.speak} big />}
        {q.intro && <small>{q.intro}</small>}<strong className="q">{q.prompt}</strong>
      </Speech>{control}</>,
    ok === null ? <button className="btn primary wide" disabled={value === null || (q.type === "fill" && !value.trim())} onClick={check}>{t.check}</button>
      : <Feedback ok={ok} message={ok ? q.success : answerText} hint={ok ? undefined : q.retry} almost={almost ? answerText : undefined} onNext={onNext} />,
  );
}

function MatchStep({ data, frame, onAnswer, onNext, hearts, outOfHearts }: StepProps & { data: UnitFile["review"]; hearts: number; outOfHearts(): void }) {
  const t = useT();
  const [left] = useState(() => shuffle(data.pairs.map((p, i) => ({ i, text: p[0] }))));
  const [right] = useState(() => shuffle(data.pairs.map((p, i) => ({ i, text: p[1] }))));
  const [sel, setSel] = useState<{ l: number | null; r: number | null }>({ l: null, r: null });
  const [matched, setMatched] = useState<number[]>([]);
  const [wrong, setWrong] = useState<number[] | null>(null);
  const [done, setDone] = useState(false);
  useEffect(() => { if (hearts <= 0) { const id = setTimeout(outOfHearts, 500); return () => clearTimeout(id); } }, [hearts, outOfHearts]);
  const choose = (side: "l" | "r", i: number) => {
    const next = { ...sel, [side]: i };
    if (next.l === null || next.r === null) return setSel(next);
    setSel({ l: null, r: null });
    if (next.l === next.r) {
      onAnswer(true);
      const m = [...matched, next.l]; setMatched(m);
      if (m.length === data.pairs.length) setTimeout(() => setDone(true), 300);
    } else {
      onAnswer(false);
      setWrong([next.l, next.r]); setTimeout(() => setWrong(null), 600);
    }
  };
  const tile = (side: "l" | "r", x: { i: number; text: string }) => {
    const isWrong = wrong && wrong[side === "l" ? 0 : 1] === x.i;
    return <button key={x.i} dir="auto" disabled={matched.includes(x.i)} onClick={() => choose(side, x.i)}
      className={`choice tile ${sel[side] === x.i ? "selected" : ""} ${matched.includes(x.i) ? "right" : ""} ${isWrong ? "wrong" : ""}`}>{x.text}</button>;
  };
  return frame(
    <><p className="kicker">{data.title}</p><h1 className="step-title">{t.matchTitle}</h1>
      <div className="match"><div>{left.map((x) => tile("l", x))}</div><div>{right.map((x) => tile("r", x))}</div></div></>,
    done ? <Feedback ok message={data.intro} onNext={onNext} /> : <span className="foot-hint">{fd(matched.length)} / {fd(data.pairs.length)}</span>,
  );
}

function OrderStep({ data, frame, guide, speech, onAnswer, onNext, hearts, outOfHearts }: StepProps & { data: UnitFile["review"]; hearts: number; outOfHearts(): void }) {
  const t = useT();
  const [round, setRound] = useState(0);
  const bank = useMemo(() => shuffle(data.order.map((text, i) => ({ text, i }))), [data, round]); // eslint-disable-line react-hooks/exhaustive-deps
  const [chosen, setChosen] = useState<number[]>([]);
  const [ok, setOk] = useState<boolean | null>(null);
  const check = () => { if (chosen.length !== data.order.length || ok !== null) return; const r = chosen.every((x, k) => x === k); setOk(r); onAnswer(r); };
  useEnter(check, ok === null);
  const dir = speech ? "ltr" : undefined;
  const retry = () => { if (hearts <= 0) return outOfHearts(); setChosen([]); setOk(null); setRound((n) => n + 1); };
  return frame(
    <><p className="kicker">{t.orderTitle}</p><h1 className="step-title">{data.orderTitle}</h1>
      <Speech image={guide.image}>{t.orderHint}</Speech>
      <div className="answer-line" dir={dir}>{chosen.map((i, k) => <button key={i} className="chip" disabled={ok !== null} onClick={() => setChosen(chosen.filter((x) => x !== i))}><b>{fd(k + 1)}</b>{data.order[i]}</button>)}</div>
      <div className="bank" dir={dir}>{bank.map((x) => { const used = chosen.includes(x.i); return <button key={x.i} className={`chip ${used ? "used" : ""}`} disabled={used || ok !== null} onClick={() => setChosen([...chosen, x.i])}>{x.text}</button>; })}</div></>,
    ok === null ? <button className="btn primary wide" disabled={chosen.length !== data.order.length} onClick={check}>{t.check}</button>
      : <Feedback ok={ok} message={ok ? undefined : <>{data.order.map((x, k) => <span key={k}>{fd(k + 1)}. {x}<br /></span>)}</>} hint={ok ? undefined : " "} onNext={ok ? onNext : retry} />,
  );
}

function TryIt({ html, chapter, lang }: { html: string; chapter?: string; lang: Lang }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (ref.current) Interactive.bind(ref.current, chapter, lang); }, [html, chapter, lang]);
  // The demos are built from our own content files, never from user input.
  return <div className="try-it" ref={ref} dangerouslySetInnerHTML={{ __html: html }} />;
}

function EndScreen({ it, result, correct, answered, onExit, onAgain }: { it: PathItem; result: Result; correct: number; answered: number; onExit(): void; onAgain(): void }) {
  const t = useT();
  const { passed } = result;
  const title = it.kind === "exam" ? (passed ? t.examPassed : t.examFailed) : it.kind === "review" ? t.reviewDone : t.lessonDone;
  useEnter(onExit);
  return (
    <section className={`end-screen ${passed ? "win" : ""}`}>
      {passed && <div className="confetti" aria-hidden="true">{Array.from({ length: 24 }, (_, i) => <i key={i} style={{ "--i": i } as React.CSSProperties} />)}</div>}
      <img className={`end-mascot ${passed ? "bounce" : ""}`} src={mascotImg(passed ? "celebrate" : "think")} alt="" />
      <h1>{title}</h1>
      {it.kind === "exam" && <p>{t.score(fd(correct), fd(answered))}</p>}
      {result.goalHit && <p className="goal-hit"><GoalRing size={28} /> {t.goalDone}</p>}
      {result.usedFreeze && <p className="goal-hit">🛡️ {t.freezeUsed}</p>}
      <div className="end-stats">
        <div className="end-stat gold"><span>{t.totalXp}</span><strong><Icon name="gem" />{fd(result.earned)}</strong></div>
        <div className="end-stat green"><span>{t.accuracy}</span><strong>{fd(result.accuracy)}٪</strong></div>
        <div className="end-stat blue"><span>{t.time}</span><strong>{fd(Math.floor(result.secs / 60))}:{fd(String(result.secs % 60).padStart(2, "0"))}</strong></div>
      </div>
      <div className="end-actions">
        {!passed && <button className="btn ghost wide" onClick={onAgain}>{t.tryAgain}</button>}
        <button className="btn primary wide" onClick={onExit}>{t.continue}</button>
      </div>
    </section>
  );
}
