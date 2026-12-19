import { Fragment, lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useStore, streakNow, xpToday, goalOf, XP, avatarOf, gemsOf, dailyOf, energyOf, plusOf } from "../store";
import { MAX_ENERGY, msToNext, formatCountdown } from "../lib/energy";
import { Icon, GoalRing, Loading, useT, useCourse, useLang, mascot, mascotImg, type IconName, Art } from "../components/ui";
import { fd, today } from "../lib/text";
import { freezeCovering } from "../lib/streak";
import { levelOf } from "../lib/levels";
import { pathItems, currentItemId, isUnlocked, doneChecker, sectionUnlocked, JUMP_PREFIX, type PathItem } from "../lib/path";
import { guideFor, reviewGuide } from "../guides";
import { groupOf, type Course } from "../content";
import { Avatar } from "../components/Avatar";
import { Character } from "../components/Character";
import { InstallButton } from "../components/Install";
import { AnimatedBar, CountUp, Flame } from "../components/motion";
import { QuestList } from "../components/QuestList";
import { burst } from "../lib/fx";
import type { PracticeMode } from "../lib/practice";
import { TEACHER_ENABLED } from "../lib/config";
import { CoursePick } from "../components/CourseSheet";
import { StreakWidget } from "../components/StreakWidget";
import { WeeklyRecapSlot } from "../components/WeeklyRecap";
import { cloudEnabled, useCloud } from "../lib/supabase";
import { useSocial, type PeoplePage } from "../lib/socialStore";
import { useOffline } from "../lib/offline";
import { useBack } from "../lib/back";
import { closeOnScroll } from "../lib/dismiss";
import { tier } from "../lib/haptics";
import { useP } from "../i18n/polish";
import { MissionPill } from "../components/MissionPill";
import { Bidi } from "../components/Bidi";
import { PullToRefresh } from "../components/PullToRefresh";
import { useWinter } from "../celebrate/season";
import { Snow } from "../celebrate/Snow";

const Practice = lazy(() => import("./Practice"));
const Leaderboard = lazy(() => import("./Leaderboard"));
const Teacher = lazy(() => import("./Teacher"));
const Profile = lazy(() => import("./Profile"));
const Shop = lazy(() => import("./Shop"));
const Quests = lazy(() => import("./Quests"));
const Feed = lazy(() => import("./Feed"));
const People = lazy(() => import("./People"));

// League and the feed share one tab ("community"), with a switch at its top. Their views keep their names, so
// ?view=league, ?view=feed and anything else that opens them still lands on the right half.
export type Tab = "learn" | "practice" | "community" | "teacher" | "profile";
export type CommunitySegment = "league" | "feed";
export type View = Exclude<Tab, "community"> | CommunitySegment | "shop" | "quests" | "friends" | "badges" | "certificates" | "settings" | "admin" | "people";
const TABS: { id: Tab; icon: IconName }[] = [
  { id: "learn", icon: "home" }, { id: "practice", icon: "dumbbell" }, { id: "community", icon: "users" }, { id: "teacher", icon: "teacher" }, { id: "profile", icon: "user" },
];
const parentOf = (v: View): Tab => (v === "shop" || v === "friends" || v === "badges" || v === "certificates" || v === "settings" || v === "admin" ? "profile" : v === "quests" ? "learn" : v === "people" || v === "league" || v === "feed" ? "community" : v);
const SEGMENT_KEY = "barfi-community-segment";
/** The half of the community tab the learner chose last (the league the first time). */
export function lastSegment(): CommunitySegment {
  try { return localStorage.getItem(SEGMENT_KEY) === "feed" ? "feed" : "league"; } catch { return "league"; }
}
const rememberSegment = (v: CommunitySegment) => { try { localStorage.setItem(SEGMENT_KEY, v); } catch { /* private mode: just not remembered */ } };

