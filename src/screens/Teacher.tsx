// Barfi AI Teacher: explains English and programming in Persian or Pashto, hints before full answers.
// Talks to api/teacher.ts; when that is unavailable the screen says so instead of pretending.
import { Fragment, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useStore } from "../store";
import { Icon, useT, useLang, mascotImg } from "../components/ui";
import { askTeacher, teacherStatus, MAX_MESSAGE, type ChatMessage, type TeacherProblem, type TeacherStatus } from "../lib/teacher";
import { levelOf } from "../lib/levels";
import { fd } from "../lib/text";

const KEY = "barfi-teacher-chat";
const load = (): ChatMessage[] => { try { const x = JSON.parse(sessionStorage.getItem(KEY) ?? "[]"); return Array.isArray(x) ? x.slice(-30) : []; } catch { return []; } };

/** Plain text with ``` code blocks and `inline code`; never HTML from the model. */
function Rich({ text }: { text: string }) {
  const parts = text.split(/```[a-zA-Z0-9]*\n?/);
  return <>{parts.map((p, i) => i % 2 ? <pre key={i} dir="ltr"><code>{p.replace(/\n$/, "")}</code></pre>
    : <Fragment key={i}>{p.split(/(`[^`\n]+`)/).map((q, j) => (q.startsWith("`") && q.endsWith("`") && q.length > 2 ? <code key={j} dir="ltr">{q.slice(1, -1)}</code> : <Fragment key={j}>{bold(q)}</Fragment>))}</Fragment>)}</>;
}
const bold = (s: string): ReactNode[] => s.split(/(\*\*[^*]+\*\*)/).map((x, i) => (x.startsWith("**") && x.endsWith("**") ? <b key={i}>{x.slice(2, -2)}</b> : x));

export default function Teacher({ draft, clearDraft }: { draft: string; clearDraft(): void }) {
  const t = useT(), lang = useLang();
  const s = useStore();
  const [status, setStatus] = useState<TeacherStatus | "checking">("checking");
  const [messages, setMessages] = useState<ChatMessage[]>(load);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<TeacherProblem | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const mistakesRef = useRef<string[]>([]);

  useEffect(() => { let live = true; teacherStatus().then((x) => live && setStatus(x)); return () => { live = false; }; }, []);
  const firstRender = useRef(true);
  useEffect(() => {
    try { sessionStorage.setItem(KEY, JSON.stringify(messages.slice(-30))); } catch { /* private mode */ }
    if (firstRender.current) { firstRender.current = false; return; }
    end.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [messages, busy]);
  useEffect(() => {
    if (!draft) return;
    mistakesRef.current = draft.split("\n").filter(Boolean).slice(0, 3);
    setInput(lang === "ps" ? `دا پوښتنې مې ناسمې ځواب کړې، مرسته راسره وکړه:\n${draft}` : `این پرسش‌ها را اشتباه جواب دادم، کمکم کن:\n${draft}`);
    clearDraft();
  }, [draft, clearDraft, lang]);

  const send = async (text: string) => {
    const q = text.trim();
    if (!q || busy || status !== "ready") return;
    if (q.length > MAX_MESSAGE) return setProblem("long");
    const next: ChatMessage[] = [...messages, { role: "user", text: q }];
    setMessages(next); setInput(""); setBusy(true); setProblem(null);
    const r = await askTeacher(next, { lang, course: s.course, lessonsDone: s.completed.length, level: levelOf(s.xp).level, recentMistakes: mistakesRef.current });
    setBusy(false);
    if (r.ok) setMessages([...next, { role: "model", text: r.text }]);
    else { setProblem(r.problem); if (r.problem === "unconfigured" || r.problem === "unavailable") setStatus(r.problem); }
  };
  const submit = (e: FormEvent) => { e.preventDefault(); void send(input); };
  const problemText = (p: TeacherProblem) => ({ unavailable: t.teacherUnavailable, unconfigured: t.teacherNotConfigured, busy: t.teacherBusy, offline: t.teacherOffline, error: t.teacherError, long: t.teacherTooLong })[p];

  return (
    <div className="teacher">
      <div className="page-hero teacher-hero"><img src={mascotImg("wave")} alt="" /><div><h1 className="page-title">{t.teacher}</h1><p className="page-sub">{t.teacherSub}</p></div></div>
      {status === "checking" && <p className="hint-line" role="status">{t.checking}</p>}
      {(status === "unavailable" || status === "unconfigured" || status === "offline") && (
        <div className="card empty-state" role="status">
          <img src={mascotImg("think")} alt="" />
          <p>{status === "unavailable" ? t.teacherUnavailable : status === "unconfigured" ? t.teacherNotConfigured : t.teacherOffline}</p>
          <button className="btn ghost small" onClick={() => { setStatus("checking"); void teacherStatus().then(setStatus); }}>{t.refresh}</button>
        </div>
      )}
      {status === "ready" && (
        <>
          {messages.length === 0 && (
            <div className="teacher-chips">
              {t.teacherChips.map(([emoji, label, prompt]) => (
                <button key={label} className="chip-btn teacher-chip" onClick={() => void send(prompt)}><span aria-hidden="true">{emoji}</span><strong>{label}</strong></button>
              ))}
            </div>
          )}
          <div className="chat" aria-live="polite">
            {messages.map((m, i) => (
              <div key={i} className={`msg ${m.role}`}>
                {m.role === "model" && <img src={mascotImg("wave")} alt="" />}
                <div className="msg-bubble" dir="auto"><Rich text={m.text} /></div>
              </div>
            ))}
            {busy && <div className="msg model"><img src={mascotImg("think")} alt="" /><div className="msg-bubble typing"><span /><span /><span /><span className="sr-only">{t.thinking}</span></div></div>}
            <div ref={end} />
          </div>
          {problem && <p className="backup-note bad" role="alert">{problemText(problem)}</p>}
          <form className="chat-form" onSubmit={submit}>
            <textarea className="answer-input chat-input" dir="auto" rows={2} maxLength={MAX_MESSAGE} placeholder={t.askPh} aria-label={t.askPh} value={input}
              onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(input); } }} />
            <button className="btn primary send-btn" disabled={busy || !input.trim()} aria-label={t.send}><Icon name="send" /></button>
          </form>
          <div className="chat-foot">
            <small>{t.aiNote} <span className="nowrap">({fd(input.length)}/{fd(MAX_MESSAGE)})</span></small>
            {messages.length > 0 && <button className="link-btn" onClick={() => { setMessages([]); mistakesRef.current = []; }}>{t.clearChat}</button>}
          </div>
        </>
      )}
    </div>
  );
}
