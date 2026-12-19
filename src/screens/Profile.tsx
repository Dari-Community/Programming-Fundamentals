// Profile: character, level, stats, calendar, course progress, and links to the badges, friends and settings pages.
// Badges, "Barfi's friends" (the four guides) and settings are pages of their own. Loaded on demand.
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useStore, streakNow, GOALS, avatarOf, syncedOf, gemsOf, type ThemeMode } from "../store";
import { Icon, useT, useLang, useOutline, mascot, type IconName, Art } from "../components/ui";
import { fd, today, weave } from "../lib/text";
import { PALETTE, confetti } from "../lib/fx";
import { TONE_SEED } from "../lib/sound";
import { PULSE_SEED, haptic, tier } from "../lib/haptics";
import { TIER_SEED } from "../lib/levels";
import { levelOf } from "../lib/levels";
import { courseStats, achievementStats } from "../lib/stats";
import { ACHIEVEMENTS } from "../lib/achievements";
import { THEMES } from "../lib/shop";
import { THEME_LEVELS, themeUnlocked } from "../lib/themes";
import { useX } from "../i18n/extra";
import { CARD_TEXT } from "../share/text";
import { doneTracks } from "../share/milestones";
import { ResetConfirm } from "../components/ResetUndo";
import { useBack } from "../lib/back";
import { listVoices, say, canSpeak, type Voice } from "../lib/speech";
import { FriendStreaksLine } from "../components/FriendStreaks";
import { guideFor } from "../guides";
import { characters, groupOf, img, getOutline, COURSE_IDS } from "../content";
import { Avatar } from "../components/Avatar";
import { AvatarBuilder } from "../components/AvatarBuilder";
import { BadgeGrid } from "../components/BadgeGrid";
import { AvatarDecor } from "../components/ShopArt";
import { InstallButton } from "../components/Install";
import { AccountSection } from "../components/Account";
import { AnimatedBar, CountUp } from "../components/motion";
import { StreakCalendar, WeekChart } from "../components/StreakCalendar";
import { enableReminders, notificationsSupported, startReminders } from "../lib/reminders";
import { cloudEnabled, useCloud } from "../lib/supabase";
import { isNative } from "../lib/platform";
import { profileLink } from "../lib/profileLink";
import type { PeoplePage } from "../lib/socialStore";
import { Mascot } from "../mascot";
import { Live3D, StillArt } from "../three/Live3D";
import type { CharacterId } from "../three/CharacterStage";
import { useC } from "../i18n/celebrate";
import { useSeasonPrefs } from "../celebrate/season";

type Page = "main" | "friends" | "badges" | "certificates" | "settings" | "admin";
type Go = (v: "profile" | "friends" | "badges" | "certificates" | "settings" | "shop" | "admin") => void;
const Admin = lazy(() => import("./Admin"));
const InviteEntry = lazy(() => import("../components/StudyBuddies").then((m) => ({ default: m.InviteEntry })));
const ShareGallery = lazy(() => import("../share/ShareMoments").then((m) => ({ default: m.ShareGallery })));

export default function Profile({ page, go, onPeople }: { page: Page; go: Go; onPeople?(p: PeoplePage): void }) {
  const back = () => go("profile");
  if (page === "admin") return <Suspense fallback={null}><Admin onBack={back} /></Suspense>;
  return page === "friends" ? <Friends onBack={back} /> : page === "badges" ? <Badges onBack={back} /> : page === "certificates" ? <Certificates onBack={back} /> : page === "settings" ? <Settings onBack={back} /> : <ProfileMain go={go} onPeople={onPeople} />;
}