/** How often the count of new congratulations is checked while Barfi is open and visible. */
const CONGRATS_EVERY = 3 * 60 * 1000;
/** Keep the count of new congratulations (the badge on the feed tab) fresh while signed in. */
function useCongratsBadge() {
  const signedIn = useCloud((c) => !!c.user);
  useEffect(() => {
    if (!cloudEnabled || !signedIn) return;
    const check = () => { if (document.visibilityState !== "hidden") void import("../lib/social").then((m) => m.refreshUnseen()).catch(() => {}); };
    const first = setTimeout(check, 1500);
    const id = setInterval(check, CONGRATS_EVERY);
    document.addEventListener("visibilitychange", check);
    return () => { clearTimeout(first); clearInterval(id); document.removeEventListener("visibilitychange", check); };
  }, [signedIn]);
  return useSocial((s) => (signedIn ? s.unseen : 0));
}
const UNIT_COLORS = ["#3b78c2", "#2f9c95", "#5a6b85", "#4a8fd8", "#2a5c99", "#3d8f9e", "#6b7a93", "#3568ad"];
const UNIT_SHADES = ["#2a5c99", "#23807a", "#45536a", "#3573b8", "#1e4677", "#2d717e", "#535f75", "#284f86"];
const OFFSETS = [0, 44, 70, 44, 0, -44, -70, -44];
const MAX_OFFSET = 70;

function usePath(course: Course) {
  const completed = useStore((s) => s.completed);
  const items = useMemo(() => pathItems(course), [course]);
  const done = useMemo(() => doneChecker(items, completed), [items, completed]);
  return { course, items, done, current: currentItemId(items, done) };
}

interface ShellProps {
  view: View; setView(v: View): void;
  onStart(id: string): void; onPractice(mode: PracticeMode): void;
  teacherDraft: string; clearDraft(): void;
}

export function Shell({ view, setView, onStart, onPractice, teacherDraft, clearDraft }: ShellProps) {
  const t = useT(), lang = useLang(), p = useP();
  const avatar = useStore(avatarOf);
  const go = (x: View) => { setView(x); window.scrollTo({ top: 0 }); };
  const tab = parentOf(view);
  const unseen = useCongratsBadge();
  const winter = useWinter();
  const people = (p: PeoplePage) => { useSocial.getState().openPeople(p, true); go("people"); };
  const label = (id: Tab) => (id === "practice" ? t.practiceTab : id === "community" ? p.communityTab : id === "teacher" ? t.teacher : t[id]);
  useEffect(() => { if (view === "league" || view === "feed") rememberSegment(view); }, [view]);
  const nav = TABS.map(({ id, icon }) => (
    <button key={id} className={`nav-btn nav-${id} ${tab === id ? "active" : ""}`} aria-current={tab === id ? "page" : undefined} onClick={() => { if (tab !== id) tier.selection(); go(id === "community" ? (tab === "community" && view !== "people" ? view : lastSegment()) : id); }}>
      <span className="nav-ic">{id === "profile" ? <Avatar a={avatar} size={30} className="nav-avatar" /> : <Icon name={icon} />}
        {id === "teacher" && !TEACHER_ENABLED && <em className="nav-tag">{t.premiumBadge}</em>}
        {id === "community" && unseen > 0 && view !== "feed" && <em className="nav-count" aria-label={t.social.newCongrats(fd(unseen))}>{fd(Math.min(unseen, 99))}</em>}</span>
      <span className="nav-label">{label(id)}</span>
    </button>
  ));
  const segments = (view === "league" || view === "feed") && (
    <div className="seg-switch" role="tablist" aria-label={p.communitySegments}>
      {(["league", "feed"] as const).map((x) => (
        <button key={x} type="button" role="tab" id={`seg-${x}`} aria-selected={view === x} aria-controls="community-panel" className={`seg-btn ${view === x ? "active" : ""}`}
          onClick={() => { if (view !== x) { rememberSegment(x); setView(x); } }}>
          <Icon name={x === "league" ? "podium" : "users"} />{x === "league" ? t.league : t.feedTab}
          {x === "feed" && unseen > 0 && view !== "feed" && <em className="seg-count" aria-label={t.social.newCongrats(fd(unseen))}>{fd(Math.min(unseen, 99))}</em>}
        </button>
      ))}
    </div>
  );
  const screen = view === "learn" ? <Learn onStart={onStart} onQuests={() => go("quests")} onStreak={() => go("profile")} />
    : view === "practice" ? <Practice onPractice={onPractice} onStart={onStart} />
    : view === "league" ? <Leaderboard onLearner={(id) => people({ kind: "learner", id })} />
    : view === "feed" ? <Feed onPeople={people} />
    : view === "people" ? <People onExit={() => go("feed")} />
    : view === "teacher" ? (TEACHER_ENABLED ? <Teacher draft={teacherDraft} clearDraft={clearDraft} /> : <PremiumSoon />)
    : view === "shop" ? <Shop onBack={() => go("profile")} />
    : view === "quests" ? <Quests onBack={() => go("learn")} />
    : <Profile page={view === "friends" || view === "badges" || view === "certificates" || view === "settings" || view === "admin" ? view : "main"} go={go} onPeople={people} />;
  return (
    <div className={`shell ${winter ? "season-winter" : ""}`}>
      {winter && view === "learn" && <Snow />}
      <nav className="sidenav" aria-label={t.learn}>
        <a className="logo" href="#" onClick={(e) => { e.preventDefault(); go("learn"); }}><img src={`${import.meta.env.BASE_URL}img/barfi-logo.webp`} alt="" /><span>{mascot.name[lang]}</span></a>
        {nav}
      </nav>
      <main className="main">
        <Stats className="mobile-only" go={go} />
        <div className={`content view-${view}`}>{segments}{segments ? <div id="community-panel" role="tabpanel" aria-labelledby={`seg-${view}`}><Suspense fallback={<Loading />}>{screen}</Suspense></div> : <Suspense fallback={<Loading />}>{screen}</Suspense>}</div>
      </main>
      <aside className="rail">
        <Stats go={go} />
        <LevelCard />
        <RailCard onStart={onStart} />
        <div className="card rail-quests">
          <div className="card-head"><strong>{t.dailyQuests}</strong><button className="link-btn" onClick={() => go("quests")}>{t.allQuests}</button></div>
          <QuestList compact />
        </div>
        <GoalCard />
        <InstallButton />
        <p className="rail-foot">{t.footer}</p>
      </aside>
      <nav className="bottomnav" aria-label={t.learn}>{nav}</nav>
    </div>
  );
}

