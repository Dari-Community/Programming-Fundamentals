import { useEffect, useMemo, useRef, useState } from "react";
import { useStore, streakNow, xpToday, goalOf, GOALS, XP, avatarOf, syncedOf } from "../store";
import { Icon, GoalRing, Loading, useT, useCourse, useOutline, useLang, mascot, mascotImg, type IconName } from "../components/ui";
import { fd, today } from "../lib/text";
import { freezeCovering } from "../lib/streak";
import { pathItems, currentItemId, isUnlocked, type PathItem } from "../lib/path";
import { guideFor, reviewGuide } from "../guides";
import { COURSE_IDS, characters, img, getOutline, type Course } from "../content";
import { Avatar } from "../components/Avatar";
import { AvatarBuilder } from "../components/AvatarBuilder";
import { InstallButton } from "../components/Install";
import { AccountSection } from "../components/Account";

export type Tab = "learn" | "friends" | "profile";
const UNIT_COLORS = ["#3b78c2", "#2f9c95", "#5a6b85", "#4a8fd8", "#2a5c99", "#3d8f9e", "#6b7a93", "#3568ad"];
const UNIT_SHADES = ["#2a5c99", "#23807a", "#45536a", "#3573b8", "#1e4677", "#2d717e", "#535f75", "#284f86"];
const OFFSETS = [0, 44, 70, 44, 0, -44, -70, -44];

function usePath(course: Course) {
  const completed = useStore((s) => s.completed);
  const done = useMemo(() => { const set = new Set(completed); return (id: string) => set.has(id); }, [completed]);
  const items = useMemo(() => pathItems(course), [course]);
  return { course, items, done, current: currentItemId(items, done) };
}

export function Shell({ tab, setTab, onStart }: { tab: Tab; setTab(t: Tab): void; onStart(id: string): void }) {
  const t = useT(), lang = useLang();
  const avatar = useStore(avatarOf);
  const go = (x: Tab) => { setTab(x); window.scrollTo({ top: 0 }); };
  const nav = (["learn", "friends", "profile"] as const).map((id) => {
    const ic: IconName = id === "learn" ? "home" : id === "friends" ? "users" : "user";
    return <button key={id} className={`nav-btn ${tab === id ? "active" : ""}`} aria-current={tab === id ? "page" : undefined} onClick={() => go(id)}>{id === "profile" ? <Avatar a={avatar} size={30} className="nav-avatar" /> : <Icon name={ic} />}<span>{t[id]}</span></button>;
  });
  return (
    <div className="shell">
      <nav className="sidenav" aria-label={t.learn}>
        <a className="logo" href="#" onClick={(e) => { e.preventDefault(); go("learn"); }}><img src={`${import.meta.env.BASE_URL}img/barfi-logo.webp`} alt="" /><span>{mascot.name[lang]}</span></a>
        {nav}
      </nav>
      <main className="main">
        <Stats className="mobile-only" onLang={() => go("profile")} />
        <div className="content">{tab === "learn" ? <Learn onStart={onStart} /> : tab === "friends" ? <Friends /> : <Profile />}</div>
      </main>
      <aside className="rail">
        <Stats onLang={() => go("profile")} />
        <RailCard onStart={onStart} />
        <GoalCard />
        <InstallButton />
        <p className="rail-foot">{t.footer}</p>
      </aside>
      <nav className="bottomnav" aria-label={t.learn}>{nav}</nav>
    </div>
  );
}

function Stats({ className = "", onLang }: { className?: string; onLang(): void }) {
  const t = useT(), s = useStore();
  return (
    <div className={`stats ${className}`}>
      <button className="stat lang" onClick={onLang} title={t.language}>{t.langName}</button>
      <span className={`stat fire ${streakNow(s) ? "on" : ""}`} title={`${t.streak} · ${s.freezes > 0 ? t.freezeReady : t.freezeEmpty}`}>
        <Icon name="fire" /><span className="sr-only">{t.streak}: </span>{fd(streakNow(s))}{s.freezes > 0 && <span className="freeze-dot" aria-label={t.freezeReady}>🛡️</span>}
      </span>
      <span className="stat goal" title={t.dailyGoal}><GoalRing size={30} /><span className="sr-only">{t.dailyGoal}: </span>{fd(xpToday(s))}/{fd(goalOf(s).xp)}</span>
      <span className="stat gem" title={t.xp}><Icon name="gem" /><span className="sr-only">{t.xp}: </span>{fd(s.xp)}</span>
      <InstallButton compact />
    </div>
  );
}

