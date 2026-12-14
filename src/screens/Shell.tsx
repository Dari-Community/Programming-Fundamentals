import { useEffect, useMemo, useState } from "react";
import { useStore, streakNow, xpToday, goalOf, GOALS, XP } from "../store";
import { Icon, GoalRing, useT, useCourse, useLang, mascot, mascotImg, type IconName } from "../components/ui";
import { fd } from "../lib/text";
import { pathItems, currentItemId, isUnlocked, type PathItem } from "../lib/path";
import { guideFor, reviewGuide } from "../guides";
import { COURSE_IDS, characters, img } from "../content";
import { InstallButton } from "../components/Install";

export type Tab = "learn" | "friends" | "profile";
const UNIT_COLORS = ["#3b78c2", "#2f9c95", "#5a6b85", "#4a8fd8", "#2a5c99", "#3d8f9e", "#6b7a93", "#3568ad"];
const UNIT_SHADES = ["#2a5c99", "#23807a", "#45536a", "#3573b8", "#1e4677", "#2d717e", "#535f75", "#284f86"];
const OFFSETS = [0, 44, 70, 44, 0, -44, -70, -44];

function usePath() {
  const course = useCourse();
  const completed = useStore((s) => s.completed);
  const done = useMemo(() => { const set = new Set(completed); return (id: string) => set.has(id); }, [completed]);
  const items = useMemo(() => pathItems(course), [course]);
  return { course, items, done, current: currentItemId(items, done) };
}

export function Shell({ tab, setTab, onStart }: { tab: Tab; setTab(t: Tab): void; onStart(id: string): void }) {
  const t = useT(), lang = useLang();
  const go = (x: Tab) => { setTab(x); window.scrollTo({ top: 0 }); };
  const nav = (["learn", "friends", "profile"] as const).map((id) => {
    const ic: IconName = id === "learn" ? "home" : id === "friends" ? "users" : "user";
    return <button key={id} className={`nav-btn ${tab === id ? "active" : ""}`} onClick={() => go(id)}><Icon name={ic} /><span>{t[id]}</span></button>;
  });
  return (
    <div className="shell">
      <nav className="sidenav" aria-label={t.learn}>
        <a className="logo" href="#" onClick={(e) => { e.preventDefault(); go("learn"); }}><img src={mascotImg("wave")} alt="" /><span>{mascot.name[lang]}</span></a>
        {nav}
      </nav>
      <main className="main">
        <Stats className="mobile-only" onLang={() => go("profile")} />
        <div className="content">{tab === "learn" ? <PathView onStart={onStart} /> : tab === "friends" ? <Friends /> : <Profile />}</div>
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
      <span className={`stat fire ${streakNow(s) ? "on" : ""}`} title={t.streak}><Icon name="fire" />{fd(streakNow(s))}</span>
      <span className="stat goal" title={t.dailyGoal}><GoalRing size={30} />{fd(xpToday(s))}/{fd(goalOf(s).xp)}</span>
      <span className="stat gem" title={t.xp}><Icon name="gem" />{fd(s.xp)}</span>
    </div>
  );
}

function GoalCard() {
  const t = useT(), s = useStore(), g = goalOf(s);
  return <div className="card goal-card"><GoalRing size={56} /><div><small>{t.dailyGoal}</small><strong>{fd(xpToday(s))} / {fd(g.xp)} XP</strong><span>{t.onb.minutes(fd(g.min))}</span></div></div>;
}

function RailCard({ onStart }: { onStart(id: string): void }) {
  const t = useT(), lang = useLang();
  const { course, items, current } = usePath();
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

function PathView({ onStart }: { onStart(id: string): void }) {
  const t = useT(), lang = useLang(), s = useStore();
  const { course, items, done, current } = usePath();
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
      <div className="course-switch" role="tablist">
        {COURSE_IDS.map((k) => (
          <button key={k} role="tab" aria-selected={s.course === k} className={s.course === k ? "active" : ""} onClick={() => { s.setCourse(k); window.scrollTo({ top: 0 }); }}>
            <span>{t.courses[k][0]}</span>{t.courses[k][1]}
          </button>
        ))}
      </div>
      <div className="greet"><img src={mascotImg("wave")} alt="" /><div className="bubble"><strong>{t.hiName(s.profile!.name)}</strong>{xpToday(s) >= g.xp ? t.goalDone : `${t.dailyGoal}: ${fd(xpToday(s))} / ${fd(g.xp)} XP`}</div></div>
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
  const t = useT(), lang = useLang(), course = useCourse();
  return (
    <>
      <h1 className="page-title">{t.friendsTitle}</h1><p className="page-sub">{t.friendsSub}</p>
      <article className="card friend mascot-card"><img src={mascotImg("wave")} alt="" /><div><h3>{mascot.name[lang]}</h3><p>{mascot.bio[lang]}</p></div></article>
      <div className="friends-grid">
        {characters.guides.map((c) => {
          const nums = course.units.map((u, i) => (guideFor(course, u.id, lang).name === c.name[lang] ? fd(i + 1) : null)).filter(Boolean);
          return (
            <article key={c.id} className="card friend"><img src={img(c.image)} alt={c.name[lang]} />
              <div><h3>{c.name[lang]} <small>{c.home[lang]}</small></h3><p>{c.bio[lang]}</p>
                <span className="tag">{t.courses[course.id][1]} · {t.guides} {t.unit} {nums.join("، ")}</span></div>
            </article>
          );
        })}
      </div>
    </>
  );
}

function Profile() {
  const t = useT(), s = useStore(), course = useCourse();
  const lessonsDone = Object.keys(course.lessons).filter((id) => s.completed.includes(id)).length;
  const unitsDone = course.units.filter((u) => s.completed.includes(`exam-${u.id}`)).length;
  const box = (ic: IconName, val: number, label: string, cls: string) => <div className={`card stat-box ${cls}`}><Icon name={ic} /><strong>{fd(val)}</strong><span>{label}</span></div>;
  const reason = t.onb.reasons[s.profile?.reason ?? 3];
  return (
    <>
      <h1 className="page-title">{t.profile}</h1>
      <h2 className="section-title">{t.stats}</h2>
      <div className="stat-grid">{box("fire", streakNow(s), t.streak, "fire")}{box("gem", s.xp, t.xp, "gem")}{box("star", lessonsDone, t.lessons, "star")}{box("trophy", unitsDone, t.units, "trophy")}</div>
      <div className="card profile-head"><img src={mascotImg("wave")} alt="" /><div><strong>{s.profile?.name}</strong><span>{reason[0]} {reason[1]}</span></div></div>
      <h2 className="section-title">{t.changeGoal}</h2>
      <div className="goal-chips">{GOALS.map((g, i) => (
        <button key={i} className={`chip-btn ${i === (s.profile?.goal ?? 1) ? "active" : ""}`} onClick={() => s.setGoal(i)}><strong>{t.onb.goals[i]}</strong><small>{t.onb.minutes(fd(g.min))}</small></button>
      ))}</div>
      <h2 className="section-title">{t.language}</h2>
      <div className="lang-choices small">
        <button className={`lang-card ${s.language === "fa" ? "active" : ""}`} onClick={() => s.setLanguage("fa")}><span className="lang-big">دری</span></button>
        <button className={`lang-card ${s.language === "ps" ? "active" : ""}`} onClick={() => s.setLanguage("ps")}><span className="lang-big">پښتو</span></button>
      </div>
      <InstallButton />
      <button className="btn danger-outline" onClick={() => { if (confirm(t.resetConfirm)) s.reset(); }}>{t.reset}</button>
    </>
  );
}