/** Followers, following and courses in one row, then Find friends and sharing the profile (signed-in learners). */
function FollowCard({ onPeople, courses }: { onPeople(p: PeoplePage): void; courses: number }) {
  const t = useT();
  const me = useCloud((c) => c.user?.id ?? null);
  const [counts, setCounts] = useState<{ followers: number; following: number } | null>(null);
  const [sheet, setSheet] = useState(false);
  useEffect(() => {
    if (!me) return;
    let live = true;
    void import("../lib/social").then((m) => m.loadProfile(me)).then((r) => { if (live && r.status === "ok" && r.data) setCounts({ followers: r.data.followers, following: r.data.following }); });
    return () => { live = false; };
  }, [me]);
  if (!cloudEnabled || !me) return null;
  const n = (v: number | undefined) => (v === undefined ? "–" : fd(v));
  // The phone's own share sheet first (the Android app, or a browser that has one); otherwise Barfi's own sheet.
  const share = async () => {
    const st = useStore.getState();
    const msg = shareMessage(t, st);
    const url = profileLink(me);
    if (isNative()) {
      try { const { Share } = await import("@capacitor/share"); await Share.share({ title: "Barfi", text: msg, url, dialogTitle: t.shareTitle }); return; }
      catch (e) { if (String((e as Error)?.message ?? e).toLowerCase().includes("cancel")) return; }
    } else if (typeof navigator.share === "function") {
      try { await navigator.share({ title: "Barfi", text: msg, url }); return; }
      catch (e) { if ((e as Error)?.name === "AbortError") return; }
    }
    setSheet(true);
  };
  return (
    <>
      <div className="card follow-card">
        <button type="button" onClick={() => onPeople({ kind: "list", id: me, which: "followers" })}><strong>{n(counts?.followers)}</strong><span>{t.social.followers}</span></button>
        <button type="button" onClick={() => onPeople({ kind: "list", id: me, which: "following" })}><strong>{n(counts?.following)}</strong><span>{t.social.following}</span></button>
        <button type="button" onClick={() => document.getElementById("my-courses")?.scrollIntoView({ behavior: "smooth", block: "start" })}><strong>{fd(courses)}</strong><span>{t.coursesCount}</span></button>
      </div>
      <div className="profile-actions">
        <button type="button" className="btn primary find-friends-btn" onClick={() => onPeople({ kind: "find" })}><Art name="compass" className="art-lead" />{t.social.findFriends}</button>
        <button type="button" className="btn share-btn" onClick={() => void share()} aria-label={t.shareTitle}><span className="share-glyph" aria-hidden="true">⤴</span>{t.shareProfile}</button>
      </div>
      {sheet && <ShareSheet id={me} onClose={() => setSheet(false)} />}
    </>
  );
}

const shareMessage = (t: ReturnType<typeof useT>, s: ReturnType<typeof useStore.getState>) =>
  t.shareText(s.profile?.name ?? "", fd(levelOf(s.xp).level), fd(streakNow(s)));

/** Barfi's own share sheet, for browsers with no share sheet: copy the link or send it straight to a messenger. */
function ShareSheet({ id, onClose }: { id: string; onClose(): void }) {
  const t = useT();
  const s = useStore();
  const [copied, setCopied] = useState(false);
  const url = profileLink(id);
  const text = shareMessage(t, s);
  const open = (href: string) => window.open(href, "_blank", "noopener");
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); } catch {
      const el = document.createElement("textarea"); el.value = url; document.body.appendChild(el); el.select(); document.execCommand("copy"); el.remove();
    }
    setCopied(true); haptic.tap(); setTimeout(() => setCopied(false), 1800);
  };
  const enc = encodeURIComponent;
  return (
    <div className="modal sheet-modal" onClick={onClose}>
      <section className="modal-card share-card" role="dialog" aria-modal="true" aria-labelledby="share-title" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="cs-close" onClick={onClose} aria-label={t.close}>×</button>
        <div className="share-head">
          <span className="share-ic" aria-hidden="true"><Art name="rocket" /></span>
          <div><h3 id="share-title">{t.shareTitle}</h3><p>{t.shareSub}</p></div>
        </div>
        <div className="share-link">
          <input readOnly dir="ltr" value={url} aria-label={t.shareTitle} onFocus={(e) => e.currentTarget.select()} />
          <button type="button" className={`btn small ${copied ? "primary" : ""}`} onClick={() => void copy()}>{copied ? t.copied : t.copyLink}</button>
        </div>
        <div className="share-apps">
          <button type="button" className="share-app wa" onClick={() => open(`https://wa.me/?text=${enc(`${text}\n${url}`)}`)}><span>W</span>WhatsApp</button>
          <button type="button" className="share-app tg" onClick={() => open(`https://t.me/share/url?url=${enc(url)}&text=${enc(text)}`)}><span>✈</span>Telegram</button>
          <button type="button" className="share-app fb" onClick={() => open(`https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`)}><span>f</span>Facebook</button>
          <button type="button" className="share-app x" onClick={() => open(`https://x.com/intent/post?text=${enc(text)}&url=${enc(url)}`)}><span>𝕏</span>X</button>
        </div>
      </section>
    </div>
  );
}