function Stats({ className = "", go }: { className?: string; go(v: View): void }) {
  const t = useT(), s = useStore();
  const streak = streakNow(s), lvl = levelOf(s.xp);
  return (
    <div className={`stats ${className}`}>
      <CoursePick />
      <button className={`stat fire ${streak ? "on" : ""}`} onClick={() => go("profile")} title={`${t.streak} · ${s.freezes > 0 ? t.freezeReady : t.freezeEmpty}`}>
        <Flame on={streak > 0} size={26} /><span className="sr-only">{t.streak}: </span><CountUp value={streak} />{s.freezes > 0 && <span className="freeze-dot" role="img" aria-label={t.freezeReady}><Art name="shield" /></span>}
      </button>
      <EnergyStat go={go} />
      <button className="stat gem" onClick={() => go("shop")} title={t.gems}><Icon name="gem" /><span className="sr-only">{t.gems}: </span><CountUp value={gemsOf(s)} /></button>
      <span className="stat xp" title={`${t.levelN(fd(lvl.level))} · ${fd(s.xp)} XP`}><span className="lvl-badge" aria-hidden="true">{fd(lvl.level)}</span><span className="sr-only">{t.levelN(fd(lvl.level))}, {t.xp}: </span><CountUp value={s.xp} /></span>
      <InstallButton compact />
    </div>
  );
}