function GoalCard() {
  const t = useT(), s = useStore(), g = goalOf(s);
  return <div className="card goal-card"><GoalRing size={56} /><div><small>{t.dailyGoal}</small><strong>{fd(xpToday(s))} / {fd(g.xp)} XP</strong><span>{t.onb.minutes(fd(g.min))}</span></div></div>;
}

function RailCard({ onStart }: { onStart(id: string): void }) {
  const { course } = useCourse();
  return course ? <RailCardFor course={course} onStart={onStart} /> : null;
}

function RailCardFor({ course, onStart }: { course: Course; onStart(id: string): void }) {
  const t = useT(), lang = useLang();
  const { items, current } = usePath(course);
  const cur = items.find((it) => it.id === current);
  if (!cur) return <div className="card rail-card done"><img src={mascotImg("celebrate")} alt="" /><p>{t.courseDone}</p></div>;
  const unit = course.units[cur.unit];
  const g = cur.kind === "review" ? reviewGuide(lang) : guideFor(course, unit.id, lang);
  return (
    <div className="card rail-card">
      <img src={g.image} alt={g.name} />
      <div><small>{t.unit} {fd(cur.unit + 1)} · {g.name}، {g.home}</small><strong>{unit.title}</strong></div>
      <button className="btn primary" onClick={() => onStart(cur.id)}>{t.start}</button>
    </div>
  );
}

function CourseSwitch() {
  const t = useT(), s = useStore();
  return (
    <div className="course-switch" role="tablist">
      {COURSE_IDS.map((k) => (
        <button key={k} role="tab" aria-selected={s.course === k} className={s.course === k ? "active" : ""} onClick={() => { s.setCourse(k); window.scrollTo({ top: 0 }); }}>
          <span aria-hidden="true">{t.courses[k][0]}</span>{t.courses[k][1]}
        </button>
      ))}
    </div>
  );
}

// The course's lessons load on demand; show Barfi thinking until they arrive.
function Learn({ onStart }: { onStart(id: string): void }) {
  const { course, failed, retry } = useCourse();
  if (!course) return <><CourseSwitch /><Loading failed={failed} onRetry={retry} /></>;
  return <PathView course={course} onStart={onStart} />;
}