function BackLink({ onBack }: { onBack(): void }) {
  const t = useT();
  return <button className="link-btn back-link" onClick={onBack}>‹ {t.profile}</button>;
}

function ProfileMain({ go, onPeople }: { go: Go; onPeople?(p: PeoplePage): void }) {
  const t = useT(), s = useStore(), lang = useLang();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(avatarOf(s));
  const [nameEdit, setNameEdit] = useState<string | null>(null);
  const lvl = levelOf(s.xp);
  const courses = courseStats(s.completed, lang);
  const certCount = useMemo(() => COURSE_IDS.reduce((n, c) => n + doneTracks(getOutline(c, lang), s.completed).length, 0), [s.completed, lang]);
  const stats = achievementStats(s);
  // The "why" the learner gave, in the words of their course (the alphabet counts as English's first part).
  const reasonList = s.course === "code" ? (t.onb.reasons as [string, string][]) : t.whyBy[s.course as "en" | "ds" | "abc"]?.reasons ?? (t.onb.reasons as [string, string][]);
  const reason = reasonList[s.profile?.reason ?? 3];
  const box = (ic: IconName | string, val: number, label: string, cls: string) => (
    <div className={`card stat-box ${cls}`}>{ic.length > 2 ? <Icon name={ic as IconName} /> : <span className="emoji-ic">{ic}</span>}<strong><CountUp value={val} from={0} /></strong><span>{label}</span></div>
  );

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

  const unlocked = new Set(s.achievements ?? []);
  const earned = ACHIEVEMENTS.filter((a) => unlocked.has(a.id));

  return (
    <>
      <div className="card profile-hero">
        <button className={`avatar-edit frame-${s.equipped?.frame ?? "none"}`} onClick={() => { setDraft(avatarOf(s)); setEditing(true); }} aria-label={t.editCharacter}>
          <Avatar a={avatarOf(s)} size={112} /><AvatarDecor frame={s.equipped?.frame} badge={s.equipped?.badge} size={112} /><span className="avatar-pen" aria-hidden="true"><Art name="pencil" /></span>
        </button>
        <div className="profile-info">
          {nameEdit === null
            ? <h1>{s.profile?.name} <button className="link-btn" onClick={() => setNameEdit(s.profile?.name ?? "")}>{t.editName}</button></h1>
            : <form className="name-form" onSubmit={(e) => { e.preventDefault(); if (nameEdit.trim()) s.setName(nameEdit.trim()); setNameEdit(null); }}>
                <input className="answer-input" aria-label={t.yourName} value={nameEdit} maxLength={24} dir="auto" autoFocus onChange={(e) => setNameEdit(e.target.value)} />
                <button className="btn primary small">{t.saveCharacter}</button>
              </form>}
          <span><Art name={reason[0]} className="art-lead" />{reason[1]}</span>
          <div className="hero-level"><span className="lvl-badge">{fd(lvl.level)}</span><AnimatedBar pct={lvl.pct} className="level-bar light" label={t.xpToNext(fd(lvl.into), fd(lvl.need))} /></div>
          <small className="hero-sub">{t.xpToNext(fd(lvl.into), fd(lvl.need))}</small>
          <div className="hero-actions">
            <button className="btn white small" onClick={() => { setDraft(avatarOf(s)); setEditing(true); }}><Art name="palette" className="art-lead" />{t.editCharacter}</button>
            <button className="btn white small" onClick={() => go("shop")}><Art name="gem" className="art-lead" />{t.shop} ({fd(gemsOf(s))})</button>
          </div>
        </div>
      </div>

      {/* Certificates: one card right under the name card; it opens the page with all of them. */}
      <button className="card link-card certs-link" onClick={() => go("certificates")}>
        <span className="certs-seal" aria-hidden="true" />
        <span className="lc-main"><strong>{CARD_TEXT[lang].certsTitle}</strong><small>{certCount ? fd(certCount) : CARD_TEXT[lang].noCerts}</small></span><span className="lc-arrow" aria-hidden="true">‹</span>
      </button>

      {onPeople && <FollowCard onPeople={onPeople} courses={courses.filter((c) => c.done > 0).length} />}
      {onPeople && cloudEnabled && <Suspense fallback={null}><InviteEntry /></Suspense>}
      {onPeople && cloudEnabled && <FriendStreaksLine onOpen={() => onPeople({ kind: "find" })} />}

      <h2 className="section-title">{t.stats}</h2>
      <div className="stat-grid">
        {box("fire", streakNow(s), t.streak, "fire")}
        {box("bolt", s.xp, t.totalXpLabel, "gem")}
        {box("star", stats.lessons, t.lessons, "star")}
        {box("trophy", stats.examsPassed, t.units, "trophy")}
      </div>

      <h2 className="section-title">{t.calendar}</h2>
      <StreakCalendar />

      <h2 className="section-title" id="my-courses">{t.progress}</h2>
      <div className="card course-progress">
        {courses.map((c) => (
          <button key={c.id} className="cp-row" onClick={() => s.setCourse(c.id)}>
            <span className="cp-emoji" aria-hidden="true"><Art name={t.courses[c.id][0]} /></span>
            <span className="cp-main"><strong>{t.courses[c.id][1]}</strong><small>{t.lessonsDoneOf(fd(c.done), fd(c.total))}</small>
              <AnimatedBar pct={c.done / c.total} label={t.lessonsDoneOf(fd(c.done), fd(c.total))} /></span>
          </button>
        ))}
      </div>

      <button className="card link-card badges-link" onClick={() => go("badges")}>
        <span className="bl-icons" aria-hidden="true">{[...earned, ...ACHIEVEMENTS.filter((x) => !unlocked.has(x.id))].slice(0, 4).map((a) => <span key={a.id} className={unlocked.has(a.id) ? "on" : ""}><Art name={a.icon} /></span>)}</span>
        <span className="lc-main"><strong>{t.achievements}</strong><small>{fd(unlocked.size)}/{fd(ACHIEVEMENTS.length)}</small></span><span className="lc-arrow" aria-hidden="true">‹</span>
      </button>

      <button className="card friends-link" onClick={() => go("friends")}>
        <span className="fl-faces">{characters.guides.map((c) => <Mascot key={c.id} src={img(c.image)} still tappable={false} />)}</span>
        <strong>{t.friendsLink}</strong><span aria-hidden="true">‹</span>
      </button>

      <button className="card link-card settings-link" onClick={() => go("settings")}>
        <span className="lc-ic" aria-hidden="true"><Art name="gear" /></span>
        <span className="lc-main"><strong>{t.settings}</strong><small>{t.settingsSub}</small></span><span className="lc-arrow" aria-hidden="true">‹</span>
      </button>

      <AdminLink onOpen={() => go("admin")} />

      <AppFooter />
    </>
  );
}

