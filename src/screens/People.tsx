// Finding and following learners: search, suggestions, a learner's public profile, and follower lists.
// Pages are kept in the social store (lib/socialStore) so Back walks the trail. Loaded on demand.
import { useEffect, useState, type FormEvent } from "react";
import { useT, Loading, Art } from "../components/ui";
import { cloudEnabled, useCloud } from "../lib/supabase";
import { useSocial } from "../lib/socialStore";
import { toggleReaction, normUsername, USERNAME_RE, type Reaction } from "../lib/feed";
import { isLeague, LEAGUE_ICONS } from "../lib/league";
import { FeedCard, type CardPost } from "../components/FeedCard";
import { FollowButton, LearnerAvatar, LearnerItem, ReactorsSheet, problemText } from "../components/SocialBits";
import { fd } from "../lib/text";
import { FriendStreaksSection, StartFriendStreak } from "../components/FriendStreaks";
import { StudyBuddiesSection } from "../components/StudyBuddies";
import type { FeedPost, Learner, LearnerProfile, SocialProblem, SocialResult } from "../lib/social";
import { Barfi } from "../mascot";

const social = () => import("../lib/social");

export default function People({ onExit }: { onExit(): void }) {
  const t = useT();
  const page = useSocial((s) => s.people);
  const user = useCloud((s) => s.user);
  const back = () => { if (!useSocial.getState().backPeople()) onExit(); window.scrollTo({ top: 0 }); };
  const open = (id: string) => { useSocial.getState().openPeople({ kind: "learner", id }); window.scrollTo({ top: 0 }); };
  const head = <button className="link-btn back-link" onClick={back}>‹ {t.social.back}</button>;
  if (!cloudEnabled || !user) return <>{head}<Problem p={cloudEnabled ? "signedout" : "nocloud"} /></>;
  return (
    <>
      {head}
      {page.kind === "find" ? <Find onOpen={open} />
        : page.kind === "learner" ? <LearnerPage key={page.id} id={page.id} onOpen={open} />
        : <FollowList key={`${page.id}:${page.which}`} id={page.id} which={page.which} onOpen={open} />}
    </>
  );
}

function Problem({ p, onRetry }: { p: SocialProblem; onRetry?(): void }) {
  const t = useT();
  return (
    <div className="card empty-state">
      <Barfi state={p === "offline" ? "sleepy" : p === "signedout" ? "wave" : "think"} />
      <p>{problemText(t, p)}</p>
      {onRetry && p !== "nocloud" && p !== "signedout" && <button className="btn ghost" onClick={onRetry}>{t.refresh}</button>}
    </div>
  );
}

/** Load once (and again on retry); null while loading. */
function useLoad<T>(fn: () => Promise<SocialResult<T>>, deps: unknown[]): [SocialResult<T> | null, () => void, (v: T) => void] {
  const [res, setRes] = useState<SocialResult<T> | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    setRes(null);
    void fn().then((r) => { if (live) setRes(r); });
    return () => { live = false; };
  }, [...deps, n]);
  return [res, () => setN((x) => x + 1), (v: T) => setRes({ status: "ok", data: v })];
}