function PathView({ course, onStart }: { course: Course; onStart(id: string): void }) {
  const t = useT(), lang = useLang(), s = useStore();
  const { items, done, current } = usePath(course);
  const [pop, setPop] = useState<{ it: PathItem; rect: DOMRect } | null>(null);

  useEffect(() => { requestAnimationFrame(() => document.querySelector(".node.current")?.scrollIntoView({ block: "center", behavior: "smooth" })); }, [course.id]);
  useEffect(() => {
    if (!pop) return;
    const close = () => setPop(null);
    const key = (e: KeyboardEvent) => e.key === "Escape" && close();
    const id = setTimeout(() => document.addEventListener("click", close), 0);
    document.addEventListener("keydown", key);
    return () => { clearTimeout(id); document.removeEventListener("click", close); document.removeEventListener("keydown", key); };
  }, [pop]);

  const title = (it: PathItem) => (it.kind === "lesson" ? course.lessons[it.id].title : it.kind === "review" ? t.review : t.exam);
  const g = goalOf(s);
  return (
    <>
      <CourseSwitch />
      <div className="greet"><img src={`${import.meta.env.BASE_URL}img/barfi-logo.webp`} alt="" /><div className="bubble"><strong>{t.hiName(s.profile!.name)}</strong>{xpToday(s) >= g.xp ? t.goalDone : `${t.dailyGoal}: ${fd(xpToday(s))} / ${fd(g.xp)} XP`}
        {freezeCovering(s.streak, s.freezes, today()) && <small className="freeze-note">🛡️ {t.freezeCovering}</small>}</div></div>
      {course.units.map((unit, u) => {
        const guide = guideFor(course, unit.id, lang);
        const unitItems = items.filter((it) => it.unit === u);
        return (
          <section key={unit.id} className="unit" style={{ "--unit": UNIT_COLORS[u % 8], "--unit-shade": UNIT_SHADES[u % 8] } as React.CSSProperties}>
            <header className="unit-banner">
              <div><small>{t.unit} {fd(u + 1)}</small><h2>{unit.title}</h2><p>{unit.description}</p></div>
              <img src={guide.image} alt={guide.name} title={`${guide.name} · ${guide.home}`} />
            </header>
            <div className="unit-path">
              {unitItems.map((it, i) => {
                const status = done(it.id) ? "done" : it.id === current ? "current" : "locked";
                const ic: IconName = status === "locked" ? (it.kind === "exam" ? "trophy" : "lock") : status === "done" && it.kind === "lesson" ? "check" : it.kind === "exam" ? "trophy" : it.kind === "review" ? "dumbbell" : "star";
                return (
                  <div key={it.id} className="node-row" style={{ "--x": `${OFFSETS[i % 8]}px` } as React.CSSProperties}>
                    {status === "current" && <span className="start-bubble">{t.start}</span>}
                    <button className={`node ${status} ${it.kind}`} aria-label={title(it)} onClick={(e) => { e.stopPropagation(); setPop({ it, rect: e.currentTarget.getBoundingClientRect() }); }}><Icon name={ic} /></button>
                  </div>
                );
              })}
              <img className={`path-mascot ${u % 2 === 0 ? "left" : "right"}`} src={u === 0 ? mascotImg("wave") : guide.image} alt="" aria-hidden="true" />
            </div>
          </section>
        );
      })}
      {!current && <div className="course-done"><img src={mascotImg("celebrate")} alt="" /><p>{t.courseDone}</p></div>}
      {pop && <Popover {...pop} title={title(pop.it)} locked={!isUnlocked(items, pop.it.id, done)} isDone={done(pop.it.id)} color={UNIT_COLORS[pop.it.unit % 8]}
        sub={pop.it.kind === "lesson" ? t.lessonOf(fd(pop.it.index + 1), fd(pop.it.count)) : course.units[pop.it.unit].title} onStart={() => onStart(pop.it.id)} />}
    </>
  );
}

function Popover({ it, rect, title, sub, locked, isDone, color, onStart }: { it: PathItem; rect: DOMRect; title: string; sub: string; locked: boolean; isDone: boolean; color: string; onStart(): void }) {
  const t = useT();
  const w = Math.min(300, window.innerWidth - 24);
  const left = Math.max(12, Math.min(window.innerWidth - w - 12, rect.left + rect.width / 2 - w / 2));
  const xp = isDone ? XP.replay : XP[it.kind];
  return (
    <div className={`popover ${locked ? "locked" : ""}`} onClick={(e) => e.stopPropagation()}
      style={{ top: rect.bottom + window.scrollY + 12, left, width: w, "--unit": locked ? "#e5e5e5" : color, "--arrow": `${rect.left + rect.width / 2 - left}px` } as React.CSSProperties}>
      <strong>{title}</strong><p>{locked ? t.lockedHint : sub}</p>
      {locked ? <button className="btn" disabled>{t.locked}</button>
        : <button className="btn white" onClick={onStart}>{isDone ? t.practice : t.start} +{fd(xp)} XP</button>}
    </div>
  );
}

function Friends() {
  const t = useT(), lang = useLang(), course = useOutline();
  return (
    <>
      <h1 className="page-title">{t.friendsTitle}</h1><p className="page-sub">{t.friendsSub}</p>
      <article className="card friend mascot-card"><img src={`${import.meta.env.BASE_URL}img/barfi-logo.webp`} alt="" /><div><h3>{mascot.name[lang]}</h3><p>{mascot.bio[lang]}</p></div></article>
      <div className="friends-grid">
        {characters.guides.map((c) => {
          const nums = course.units.map((u, i) => (guideFor(course, u.id, lang).name === c.name[lang] ? fd(i + 1) : null)).filter(Boolean);
          return (
            <article key={c.id} className="card friend"><img src={img(c.image)} alt={c.name[lang]} />
              <div><h3>{c.name[lang]} <small>{c.home[lang]}</small></h3><p>{c.bio[lang]}</p>
                {nums.length > 0 && <span className="tag">{t.courses[course.id][1]} · {t.guides} {t.unit} {nums.join("، ")}</span>}</div>
            </article>
          );
        })}
      </div>
    </>
  );
}