/** The admin page's entry point, shown only when the server says the signed-in learner is an admin. */
function AdminLink({ onOpen }: { onOpen(): void }) {
  const x = useX().admin;
  const me = useCloud((c) => c.user?.id ?? null);
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    setAdmin(false);
    if (!cloudEnabled || !me) return;
    let live = true;
    void import("../lib/admin").then((m) => m.isAdmin()).then((ok) => { if (live) setAdmin(ok); });
    return () => { live = false; };
  }, [me]);
  if (!admin) return null;
  return (
    <button className="card link-card admin-link" onClick={onOpen}>
      <span className="lc-ic" aria-hidden="true"><Art name="chart" /></span>
      <span className="lc-main"><strong>{x.entry}</strong><small>{x.entrySub}</small></span><span className="lc-arrow" aria-hidden="true">‹</span>
    </button>
  );
}

function AppFooter() {
  const taps = useRef<number[]>([]);
  const armed = useRef(0);
  const hold = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [open, setOpen] = useState(false);
  const tap = () => {
    const now = Date.now();
    taps.current = [...taps.current.filter((x) => now - x < 4000), now];
    if (taps.current.length >= 7) { armed.current = now; taps.current = []; haptic.tap(); }
  };
  const release = () => { if (hold.current) clearTimeout(hold.current); hold.current = null; };
  const press = () => {
    release();
    if (!armed.current || Date.now() - armed.current > 20000) return;
    hold.current = setTimeout(() => { armed.current = 0; hold.current = null; setOpen(true); haptic.celebrate(); confetti(160); }, 3000);
  };
  useEffect(() => release, []);
  const key = PALETTE.join("");
  return (
    <>
      <div className="app-footer">
        <img src={`${import.meta.env.BASE_URL}img/barfi-logo.webp`} alt="" draggable={false} onPointerDown={press} onPointerUp={release} onPointerLeave={release} onPointerCancel={release} onContextMenu={(e) => e.preventDefault()} />
        <button type="button" className="app-version" onClick={tap} dir="ltr">Barfi v{__APP_VERSION__}</button>
      </div>
      {!isNative() && <RefreshButton />}
      {open && (
        <div className="reveal-card" role="dialog" aria-modal="true" onClick={() => setOpen(false)}>
          <div className="card reveal-inner">
            <img className="reveal-face" src={`${import.meta.env.BASE_URL}img/aurora.webp`} alt="" />
            <p dir="ltr" lang="en">{weave(TONE_SEED, key)}</p>
            <p dir="rtl" lang="fa">{weave(PULSE_SEED, key)}</p>
            <p dir="rtl" lang="ps">{weave(TIER_SEED, key)}</p>
          </div>
        </div>
      )}
    </>
  );
}

