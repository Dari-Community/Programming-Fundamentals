// One post in the feed: who, what they achieved (with its illustration), when, and the congratulations bar.
import { useEffect, useRef, useState } from "react";
import { useT, useLang, Art, Icon } from "./ui";
import { Avatar, type AvatarConfig } from "./Avatar";
import { achievementById } from "../lib/achievements";
import { ago, feedIcon, REACTIONS, topReactions, type FeedKind, type FeedMeta, type Reaction, type ReactionState } from "../lib/feed";
import { isLeague } from "../lib/league";
import { getOutline } from "../content";
import { fd } from "../lib/text";
import type { UIText } from "../i18n/ui";
import type { Lang } from "../content/schema";

/** What a card needs; a post from the server (lib/social FeedPost) has all of it. */
export interface CardPost extends ReactionState {
  id: string; user_id: string; kind: FeedKind; value: number; meta: FeedMeta; created_at: string;
  name: string; avatar: AvatarConfig | null; me: boolean;
}

/** The sentence under the learner's name. */
export function headlineOf(p: Pick<CardPost, "kind" | "value" | "meta">, t: UIText, lang: Lang): string {
  const h = t.social.headline, m = p.meta ?? {};
  const course = m.course && m.course in t.courses ? t.courses[m.course][1] : "";
  const league = m.league && isLeague(m.league) ? t.leagueNames[m.league] : "";
  switch (p.kind) {
    case "streak": return h.streak(fd(p.value));
    case "level": return h.level(fd(p.value));
    case "xp": return h.xp(fd(p.value));
    case "course": return h.course(course);
    case "section": {
      let title = "";
      try { title = m.course ? getOutline(m.course, lang).sections[m.section ?? -1]?.title ?? "" : ""; } catch { /* unknown course */ }
      return h.section(title || t.sectionN(fd((m.section ?? 0) + 1)), course);
    }
    case "league-up": return h.leagueUp(league);
    case "league-top": return h.leagueTop(t.social.ranks[(m.rank ?? p.value) - 1] ?? fd(p.value), league);
    case "achievement": {
      const texts = t.achievementTexts as Record<string, readonly string[]>;
      return h.achievement(texts[m.achievement ?? ""]?.[0] ?? "");
    }
  }
}

export function agoText(iso: string, t: UIText, now = Date.now()): string {
  const a = ago(iso, now);
  return a.unit === "now" ? t.social.ago.now : t.social.ago[a.unit](fd(a.n));
}

interface FeedCardProps {
  post: CardPost;
  /** Bigger illustration, for community highlights. */
  highlight?: boolean;
  /** No reaction bar (the learner's own posts shown without an account). */
  readOnly?: boolean;
  onReact?(post: CardPost, emoji: Reaction | null): void;
  onReactors?(post: CardPost): void;
  onLearner?(id: string): void;
  style?: React.CSSProperties;
}

export function FeedCard({ post, highlight = false, readOnly = false, onReact, onReactors, onLearner, style }: FeedCardProps) {
  const t = useT(), lang = useLang();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLElement>(null);
  const icon = feedIcon(post.kind, post.meta, achievementById(post.meta?.achievement ?? "")?.icon);
  const top = topReactions(post.counts);
  const who = post.me ? `${post.name} (${t.social.you})` : post.name;

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", key); };
  }, [open]);

  const pick = (e: Reaction) => { setOpen(false); onReact?.(post, post.mine === e ? null : e); };
  const learner = onLearner && !readOnly ? () => onLearner(post.user_id) : undefined;
  return (
    <article ref={ref} className={`card feed-card fk-${post.kind} ${highlight ? "highlight" : ""}`} style={style}>
      <header className="fc-head">
        <button type="button" className="fc-avatar" onClick={learner} disabled={!learner} aria-label={post.name} tabIndex={learner ? 0 : -1}>
          {post.avatar ? <Avatar a={post.avatar} size={44} /> : <span className="lt-avatar-ph" aria-hidden="true"><Art name="paw" /></span>}
        </button>
        <div className="fc-meta">
          {learner ? <button type="button" className="fc-name" dir="auto" onClick={learner}>{who}</button> : <strong className="fc-name" dir="auto">{who}</strong>}
          <small>{agoText(post.created_at, t)}</small>
        </div>
      </header>
      <div className="fc-body">
        <span className="fc-art" aria-hidden="true"><Art name={icon} /></span>
        <p className="fc-headline">{headlineOf(post, t, lang)}</p>
      </div>
      {!readOnly && (
        <footer className="fc-bar">
          <button type="button" className="fc-count" disabled={post.total === 0} onClick={() => onReactors?.(post)} aria-label={`${t.social.whoReacted}: ${t.social.reactionsN(fd(post.total))}`}>
            {top.length > 0 && <span className="fc-emojis" aria-hidden="true">{top.map((e) => <span key={e}>{e}</span>)}</span>}
            <span>{post.total > 0 ? t.social.reactionsN(fd(post.total)) : post.me ? t.social.ownPost : ""}</span>
          </button>
          {!post.me && (
            <div className="fc-react">
              <button type="button" className={`btn small fc-congrats ${post.mine ? "on" : ""}`} aria-haspopup="true" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
                <span className="fc-emoji" aria-hidden="true">{post.mine ?? "🎉"}</span>{post.mine ? t.social.congratulated : t.social.congratulate}
              </button>
              {open && (
                <div className="fc-picker" role="group" aria-label={t.social.congratulate}>
                  {REACTIONS.map((e, i) => (
                    <button key={e} type="button" className={post.mine === e ? "on" : ""} aria-pressed={post.mine === e} aria-label={post.mine === e ? t.social.takeBack : t.social.reactWith(e)}
                      style={{ "--d": `${i * 30}ms` } as React.CSSProperties} onClick={() => pick(e)} autoFocus={i === 0}>{e}</button>
                  ))}
                  {post.mine && <button type="button" className="fc-undo" aria-label={t.social.takeBack} onClick={() => pick(post.mine!)}><Icon name="close" /></button>}
                </div>
              )}
            </div>
          )}
        </footer>
      )}
    </article>
  );
}