function Find({ onOpen }: { onOpen(id: string): void }) {
  const t = useT();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<SocialResult<Learner[]> | "short" | null>(null);
  const [busy, setBusy] = useState(false);
  const [suggested, retry] = useLoad(async () => (await social()).loadSuggestions(), []);
  const search = async (e: FormEvent) => {
    e.preventDefault();
    const v = q.trim();
    if (v.replace(/^@/, "").length < 2) return setResults("short");
    setBusy(true);
    setResults(await (await social()).searchLearners(v));
    setBusy(false);
  };
  return (
    <>
      <h1 className="page-title">{t.social.findFriends}</h1>
      <StudyBuddiesSection onOpen={onOpen} />
      <FriendStreaksSection onOpen={onOpen} />
      <UsernameCard />
      <form className="people-search" role="search" onSubmit={search}>
        <input className="answer-input" type="search" dir="auto" value={q} maxLength={40} placeholder={t.social.searchPh} aria-label={t.social.searchPh} onChange={(e) => setQ(e.target.value)} />
        <button className="btn primary small" disabled={busy}>{t.social.search}</button>
      </form>
      {results === "short" ? <p className="hint-line">{t.social.searchShort}</p>
        : busy ? <Loading />
        : results && results.status !== "ok" ? <Problem p={results.status} />
        : results && results.data.length === 0 ? <p className="hint-line">{t.social.noResults}</p>
        : results ? <ul className="card learner-list">{results.data.map((l, i) => <LearnerItem key={l.id} learner={l} onOpen={onOpen} style={{ "--d": `${i * 35}ms` } as React.CSSProperties} />)}</ul>
        : null}
      <h2 className="section-title">{t.social.suggestions}</h2>
      {!suggested ? <Loading /> : suggested.status !== "ok" ? <Problem p={suggested.status} onRetry={retry} />
        : suggested.data.length === 0 ? <p className="hint-line">{t.social.noSuggestions}</p>
        : <ul className="card learner-list">{suggested.data.map((l, i) => <LearnerItem key={l.id} learner={l} onOpen={onOpen} style={{ "--d": `${i * 35}ms` } as React.CSSProperties} />)}</ul>}
    </>
  );
}

/** The learner's own @username: shown, and set or changed here. */
function UsernameCard() {
  const t = useT();
  const [mine, , setMine] = useLoad(async () => (await social()).loadMyUsername(), []);
  const [edit, setEdit] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  if (!mine || mine.status !== "ok") return null;
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (edit === null || busy) return;
    const v = normUsername(edit);
    if (!USERNAME_RE.test(v)) return setMsg({ ok: false, text: t.social.usernameInvalid });
    setBusy(true); setMsg(null);
    const r = await (await social()).saveUsername(v);
    setBusy(false);
    if (r === "ok") { setMine(v); setEdit(null); setMsg({ ok: true, text: t.social.usernameSaved }); }
    else setMsg({ ok: false, text: r === "taken" ? t.social.usernameTaken : r === "invalid" ? t.social.usernameInvalid : problemText(t, r === "noprofile" ? "error" : r) });
  };
  return (
    <div className="card username-card">
      {edit === null ? (
        <p className="uc-row"><span><small>{t.social.username}</small><strong dir="ltr">{mine.data ? `@${mine.data}` : "—"}</strong></span>
          <button className="link-btn" onClick={() => { setEdit(mine.data ?? ""); setMsg(null); }}>{mine.data ? t.editName : t.social.setUsername}</button></p>
      ) : (
        <form className="name-form" onSubmit={save}>
          <input className="answer-input" dir="ltr" value={edit} maxLength={21} autoFocus autoCapitalize="none" autoComplete="off" spellCheck={false} aria-label={t.social.username}
            onChange={(e) => setEdit(e.target.value.toLowerCase())} />
          <button className="btn primary small" disabled={busy}>{t.social.save}</button>
        </form>
      )}
      <small className="muted">{t.social.usernameHint}</small>
      {msg && <p className={`backup-note ${msg.ok ? "ok" : "bad"}`} role="status">{msg.text}</p>}
    </div>
  );
}