/** All certificates (and the share cards), on their own page. */
function Certificates({ onBack }: { onBack(): void }) {
  return (
    <>
      <BackLink onBack={onBack} />
      <Suspense fallback={null}><ShareGallery /></Suspense>
    </>
  );
}

function Badges({ onBack }: { onBack(): void }) {
  const t = useT(), s = useStore();
  const unlocked = new Set(s.achievements ?? []);
  return (
    <>
      <BackLink onBack={onBack} />
      <h1 className="page-title">{t.badgesTitle} <small className="muted">{fd(unlocked.size)}/{fd(ACHIEVEMENTS.length)}</small></h1>
      <BadgeGrid />
      <h2 className="section-title">{t.weeklyActivity}</h2>
      <WeekChart />
    </>
  );
}

/** Website only: drop the offline copy and reload, so the newest changes show right away (lib/hardRefresh.ts). */
function RefreshButton() {
  const x = useX().update;
  const [busy, setBusy] = useState(false);
  return (
    <button type="button" className="app-refresh" disabled={busy} onClick={() => { tier.selection(); setBusy(true); void import("../lib/hardRefresh").then((m) => m.hardRefresh()); }}>
      <span aria-hidden="true">⟳</span>{busy ? x.refreshing : x.refresh}
    </button>
  );
}

