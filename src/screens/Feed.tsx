// The feed: achievements of the people the learner follows (and their own, so friends can congratulate them), and
// the community's most notable achievements of the week. Without an account it explains why and shows the learner's
// own recent achievements from this device. Loaded on demand.
import { useCallback, useEffect, useState } from "react";
import { useStore, avatarOf } from "../store";
import { useT, Loading, Art } from "../components/ui";
import { cloudEnabled, useCloud } from "../lib/supabase";
import { useSocial, type PeoplePage } from "../lib/socialStore";
import { rankHighlights, toggleReaction, type Reaction } from "../lib/feed";
import { FeedCard, type CardPost } from "../components/FeedCard";
import { ReactorsSheet, problemText } from "../components/SocialBits";
import { AccountSheet } from "../components/Account";
import { fd } from "../lib/text";
import type { FeedPost, SocialProblem } from "../lib/social";
import { Barfi } from "../mascot";

type FeedTab = "following" | "highlights";
type State = { status: "loading" } | { status: "ok"; posts: FeedPost[]; more: boolean } | { status: SocialProblem };
const social = () => import("../lib/social");
const PAGE = 30;

export default function Feed({ onPeople }: { onPeople(p: PeoplePage): void }) {
  const t = useT();
  const user = useCloud((s) => s.user);
  const [tab, setTab] = useState<FeedTab>("following");
  const [state, setState] = useState<State>({ status: "loading" });
  const [reactors, setReactors] = useState<string | null>(null);
  const [signIn, setSignIn] = useState(false);
  const [newCongrats, setNewCongrats] = useState(0);

  const load = useCallback(async (which: FeedTab) => {
    if (!cloudEnabled) return setState({ status: "nocloud" });
    if (!user) return setState({ status: "signedout" });
    setState({ status: "loading" });
    const s = await social();
    const r = which === "following" ? await s.loadFollowingFeed() : await s.loadHighlights();
    if (r.status !== "ok") return setState({ status: r.status });
    setState({ status: "ok", posts: which === "highlights" ? rankHighlights(r.data, Date.now(), 20) : r.data, more: which === "following" && r.data.length >= PAGE });
  }, [user]);
  useEffect(() => { void load(tab); }, [load, tab]);
  // Opening the feed shows how many congratulations came in since last time, and counts them as seen.
  useEffect(() => {
    if (!cloudEnabled || !user) return;
    let live = true;
    void social().then((s) => s.refreshUnseen()).catch(() => {}).finally(() => {
      if (!live) return;
      setNewCongrats(useSocial.getState().unseen);
      useSocial.getState().markSeen();
    });
    return () => { live = false; };
  }, [user]);

  const loadMore = async () => {
    if (state.status !== "ok" || !state.posts.length) return;
    const r = await (await social()).loadFollowingFeed(state.posts[state.posts.length - 1].created_at);
    if (r.status === "ok") setState({ status: "ok", posts: [...state.posts, ...r.data.filter((p) => !state.posts.some((x) => x.id === p.id))], more: r.data.length >= PAGE });
  };

  const onReact = async (post: CardPost, emoji: Reaction | null) => {
    if (post.me) return;
    const apply = (fn: (p: FeedPost) => FeedPost) => setState((s) => (s.status === "ok" ? { ...s, posts: s.posts.map((p) => (p.id === post.id ? fn(p) : p)) } : s));
    const before = { mine: post.mine, total: post.total, counts: post.counts };
    apply((p) => ({ ...p, ...toggleReaction(p, emoji ?? p.mine!) }));
    const r = await (await social()).react(post.id, emoji);
    if (r.status !== "ok") apply((p) => ({ ...p, ...before }));
  };
  const openLearner = (id: string) => onPeople({ kind: "learner", id });

  const tabs = (
    <div className="feed-tabs" role="tablist" aria-label={t.social.title}>
      {(["following", "highlights"] as FeedTab[]).map((x) => (
        <button key={x} type="button" role="tab" aria-selected={tab === x} className={`feed-tab ${tab === x ? "active" : ""}`} onClick={() => setTab(x)}>
          <Art name={x === "following" ? "chat" : "crown"} className="art-lead" />{x === "following" ? t.social.tabFollowing : t.social.tabHighlights}
        </button>
      ))}
    </div>
  );

  return (
    <>
      <div className="feed-head">
        <h1 className="page-title">{t.social.title}</h1>
        <p className="page-sub">{tab === "highlights" ? t.social.highlightsSub : t.social.sub}</p>
      </div>
      {newCongrats > 0 && <p className="congrats-banner" role="status"><span aria-hidden="true">🎉</span>{t.social.newCongrats(fd(newCongrats))}</p>}
      {cloudEnabled && user && (
        <button className="card link-card find-link" onClick={() => onPeople({ kind: "find" })}>
          <span className="lc-ic" aria-hidden="true"><Art name="compass" /></span>
          <span className="lc-main"><strong>{t.social.findFriends}</strong><small>{t.social.searchPh}</small></span><span className="lc-arrow" aria-hidden="true">‹</span>
        </button>
      )}
      {tabs}
      <div role="tabpanel" className="feed-list">
        {state.status === "loading" ? <Loading /> : state.status !== "ok" ? (
          <>
            <div className="card empty-state">
              <Barfi state={state.status === "signedout" ? "wave" : state.status === "offline" ? "sleepy" : "think"} />
              <p>{problemText(t, state.status)}</p>
              {state.status === "signedout" && <button className="btn primary" onClick={() => setSignIn(true)}><Art name="cloud" className="art-lead" />{t.signInOrUp}</button>}
              {(state.status === "error" || state.status === "notready" || state.status === "offline") && <button className="btn ghost" onClick={() => void load(tab)}>{t.refresh}</button>}
            </div>
            {(state.status === "nocloud" || state.status === "signedout" || state.status === "offline") && <OwnPreview />}
          </>
        ) : state.posts.length === 0 ? (
          <div className="card empty-state">
            <Barfi state={tab === "following" ? "searching" : "curious"} />
            <p>{tab === "following" ? t.social.emptyFollowing : t.social.emptyHighlights}</p>
            {tab === "following" && <button className="btn primary" onClick={() => onPeople({ kind: "find" })}><Art name="compass" className="art-lead" />{t.social.findFriends}</button>}
          </div>
        ) : (
          <>
            {state.posts.map((p, i) => (
              <FeedCard key={p.id} post={p} highlight={tab === "highlights"} onReact={onReact} onReactors={(x) => setReactors(x.id)} onLearner={openLearner}
                style={{ "--d": `${Math.min(i, 8) * 40}ms` } as React.CSSProperties} />
            ))}
            {state.more && <button className="btn ghost small" onClick={() => void loadMore()}>{t.social.loadMore}</button>}
            <button className="btn ghost small" onClick={() => void load(tab)}>{t.refresh}</button>
          </>
        )}
      </div>
      {reactors && <ReactorsSheet eventId={reactors} onClose={() => setReactors(null)} onLearner={openLearner} />}
      {signIn && !user && <AccountSheet onClose={() => setSignIn(false)} />}
    </>
  );
}

/** The learner's own latest achievements, kept on this device: shown when the feed cannot reach the server. */
function OwnPreview() {
  const t = useT();
  const mine = useSocial((s) => s.mine);
  const name = useStore((s) => s.profile?.name ?? "");
  const avatar = useStore(avatarOf);
  if (!mine.length) return null;
  return (
    <>
      <h2 className="section-title">{t.social.yourAchievements}</h2>
      {[...mine].reverse().map((d) => (
        <FeedCard key={d.key} readOnly post={{ id: d.key, user_id: "me", kind: d.kind, value: d.value, meta: d.meta, created_at: new Date(d.at).toISOString(), name, avatar, me: true, mine: null, total: 0, counts: {} }} />
      ))}
    </>
  );
}