function LearnerPage({ id, onOpen }: { id: string; onOpen(id: string): void }) {
  const t = useT();
  const [prof, retry, setProf] = useLoad(async () => (await social()).loadProfile(id), [id]);
  const [posts, , setPosts] = useLoad(async () => (await social()).loadPostsOf(id), [id]);
  const [reactors, setReactors] = useState<string | null>(null);
  if (!prof) return <Loading />;
  if (prof.status !== "ok") return <Problem p={prof.status} onRetry={retry} />;
  const p = prof.data;
  if (!p) return <div className="card empty-state"><Barfi state="searching" /><p>{t.social.notFound}</p></div>;
  const friend = p.iFollow && p.followsMe;
  const onFollow = (on: boolean) => setProf({ ...p, iFollow: on, followers: Math.max(0, p.followers + (on ? 1 : -1)) } satisfies LearnerProfile);
  const onReact = async (post: CardPost, emoji: Reaction | null) => {
    if (posts?.status !== "ok" || post.me) return;
    const list = posts.data;
    setPosts(list.map((x) => (x.id === post.id ? { ...x, ...toggleReaction(x, emoji ?? x.mine!) } : x)));
    const r = await (await social()).react(post.id, emoji);
    if (r.status !== "ok") setPosts(list);
  };
  const list = (which: "followers" | "following") => useSocial.getState().openPeople({ kind: "list", id, which });
  return (
    <>
      <div className="card learner-hero">
        <LearnerAvatar a={p.avatar} size={96} />
        <div className="lh-info">
          <h1 dir="auto">{p.me ? `${p.name} (${t.social.you})` : p.name}{friend && <em className="friend-tag">{t.social.friendTag}</em>}</h1>
          {p.username && <small dir="ltr">@{p.username}</small>}
          {!p.me && p.followsMe && !friend && <small>{t.social.followsYou}</small>}
          <div className="lh-counts">
            <button type="button" onClick={() => list("followers")}><strong>{fd(p.followers)}</strong><span>{t.social.followers}</span></button>
            <button type="button" onClick={() => list("following")}><strong>{fd(p.following)}</strong><span>{t.social.following}</span></button>
          </div>
          <FollowButton learner={p} onChange={onFollow} small={false} />
          {!p.me && <StartFriendStreak friendId={p.id} following={p.iFollow} />}
        </div>
      </div>
      <div className="stat-grid learner-stats">
        <div className="card stat-box fire"><Art name="flame" /><strong>{fd(p.streak)}</strong><span>{t.social.streakDays}</span></div>
        <div className="card stat-box gem"><Art name="bolt" /><strong>{fd(p.totalXp)}</strong><span>{t.totalXpLabel}</span></div>
        <div className="card stat-box star"><Art name="mountain" /><strong>{fd(p.level)}</strong><span>{t.level}</span></div>
        {p.league && isLeague(p.league) && <div className="card stat-box trophy"><Art name={LEAGUE_ICONS[p.league]} /><strong>{t.leagueNames[p.league]}</strong><span>{t.league}</span></div>}
      </div>
      <h2 className="section-title">{t.social.recent}</h2>
      {!posts ? <Loading /> : posts.status !== "ok" ? <Problem p={posts.status} />
        : posts.data.length === 0 ? <p className="hint-line">{t.social.noPosts}</p>
        : <div className="feed-list">{posts.data.map((x: FeedPost) => <FeedCard key={x.id} post={x} onReact={onReact} onReactors={(y) => setReactors(y.id)} />)}</div>}
      {reactors && <ReactorsSheet eventId={reactors} onClose={() => setReactors(null)} onLearner={onOpen} />}
    </>
  );
}

function FollowList({ id, which, onOpen }: { id: string; which: "followers" | "following"; onOpen(id: string): void }) {
  const t = useT();
  const [res, retry] = useLoad(async () => (await social()).loadFollowList(id, which), [id, which]);
  return (
    <>
      <h1 className="page-title">{which === "followers" ? t.social.followers : t.social.following}</h1>
      {!res ? <Loading /> : res.status !== "ok" ? <Problem p={res.status} onRetry={retry} />
        : res.data.length === 0 ? <p className="hint-line">{t.social.emptyList}</p>
        : <ul className="card learner-list">{res.data.map((l, i) => <LearnerItem key={l.id} learner={l} onOpen={onOpen} style={{ "--d": `${Math.min(i, 10) * 35}ms` } as React.CSSProperties} />)}</ul>}
    </>
  );
}