function Profile() {
  const t = useT(), s = useStore(), lang = useLang();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(avatarOf(s));
  const [nameEdit, setNameEdit] = useState<string | null>(null);
  const box = (ic: IconName, val: number, label: string, cls: string) => <div className={`card stat-box ${cls}`}><Icon name={ic} /><strong>{fd(val)}</strong><span>{label}</span></div>;
  const reason = t.onb.reasons[s.profile?.reason ?? 3];
  const done = new Set(s.completed);
  const courses = COURSE_IDS.map((id) => {
    const c = getOutline(id, lang);
    const ids = c.units.flatMap((u) => u.lessons);
    const items = pathItems(c);
    return { id, total: ids.length, done: ids.filter((x) => done.has(x)).length, complete: items.every((it) => done.has(it.id)) };
  });
  const totalLessons = courses.reduce((n, c) => n + c.done, 0);
  const examsPassed = s.completed.filter((id) => id.startsWith("exam-")).length;
  const earned = [
    totalLessons >= 1,
    Math.max(s.bestStreak ?? 0, streakNow(s)) >= 3,
    s.xp >= 100,
    examsPassed >= 1,
    courses.every((c) => c.done > 0),
    courses.some((c) => c.complete),
  ];

  if (editing) return (
    <>
      <h1 className="page-title">{t.editCharacter}</h1>
      <AvatarBuilder value={draft} onChange={setDraft} />
      <div className="builder-actions">
        <button className="btn ghost" onClick={() => setEditing(false)}>{t.onb.back}</button>
        <button className="btn primary" onClick={() => { s.setAvatar(draft); setEditing(false); }}>{t.saveCharacter}</button>
      </div>
    </>
  );

  return (
    <>
      <div className="card profile-hero">
        <button className="avatar-edit" onClick={() => { setDraft(avatarOf(s)); setEditing(true); }} aria-label={t.editCharacter}>
          <Avatar a={avatarOf(s)} size={112} /><span className="avatar-pen" aria-hidden="true">✏️</span>
        </button>
        <div className="profile-info">
          {nameEdit === null
            ? <h1>{s.profile?.name} <button className="link-btn" onClick={() => setNameEdit(s.profile?.name ?? "")}>{t.editName}</button></h1>
            : <form className="name-form" onSubmit={(e) => { e.preventDefault(); if (nameEdit.trim()) s.setName(nameEdit.trim()); setNameEdit(null); }}>
                <input className="answer-input" aria-label={t.yourName} value={nameEdit} maxLength={24} dir="auto" autoFocus onChange={(e) => setNameEdit(e.target.value)} />
                <button className="btn primary small">{t.saveCharacter}</button>
              </form>}
          <span>{reason[0]} {reason[1]}</span>
          <button className="btn white small" onClick={() => { setDraft(avatarOf(s)); setEditing(true); }}>🎨 {t.editCharacter}</button>
        </div>
      </div>

      <h2 className="section-title">{t.stats}</h2>
      <div className="stat-grid">{box("fire", streakNow(s), t.streak, "fire")}{box("gem", s.xp, t.xp, "gem")}{box("star", totalLessons, t.lessons, "star")}{box("trophy", examsPassed, t.units, "trophy")}</div>
      <div className={`card freeze-card ${s.freezes > 0 ? "ready" : ""}`}>
        <span className="freeze-ic" aria-hidden="true">🛡️</span>
        <div><strong>{t.freeze} · {s.freezes > 0 ? t.freezeReady : t.freezeEmpty}</strong><small>{t.freezeHint}</small></div>
      </div>

      <h2 className="section-title">{t.progress}</h2>
      <div className="card course-progress">
        {courses.map((c) => (
          <button key={c.id} className="cp-row" onClick={() => s.setCourse(c.id)}>
            <span className="cp-emoji" aria-hidden="true">{t.courses[c.id][0]}</span>
            <span className="cp-main"><strong>{t.courses[c.id][1]}</strong><small>{t.lessonsDoneOf(fd(c.done), fd(c.total))}</small>
              <span className="bar"><span style={{ width: `${Math.round((c.done / c.total) * 100)}%` }} /></span></span>
          </button>
        ))}
      </div>

      <h2 className="section-title">{t.achievements}</h2>
      <div className="badges">
        {t.badges.map(([emoji, name, how], i) => (
          <div key={i} className={`badge ${earned[i] ? "earned" : ""}`} title={how}>
            <span className="badge-ic">{emoji}</span><strong>{name}</strong><small>{how}</small>
          </div>
        ))}
      </div>

      <h2 className="section-title">{t.changeGoal}</h2>
      <div className="goal-chips">{GOALS.map((g, i) => (
        <button key={i} className={`chip-btn ${i === (s.profile?.goal ?? 1) ? "active" : ""}`} aria-pressed={i === (s.profile?.goal ?? 1)} onClick={() => s.setGoal(i)}><strong>{t.onb.goals[i]}</strong><small>{t.onb.minutes(fd(g.min))}</small></button>
      ))}</div>

      <h2 className="section-title">{t.language}</h2>
      <div className="lang-choices small">
        <button className={`lang-card ${s.language === "fa" ? "active" : ""}`} aria-pressed={s.language === "fa"} onClick={() => s.setLanguage("fa")}><span className="lang-big">دری</span></button>
        <button className={`lang-card ${s.language === "ps" ? "active" : ""}`} lang="ps" aria-pressed={s.language === "ps"} onClick={() => s.setLanguage("ps")}><span className="lang-big">پښتو</span></button>
      </div>

      <h2 className="section-title">{t.sound}</h2>
      <div className="goal-chips two">
        <button className={`chip-btn ${s.sound ? "active" : ""}`} aria-pressed={s.sound} onClick={() => s.setSound(true)}><strong>🔊 {t.soundOn}</strong></button>
        <button className={`chip-btn ${!s.sound ? "active" : ""}`} aria-pressed={!s.sound} onClick={() => s.setSound(false)}><strong>🔇 {t.soundOff}</strong></button>
      </div>

      <AccountSection />
      <Backup />

      <InstallButton />
      <button className="btn danger-outline" onClick={() => { if (confirm(t.resetConfirm)) s.reset(); }}>{t.reset}</button>
    </>
  );
}