function Settings({ onBack }: { onBack(): void }) {
  const t = useT(), s = useStore(), x = useX();
  const myLevel = levelOf(s.xp).level;
  const [confirmReset, setConfirmReset] = useState(false);
  useBack(confirmReset, () => setConfirmReset(false));
  const [remNote, setRemNote] = useState<string | null>(null);
  const toggleReminders = async (on: boolean) => {
    setRemNote(null);
    if (!on) { s.setReminders(false); if (isNative()) startReminders(); return; }
    const r = await enableReminders();
    if (r === "granted") { s.setReminders(true); startReminders(); }
    else setRemNote(r === "unsupported" ? t.remindersUnsupported : isNative() ? x.remindersDeniedNative : t.remindersDenied);
  };
  return (
    <>
      <BackLink onBack={onBack} />
      <h1 className="page-title">{t.settings}</h1>
      <h3 className="sub-title">{t.changeGoal}</h3>
      <div className="goal-chips">{GOALS.map((g, i) => (
        <button key={i} className={`chip-btn ${i === (s.profile?.goal ?? 1) ? "active" : ""}`} aria-pressed={i === (s.profile?.goal ?? 1)} onClick={() => { tier.selection(); s.setGoal(i); }}><strong>{t.onb.goals[i]}</strong><small>{t.onb.minutes(fd(g.min))}</small></button>
      ))}</div>

      <h3 className="sub-title">{t.language}</h3>
      <div className="lang-choices small">
        <button className={`lang-card ${s.language === "fa" ? "active" : ""}`} aria-pressed={s.language === "fa"} onClick={() => s.setLanguage("fa")}><span className="lang-big">فارسی</span></button>
        <button className={`lang-card ${s.language === "ps" ? "active" : ""}`} lang="ps" aria-pressed={s.language === "ps"} onClick={() => s.setLanguage("ps")}><span className="lang-big">پښتو</span></button>
      </div>

      <h3 className="sub-title">{t.appearance}</h3>
      <div className="goal-chips three">{(["system", "light", "dark"] as ThemeMode[]).map((m) => (
        <button key={m} className={`chip-btn ${s.themeMode === m ? "active" : ""}`} aria-pressed={s.themeMode === m} onClick={() => { tier.selection(); s.setThemeMode(m); }}><strong><Art name={m === "dark" ? "moon" : m === "light" ? "sun" : "phone"} className="art-lead" />{t.themeModes[m]}</strong></button>
      ))}</div>
      <h3 className="sub-title">{t.accentTheme}</h3>
      <p className="hint-line">{x.themeByLevelHint}</p>
      <div className="theme-swatches">{THEMES.map((th) => {
        const open = themeUnlocked(th, myLevel, s.owned ?? []);
        const lockText = x.themeUnlocksAt(fd(THEME_LEVELS[th]));
        return <button key={th} className={`theme-swatch th-${th} ${s.equipped?.theme === th ? "active" : ""} ${open ? "" : "locked"}`} aria-pressed={s.equipped?.theme === th} disabled={!open}
          onClick={() => s.equip({ theme: th })} title={open ? t.themes[th] : `${t.themes[th]} · ${lockText}`}><span />{t.themes[th]}
          {!open && <small className="swatch-lock"><Art name="lock" className="art-lead" />{lockText}</small>}</button>;
      })}</div>

      <h3 className="sub-title">{t.sound}</h3>
      <div className="goal-chips two">
        <button className={`chip-btn ${s.sound ? "active" : ""}`} aria-pressed={s.sound} onClick={() => { tier.selection(); s.setSound(true); }}><strong><Art name="speaker" className="art-lead" />{t.soundOn}</strong></button>
        <button className={`chip-btn ${!s.sound ? "active" : ""}`} aria-pressed={!s.sound} onClick={() => { tier.selection(); s.setSound(false); }}><strong><Art name="speaker-off" className="art-lead" />{t.soundOff}</strong></button>
      </div>
      <VoicePicker />
      {typeof navigator !== "undefined" && typeof navigator.vibrate === "function" && <>
        <h3 className="sub-title">{t.haptics}</h3>
        <div className="goal-chips two">
          <button className={`chip-btn ${s.haptics ? "active" : ""}`} aria-pressed={s.haptics} onClick={() => { tier.selection(); s.setHaptics(true); }}><strong><Art name="vibrate" className="art-lead" />{t.on}</strong></button>
          <button className={`chip-btn ${!s.haptics ? "active" : ""}`} aria-pressed={!s.haptics} onClick={() => { tier.selection(); s.setHaptics(false); }}><strong><Art name="bell-off" className="art-lead" />{t.off}</strong></button>
        </div>
      </>}
      <WinterSetting />
      {notificationsSupported() && <>
        <h3 className="sub-title">{isNative() ? x.remindersTitle : t.reminders}</h3>
        <div className="card reminder-card">
          <p>{isNative() ? x.remindersNativeHint : t.remindersHint}</p>
          <div className="goal-chips two">
            <button className={`chip-btn ${s.reminders ? "active" : ""}`} aria-pressed={s.reminders} onClick={() => { tier.selection(); toggleReminders(true); }}><strong><Art name="bell" className="art-lead" />{t.on}</strong></button>
            <button className={`chip-btn ${!s.reminders ? "active" : ""}`} aria-pressed={!s.reminders} onClick={() => { tier.selection(); toggleReminders(false); }}><strong><Art name="bell-off" className="art-lead" />{t.off}</strong></button>
          </div>
          {remNote && <p className="backup-note bad" role="status">{remNote}</p>}
        </div>
      </>}

      <AccountSection />
      <Backup />

      <InstallButton />
      <button className="btn danger-outline reset-wide" onClick={() => setConfirmReset(true)}>{t.reset}</button>
      {confirmReset && <ResetConfirm onClose={() => setConfirmReset(false)} />}
    </>
  );
}

