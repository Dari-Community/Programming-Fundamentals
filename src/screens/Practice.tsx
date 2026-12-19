// Practice hub: spaced-repetition review, hard questions, flashcards, quick practice, listening, speaking, and repeating lessons.
import { useMemo } from "react";
import { useStore } from "../store";
import { Loading, useCourse, useT, Art } from "../components/ui";
import { CountUp } from "../components/motion";
import { practiceCounts, PRACTICE_MODES, type PracticeMode } from "../lib/practice";
import { canRecognize, canSpeak } from "../lib/speech";
import { pathItems } from "../lib/path";
import { fd, today } from "../lib/text";
import { PRACTICE_SESSIONS_PER_DAY } from "../lib/rewards";
import { groupOf, type Course } from "../content";
import { Barfi } from "../mascot";

export default function Practice({ onPractice, onStart }: { onPractice(m: PracticeMode): void; onStart(id: string): void }) {
  const { course, failed, retry } = useCourse();
  if (!course) return <Loading failed={failed} onRetry={retry} />;
  return <Hub course={course} onPractice={onPractice} onStart={onStart} />;
}

function Hub({ course, onPractice, onStart }: { course: Course; onPractice(m: PracticeMode): void; onStart(id: string): void }) {
  const t = useT(), s = useStore();
  const opts = { speech: canSpeak(), speaking: canRecognize() };
  const counts = useMemo(() => practiceCounts(course, s, today(), opts), [course, s.completed, s.srs, s.mistakes]); // eslint-disable-line react-hooks/exhaustive-deps
  const done = pathItems(course).filter((it) => it.kind === "lesson" && s.completed.includes(it.id));
  const why = (m: PracticeMode) => {
    if ((m === "listening" || m === "speaking") && !course.speech) return t.englishOnly;
    if (m === "speaking" && !opts.speaking) return t.speakingUnsupported;
    if ((m === "mistakes" || m === "hard") && done.length) return t.nothingDue;
    return t.needLessons;
  };
  return (
    <>
      <div className="page-hero"><Barfi state="think" /><div><h1 className="page-title">{t.practiceTitle} · {t.courses[course.id][1]}</h1><p className="page-sub">{t.practiceSub}</p></div></div>
      {course.id === "en" && (s.wordsLearned ?? 0) > 0 && <p className="hint-line"><Art name="letters" className="art-lead" />{t.learnedWords(fd(s.wordsLearned))}</p>}
      <div className="practice-grid">
        {PRACTICE_MODES.map((m, i) => {
          const n = counts[m], [emoji, name, sub] = t.modes[m];
          return (
            <button key={m} className={`card practice-card mode-${m}`} disabled={n === 0} onClick={() => onPractice(m)} style={{ "--d": `${i * 50}ms` } as React.CSSProperties}>
              <span className="pc-emoji" aria-hidden="true"><Art name={emoji} /></span>
              <span className="pc-text"><strong>{name}</strong><small>{n ? sub : why(m)}</small></span>
              {n > 0 && (m === "mistakes" || m === "hard") && <span className="pc-count"><CountUp value={n} /></span>}
            </button>
          );
        })}
      </div>
      <p className="hint-line"><Art name="bolt" className="art-lead" />{t.practiceXpNote} ({fd(Math.min(PRACTICE_SESSIONS_PER_DAY, s.daily?.date === today() ? s.daily.practice : 0))}/{fd(PRACTICE_SESSIONS_PER_DAY)})</p>
      <h2 className="section-title"><Art name={t.modes.repeat[0]} className="art-lead" />{t.modes.repeat[1]}</h2>
      {done.length === 0 ? <p className="page-sub">{t.needLessons}</p> : (
        <div className="card repeat-list">
          {done.slice().reverse().slice(0, 12).map((it) => (
            <button key={it.id} className="cp-row" onClick={() => onStart(it.id)}>
              <span className="cp-emoji" aria-hidden="true"><Art name={course.lessons[it.id]?.concept[0]?.emoji ?? "book"} /></span>
              <span className="cp-main"><strong>{course.lessons[it.id]?.title}</strong><small>{t.unit} {fd(groupOf(course, it.unit) + 1)} · {course.units[it.unit].title}</small></span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}