// Export progress as a JSON file, or bring one back and merge it with what is here.
function Backup() {
  const t = useT();
  const file = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const exportFile = async () => {
    const { makeBackup } = await import("../lib/progress");
    const blob = new Blob([JSON.stringify(makeBackup(syncedOf(useStore.getState())), null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `barfi-progress-${today()}.json`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const importFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      const { parseBackup, mergeProgress } = await import("../lib/progress");
      const incoming = parseBackup(await f.text());
      const s = useStore.getState();
      s.applyProgress({ ...mergeProgress(syncedOf(s), incoming), updatedAt: Date.now() });
      setNote({ ok: true, text: t.importDone });
    } catch {
      setNote({ ok: false, text: t.importFailed });
    } finally {
      if (file.current) file.current.value = "";
    }
  };
  return (
    <>
      <h2 className="section-title">{t.backup}</h2>
      <div className="card backup-card">
        <p>{t.backupHint}</p>
        <div className="goal-chips two">
          <button className="chip-btn" onClick={exportFile}><strong><span aria-hidden="true">⬇️ </span>{t.exportProgress}</strong></button>
          <button className="chip-btn" onClick={() => file.current?.click()}><strong><span aria-hidden="true">⬆️ </span>{t.importProgress}</strong></button>
        </div>
        <input ref={file} type="file" accept="application/json,.json" hidden aria-label={t.importProgress} onChange={(e) => importFile(e.target.files?.[0])} />
        {note && <p className={`backup-note ${note.ok ? "ok" : "bad"}`} role="status">{note.text}</p>}
      </div>
    </>
  );
}