function Friends({ onBack }: { onBack(): void }) {
  const t = useT(), lang = useLang(), course = useOutline();
  return (
    <>
      <BackLink onBack={onBack} />
      <h1 className="page-title">{t.friendsTitle}</h1><p className="page-sub">{t.friendsSub}</p>
      <FriendsStage />
      <article className="card friend mascot-card"><StillArt src={img(mascot.images.wave)} className="friend-still" /><div><h3>{mascot.name[lang]}</h3><p>{mascot.bio[lang]}</p></div></article>
      <div className="friends-grid">
        {characters.guides.map((c) => {
          const nums = [...new Set(course.units.map((u, i) => (guideFor(course, u.id, lang).name === c.name[lang] ? groupOf(course, i) + 1 : 0)).filter(Boolean))].map(fd);
          return (
            <article key={c.id} className="card friend"><StillArt src={img(c.image)} className="friend-still" />
              <div><h3>{c.name[lang]} <small>{c.home[lang]}</small></h3><p>{c.bio[lang]}</p>
                {nums.length > 0 && <span className="tag">{t.courses[course.id][1]} · {t.guides} {t.unit} {nums.join("، ")}</span>}</div>
            </article>
          );
        })}
      </div>
    </>
  );
}

/** Barfi's Friends, all together: every character full body, standing and animated in real 3D (idle with blinks;
 *  a tap cheers). Where 3D can't run, each stands still as its picture. */
function FriendsStage() {
  const lang = useLang();
  const cast: { who: CharacterId; src: string; name: string }[] = [
    { who: "barfi", src: img(mascot.images.wave), name: mascot.name[lang] },
    ...characters.guides.map((c) => ({ who: c.id as CharacterId, src: img(c.image), name: c.name[lang] })),
  ];
  return (
    <div className="friends-stage">
      {cast.map((c) => <FriendLive key={c.who} {...c} />)}
    </div>
  );
}