/** Energy in the top bar: the number (∞ with Barfi Super), and when below full, the time to the next point. */
function EnergyStat({ go }: { go(v: View): void }) {
  const t = useT();
  const stored = useStore((s) => s.energy);
  const plus = useStore((s) => plusOf(s));
  const [now, setNow] = useState(() => Date.now());
  const value = energyOf({ energy: stored }, now);
  useEffect(() => {
    if (plus || value >= MAX_ENERGY) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [plus, value]);
  const next = !plus && value < MAX_ENERGY ? formatCountdown(msToNext(stored, now)) : "";
  const title = plus ? `${t.plusName} · ${t.plusUnlimited}` : next ? `${t.energyLabel} ${fd(value)}/${fd(MAX_ENERGY)} · ${t.nextEnergyIn(fd(next))}` : t.energyFull;
  return (
    <button className={`stat energy-stat ${plus ? "plus" : value === 0 ? "empty" : ""}`} onClick={() => go("shop")} title={title}>
      <Icon name="bolt" /><span className="sr-only">{t.energyLabel}: </span>
      <span>{plus ? "∞" : fd(value)}</span>{next && <small className="energy-next" aria-hidden="true">{fd(next)}</small>}
    </button>
  );
}

function LevelCard() {
  const t = useT(), s = useStore();
  const l = levelOf(s.xp);
  return (
    <div className="card level-card">
      <span className="lvl-badge big">{fd(l.level)}</span>
      <div><strong>{t.levelN(fd(l.level))}</strong><AnimatedBar pct={l.pct} className="level-bar" label={t.xpToNext(fd(l.into), fd(l.need))} /><small>{t.xpToNext(fd(l.into), fd(l.need))}</small></div>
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
  const groupNo = groupOf(course, cur.unit) + 1;
  return (
    <div className="card rail-card">
      <img src={g.image} alt={g.name} loading="lazy" />
      <div><small>{t.unit} {fd(groupNo)} · {g.name}، {g.home}</small><strong>{unit.title}</strong></div>
      <button className="btn primary" onClick={() => onStart(cur.id)}>{t.start}</button>
    </div>
  );
}

function PremiumSoon() {
  const t = useT();
  return (
    <div className="premium-soon">
      <div className="ps-art"><img src={mascotImg("think")} alt="" /><span className="ps-tag"><Art name="sparkles" className="art-lead" />{t.premiumBadge}</span></div>
      <h1>{t.premiumTitle}</h1>
      <p>{t.premiumBody}</p>
      <span className="ps-soon"><Art name="hourglass" className="art-lead" />{t.premiumSoon}</span>
    </div>
  );
}

// The course's lessons load on demand; show Barfi thinking until they arrive.
function Learn({ onStart, onQuests, onStreak }: { onStart(id: string): void; onQuests(): void; onStreak(): void }) {
  const { course, failed, retry } = useCourse();
  // Every hook before the early return: a hook after it crashes React (#310) once the course loads (white page).
  const t = useT();
  if (!course) return <Loading failed={failed} onRetry={retry} />;
  // Pull down on the home screen: merge progress with the cloud, refresh today's missions and new congratulations.
  const refresh = () => Promise.allSettled([
    cloudEnabled ? import("../lib/sync").then((m) => m.syncNow()) : Promise.resolve(),
    cloudEnabled ? import("../lib/social").then((m) => m.refreshUnseen()) : Promise.resolve(),
  ]).then(() => useStore.getState().ensureQuests());
  return <PullToRefresh onRefresh={refresh} label={t.refresh}><PathView course={course} onStart={onStart} onQuests={onQuests} onStreak={onStreak} /></PullToRefresh>;
}

const LAST_CURRENT = "barfi-last-current";

function PathView({ course, onStart, onQuests, onStreak }: { course: Course; onStart(id: string): void; onQuests(): void; onStreak(): void }) {
  const t = useT(), lang = useLang(), s = useStore();
  const { items, done, current } = usePath(course);
  const [pop, setPop] = useState<{ it: PathItem; rect: DOMRect; roomBelow?: number } | null>(null);
  useBack(!!pop, () => setPop(null));
  const offline = useOffline();
  const offlineReady = offline.course === `${course.id}:${lang}` ? offline.items.filter((id) => course.lessons[id] && !done(id)).length : 0;
  // A node that became available since the path was last shown plays its unlock animation once.
  const [unlocking] = useState(() => {
    try {
      const key = `${LAST_CURRENT}:${course.id}`, prev = localStorage.getItem(key);
      if (current) localStorage.setItem(key, current);
      return prev && current && prev !== current ? current : null;
    } catch { return null; }
  });

  useEffect(() => { requestAnimationFrame(() => document.querySelector(".node.current")?.scrollIntoView({ block: "center", behavior: "smooth" })); }, [course.id]);
  useEffect(() => { if (unlocking) { const id = setTimeout(() => burst(document.querySelector(".node.current"), 1.5), 450); return () => clearTimeout(id); } }, [unlocking]);
  useEffect(() => {
    if (!pop) return;
    const close = () => setPop(null);
    const key = (e: KeyboardEvent) => e.key === "Escape" && close();
    const id = setTimeout(() => document.addEventListener("click", close), 0);
    document.addEventListener("keydown", key);
    // The popover sits in the page, below the sticky top bar: close it when the path scrolls instead of letting it slide under.
    const stopScroll = closeOnScroll(close);
    return () => { clearTimeout(id); document.removeEventListener("click", close); document.removeEventListener("keydown", key); stopScroll(); };
  }, [pop]);

  const title = (it: PathItem) => (it.kind === "lesson" ? course.lessons[it.id].title : it.kind === "review" ? t.review : it.scope === "final" ? t.finalExam : t.exam);
  const multi = course.sections.length > 1;
  const g = goalOf(s);
  return (
    <>
      {/* The path and the next lesson come first: greeting and missions share one compact row above it; the weekly
          recap (only in its week, dismissible) sits right under that row. */}
      <div className="home-head">
        <div className="greet compact"><img src={`${import.meta.env.BASE_URL}img/barfi-logo.webp`} alt="" /><div className="bubble"><strong>{t.hiName(s.profile!.name)}</strong> <span>{xpToday(s) >= g.xp ? t.goalDone : `${t.dailyGoal}: ${fd(xpToday(s))} / ${fd(g.xp)} XP`}</span>
          {freezeCovering(s.streak, s.freezes, today()) && <small className="freeze-note"><Art name="shield" className="art-lead" />{t.freezeCovering}</small>}</div></div>
        <MissionPill onAll={onQuests} className="mobile-quests-pill" />
      </div>
      <WeeklyRecapSlot course={course} />
      {course.sections.map((sec, si) => {
        const secItems = items.filter((it) => it.section === si);
        const secDone = secItems.filter((it) => done(it.id)).length;
        const open = sectionUnlocked(items, si, done);
        const next = course.sections[si + 1];
        const head = multi && (
          <header className={`section-head ${open ? "" : "locked"} ${secDone === secItems.length ? "complete" : ""}`}>
            <span className="section-level">{sec.level}</span>
            <div><small>{t.sectionN(fd(si + 1))} · {t.unitProgress(fd(secDone), fd(secItems.length))}</small><h2>{sec.title}</h2>
              {!open && <p>{sec.description}</p>}
              <AnimatedBar pct={secItems.length ? secDone / secItems.length : 0} className="section-bar" label={t.unitProgress(fd(secDone), fd(secItems.length))} /></div>
            {!open && <Icon name="lock" />}
          </header>
        );
        // Only the first locked section explains the jump; the ones after it keep a small button.
        const firstLocked = si > 0 && sectionUnlocked(items, si - 1, done);
        if (!open) return (
          <section key={sec.id} className="section locked" aria-label={`${t.sectionN(fd(si + 1))}: ${sec.title}`}>
            {head}
            <div className={`jump-card ${firstLocked ? "" : "compact"}`}>
              {firstLocked && <p><strong>{t.jumpQ}</strong> {t.sectionLocked}</p>}
              <small>{t.chaptersN(fd(sec.units.length))} · {t.lessonsN(fd(sec.units.reduce((n, u) => n + course.units[u].lessons.length, 0)))}</small>
              <button className={`btn ${firstLocked ? "primary" : ""} jump-btn`} onClick={() => onStart(`${JUMP_PREFIX}${sec.id}`)}>{t.jumpHere}</button>
              {firstLocked && <small className="jump-hint">{t.jumpHint}</small>}
            </div>
          </section>
        );
        return (
          <section key={sec.id} className="section" aria-label={multi ? `${t.sectionN(fd(si + 1))}: ${sec.title}` : undefined}>
            {head}
      {sec.groups.map((g) => {
        const group = course.groups[g];
        const first = course.units[group.units[0]];
        const groupItems = items.filter((it) => group.units.includes(it.unit));
        const doneCount = groupItems.filter((it) => done(it.id)).length;
        // Odd units curve the other way, so the side beside the curve stays free for the guide.
        const dir = g % 2 === 0 ? 1 : -1;
        let i = -1;
        return (
          <section key={group.id} className={`unit ${doneCount === groupItems.length ? "complete" : ""}`} style={{ "--unit": UNIT_COLORS[g % 8], "--unit-shade": UNIT_SHADES[g % 8] } as React.CSSProperties}>
            <header className="unit-banner">
              <div><small>{t.unit} {fd(g + 1)} <span className="unit-count">{t.unitProgress(fd(doneCount), fd(groupItems.length))}</span></small><h2>{group.title}</h2><p>{group.description}</p>
                <AnimatedBar pct={doneCount / groupItems.length} className="unit-bar" label={t.unitProgress(fd(doneCount), fd(groupItems.length))} /></div>
              {(() => { const guide = guideFor(course, first.id, lang); return <img src={guide.image} alt={guide.name} title={`${guide.name} · ${guide.home}`} loading="lazy" />; })()}
            </header>
            <UnitPath sig={groupItems.map((it) => (done(it.id) ? "d" : it.id === current ? "c" : "l")).join("")}>
              {group.units.map((u) => {
                const chapter = course.units[u];
                const guide = guideFor(course, chapter.id, lang);
                const chapterItems = groupItems.filter((it) => it.unit === u);
                let mascotPlaced = false;
                return (
                  <Fragment key={chapter.id}>
                    {group.units.length > 1 && <div className="chapter-divider"><span>{chapter.title}</span></div>}
                    {chapterItems.map((it) => {
                      i++;
                      const x = OFFSETS[i % 8] * dir;
                      const status = done(it.id) ? "done" : it.id === current ? "current" : "locked";
                      const ic: IconName = status === "locked" ? (it.kind === "exam" ? "trophy" : "lock") : status === "done" && it.kind === "lesson" ? "check" : it.kind === "exam" ? "trophy" : it.kind === "review" ? "dumbbell" : "star";
                      const kindClass = it.kind === "review" ? "special" : it.kind === "exam" ? `legendary${it.scope === "final" ? " final" : ""}` : "";
                      // The chapter's guide stands beside the node furthest out, on the opposite side, so it never covers a node.
                      const showMascot = !mascotPlaced && Math.abs(x) === MAX_OFFSET;
                      if (showMascot) mascotPlaced = true;
                      return (
                        <Fragment key={it.id}>
                          {showMascot && <div className="mascot-slot" aria-hidden="true"><span className={`path-mascot ${x > 0 ? "left" : "right"}`}><Character src={u === 0 ? mascotImg("wave") : guide.image} /></span></div>}
                          <div className="node-row" style={{ "--x": `${x}px` } as React.CSSProperties}>
                            {status === "current" && <span className="start-bubble">{t.start}</span>}
                            <button data-status={status} className={`node ${status} ${it.kind} ${kindClass} ${unlocking === it.id ? "unlocking" : ""}`} aria-label={`${title(it)}${kindClass ? ` · ${it.kind === "review" ? t.special : t.legendary}` : ""}`}
                              onClick={(e) => { e.stopPropagation(); setPop({ it, rect: e.currentTarget.getBoundingClientRect(), roomBelow: (e.currentTarget.closest("section")?.getBoundingClientRect().bottom ?? Infinity) - e.currentTarget.getBoundingClientRect().bottom }); }}><Icon name={ic} /></button>
                          </div>
                        </Fragment>
                      );
                    })}
                  </Fragment>
                );
              })}
            </UnitPath>
          </section>
        );
      })}
            {next && secDone < secItems.length && (
              <div className="jump-card end">
                <p><strong>{t.jumpQ}</strong> {t.jumpEnd}</p>
                <button className="btn jump-btn" onClick={() => onStart(`${JUMP_PREFIX}${next.id}`)}>{t.jumpHere}</button>
                <small className="jump-hint">{t.jumpHint}</small>
              </div>
            )}
          </section>
        );
      })}
      {!current && <div className="course-done"><img src={mascotImg("celebrate")} alt="" /><p>{t.courseDone}</p></div>}
      {offlineReady > 0 && <div className="offline-row"><span className="offline-chip" role="status"><Art name="wifi" className="art-lead" />{t.offlineLessons(fd(offlineReady))}</span></div>}
      <div className="mobile-widget home-streak"><StreakWidget onOpen={onStreak} /></div>
      {current && !pop && <NextLessonBar course={course} items={items} current={current} started={items.some((it) => done(it.id))} onStart={onStart} />}
      {pop && <Popover {...pop} title={title(pop.it)} locked={!isUnlocked(items, pop.it.id, done)} isDone={done(pop.it.id)} replayPaid={dailyOf(s).replays.includes(pop.it.id)} color={UNIT_COLORS[groupOf(course, pop.it.unit) % 8]}
        sub={pop.it.kind === "lesson" ? t.lessonOf(fd(pop.it.index + 1), fd(pop.it.count)) : `${pop.it.kind === "review" ? t.special : t.legendary} · ${pop.it.kind === "exam" && pop.it.scope === "final" ? course.sections[pop.it.section].title : course.units[pop.it.unit].title}`} onStart={() => onStart(pop.it.id)} />}
    </>
  );
}

/** The next lesson, one tap away: docked above the bottom bar on phones, so it is on screen wherever the path is scrolled. */
function NextLessonBar({ course, items, current, started, onStart }: { course: Course; items: PathItem[]; current: string; started: boolean; onStart(id: string): void }) {
  const t = useT(), p = useP();
  const it = items.find((x) => x.id === current);
  if (!it) return null;
  const name = it.kind === "lesson" ? course.lessons[it.id]?.title : it.kind === "review" ? t.review : it.scope === "final" ? t.finalExam : t.exam;
  const sub = it.kind === "lesson" ? `${p.nextLesson} · ${t.lessonOf(fd(it.index + 1), fd(it.count))}` : `${p.nextLesson} · ${course.units[it.unit].title}`;
  return (
    <div className="next-cta" style={{ "--unit": UNIT_COLORS[groupOf(course, it.unit) % 8] } as React.CSSProperties}>
      <div className="nc-text"><small>{sub}</small><strong><Bidi text={name} /></strong></div>
      <button type="button" className="btn primary nc-btn" onClick={() => onStart(it.id)}>{started ? t.continue : t.start}</button>
    </div>
  );
}

/** The nodes of one unit, joined by connectors drawn from their measured centres (done segments filled in). */
function UnitPath({ children, sig }: { children: React.ReactNode; sig: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [segs, setSegs] = useState<{ d: string; state: string }[]>([]);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const box = el.getBoundingClientRect();
      const nodes = [...el.querySelectorAll<HTMLElement>(".node")];
      const pts = nodes.map((n) => { const r = n.getBoundingClientRect(); return { x: r.left - box.left + r.width / 2, y: r.top - box.top + r.height / 2, s: n.dataset.status ?? "locked" }; });
      setSize({ w: box.width, h: box.height });
      setSegs(pts.slice(1).map((p, i) => {
        const a = pts[i], my = (a.y + p.y) / 2;
        return { d: `M${a.x.toFixed(1)} ${a.y.toFixed(1)} C${a.x.toFixed(1)} ${my.toFixed(1)} ${p.x.toFixed(1)} ${my.toFixed(1)} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`, state: a.s === "done" && p.s === "done" ? "done" : a.s === "done" && p.s === "current" ? "active" : "locked" };
      }));
    };
    measure();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [sig]);
  return (
    <div className="unit-path" ref={ref}>
      <svg className="connectors" width={size.w} height={size.h} aria-hidden="true">
        {segs.map((s, i) => <path key={i} d={s.d} className={`seg ${s.state}`} />)}
      </svg>
      {children}
    </div>
  );
}

function Popover({ it, rect, roomBelow = Infinity, title, sub, locked, isDone, replayPaid, color, onStart }: { it: PathItem; rect: DOMRect; roomBelow?: number; title: string; sub: string; locked: boolean; isDone: boolean; replayPaid: boolean; color: string; onStart(): void }) {
  const t = useT();
  const w = Math.min(300, window.innerWidth - 24);
  const left = Math.max(12, Math.min(window.innerWidth - w - 12, rect.left + rect.width / 2 - w / 2));
  const xp = isDone ? (replayPaid ? 0 : XP.replay) : XP[it.kind];
  // The last node of a unit (its exam) has the next unit's banner right below it: open upward there,
  // so the card never slides under that banner.
  const above = roomBelow < 190;
  return (
    <div className={`popover ${locked ? "locked" : ""} ${above ? "above" : ""}`} onClick={(e) => e.stopPropagation()}
      style={{ top: above ? rect.top + window.scrollY - 12 : rect.bottom + window.scrollY + 12, left, width: w, "--unit": locked ? "var(--line)" : color, "--arrow": `${rect.left + rect.width / 2 - left}px` } as React.CSSProperties}>
      <strong>{title}</strong><p>{locked ? t.lockedHint : sub}</p>
      {locked ? <button className="btn" disabled>{t.locked}</button>
        : <button className="btn white" ref={(b) => b?.focus({ preventScroll: true })} onClick={onStart}>{isDone ? t.practice : t.start} +{fd(xp)} XP</button>}
    </div>
  );
}