function FriendLive({ who, src, name }: { who: CharacterId; src: string; name: string }) {
  const [tap, setTap] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const cheer = () => { tier.light(); setTap((n) => n + 1); clearTimeout(timer.current); timer.current = setTimeout(() => setTap(0), 3200); };
  return (
    <div className="fs-one">
      <Live3D who={who} moment={tap ? "friendsTap" : "friendsIdle"} play={tap} confetti={false} onTap={cheer} label={name}
        still={<StillArt src={src} />} />
      <span className="fs-name">{name}</span>
    </div>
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
          <button className="chip-btn" onClick={exportFile}><strong><Art name="arrow-down" className="art-lead" />{t.exportProgress}</strong></button>
          <button className="chip-btn" onClick={() => file.current?.click()}><strong><Art name="arrow-up" className="art-lead" />{t.importProgress}</strong></button>
        </div>
        <input ref={file} type="file" accept="application/json,.json" hidden aria-label={t.importProgress} onChange={(e) => importFile(e.target.files?.[0])} />
        {note && <p className={`backup-note ${note.ok ? "ok" : "bad"}`} role="status">{note.text}</p>}
      </div>
    </>
  );
}

/** The English reading voice: every English voice the phone or browser offers, the choice kept on this device. */
function VoicePicker() {
  const t = useT(), voice = useStore((s) => s.voice ?? ""), setVoice = useStore((s) => s.setVoice);
  const [voices, setVoices] = useState<Voice[] | null>(null);
  useEffect(() => { let on = true; void listVoices().then((v) => on && setVoices(v)); return () => { on = false; }; }, []);
  if (!voices || voices.length < 1 || !canSpeak()) return null;
  const pick = (id: string) => { setVoice(id); say(t.voiceSample, "en-US"); };
  return <>
    <h3 className="sub-title">{t.voiceTitle}</h3>
    <p className="hint-line">{t.voiceHint}</p>
    <div className="voice-list" role="radiogroup" aria-label={t.voiceTitle}>
      <button role="radio" aria-checked={!voice} className={`voice-row ${!voice ? "active" : ""}`} onClick={() => pick("")}>
        <Art name="phone" className="voice-ic" /><span className="voice-name">{t.voiceDefault}</span><span className="voice-dot" aria-hidden="true" />
      </button>
      {voices.map((v) => (
        <button key={v.id} role="radio" aria-checked={voice === v.id} className={`voice-row ${voice === v.id ? "active" : ""}`} onClick={() => pick(v.id)}>
          <Art name="speaker" className="voice-ic" />
          <span className="voice-name" dir="ltr">{v.name}<small>{v.lang}{!v.local ? ` · ${t.voiceOnline}` : ""}</small></span>
          <span className="voice-dot" aria-hidden="true" />
        </button>
      ))}
    </div>
  </>;
}

/** Winter decorations (snow and snowy caps on the path): on by itself in winter, and the learner can turn them off. */
function WinterSetting() {
  const c = useC(), t = useT();
  const off = useSeasonPrefs((p) => p.winterOff);
  const setOff = useSeasonPrefs((p) => p.setWinterOff);
  return <>
    <h3 className="sub-title">{c.winterTitle}</h3>
    <p className="hint-line winter-hint">{c.winterHint}</p>
    <div className="goal-chips two">
      <button className={`chip-btn ${!off ? "active" : ""}`} aria-pressed={!off} onClick={() => { tier.selection(); setOff(false); }}><strong><Art name="snowflake" className="art-lead" />{t.on}</strong></button>
      <button className={`chip-btn ${off ? "active" : ""}`} aria-pressed={off} onClick={() => { tier.selection(); setOff(true); }}><strong><Art name="sun" className="art-lead" />{t.off}</strong></button>
    </div>
  </>;
}
