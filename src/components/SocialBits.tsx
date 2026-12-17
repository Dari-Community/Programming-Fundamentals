// Small pieces shared by the feed and the people pages: a learner row, the follow button, who congratulated.
import { useEffect, useState } from "react";
import { useT, Art, Icon, Loading } from "./ui";
import { Avatar, type AvatarConfig } from "./Avatar";
import { fd } from "../lib/text";
import { useBack } from "../lib/back";
import type { Learner, Reactor, SocialProblem } from "../lib/social";

const social = () => import("../lib/social");

export function LearnerAvatar({ a, size = 40 }: { a: AvatarConfig | null; size?: number }) {
  return a ? <Avatar a={a} size={size} /> : <span className="lt-avatar-ph" style={{ width: size, height: size }} aria-hidden="true"><Art name="paw" /></span>;
}

/** Follow / following toggle. Changes at once and goes back if the server says no. */
export function FollowButton({ learner, onChange, small = true }: { learner: Learner; onChange?(following: boolean): void; small?: boolean }) {
  const t = useT();
  const [on, setOn] = useState(learner.iFollow);
  const [busy, setBusy] = useState(false);
  useEffect(() => setOn(learner.iFollow), [learner.iFollow, learner.id]);
  if (learner.me) return null;
  const toggle = async () => {
    if (busy) return;
    const next = !on;
    setOn(next); setBusy(true);
    const s = await social();
    const r = next ? await s.follow(learner.id) : await s.unfollow(learner.id);
    setBusy(false);
    if (r.status !== "ok") setOn(!next);
    else onChange?.(next);
  };
  const label = on ? t.social.followingBtn : learner.followsMe ? t.social.followBack : t.social.follow;
  return (
    <button type="button" className={`btn ${small ? "small" : ""} follow-btn ${on ? "on" : "primary"}`} aria-pressed={on} disabled={busy} onClick={toggle}
      title={on ? t.social.unfollow : undefined}>
      {on ? <Icon name="check" /> : <Icon name="users" />}{label}
    </button>
  );
}

/** One learner in a list: avatar, name, a short line, and the follow button. */
export function LearnerItem({ learner, onOpen, onChange, style }: { learner: Learner; onOpen(id: string): void; onChange?(following: boolean): void; style?: React.CSSProperties }) {
  const t = useT();
  const friend = learner.iFollow && learner.followsMe;
  const line = learner.reason ? t.social.reasons[learner.reason] ?? "" : learner.username ? `@${learner.username}` : t.levelN(fd(learner.level));
  return (
    <li className="learner-item" style={style}>
      <button type="button" className="li-main" onClick={() => onOpen(learner.id)}>
        <LearnerAvatar a={learner.avatar} />
        <span className="li-text"><strong dir="auto">{learner.me ? `${learner.name} (${t.social.you})` : learner.name}{friend && <em className="friend-tag">{t.social.friendTag}</em>}</strong>
          <small dir="auto">{line}{!learner.reason && learner.followsMe && !friend ? ` · ${t.social.followsYou}` : ""}</small></span>
      </button>
      <FollowButton learner={learner} onChange={onChange} />
    </li>
  );
}

export function problemText(t: ReturnType<typeof useT>, p: SocialProblem): string {
  return p === "nocloud" ? t.social.noCloud : p === "signedout" ? t.social.signIn : p === "notready" ? t.social.notReady : p === "offline" ? t.social.offline : t.social.failed;
}

/** The sheet listing who congratulated a post, and with which emoji. */
export function ReactorsSheet({ eventId, onClose, onLearner }: { eventId: string; onClose(): void; onLearner(id: string): void }) {
  const t = useT();
  const [rows, setRows] = useState<Reactor[] | null>(null);
  const [failed, setFailed] = useState<SocialProblem | null>(null);
  useEffect(() => {
    let live = true;
    void social().then((s) => s.loadReactors(eventId)).then((r) => {
      if (!live) return;
      if (r.status === "ok") setRows(r.data); else setFailed(r.status);
    });
    return () => { live = false; };
  }, [eventId]);
  useBack(true, onClose);
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [onClose]);
  return (
    <div className="modal" onClick={onClose}>
      <div className="modal-card reactors-sheet" role="dialog" aria-modal="true" aria-labelledby="reactors-title" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="icon-btn sheet-close" aria-label={t.close} onClick={onClose}><Icon name="close" /></button>
        <h3 id="reactors-title"><Art name="party" className="art-lead" />{t.social.whoReacted}</h3>
        {failed ? <p className="muted">{problemText(t, failed)}</p> : !rows ? <Loading /> : (
          <ul className="learner-list">
            {rows.map((r) => (
              <li key={r.user_id} className="learner-item">
                <button type="button" className="li-main" onClick={() => { onClose(); onLearner(r.user_id); }}>
                  <LearnerAvatar a={r.avatar} />
                  <span className="li-text"><strong dir="auto">{r.me ? `${r.name} (${t.social.you})` : r.name}</strong><small>{t.levelN(fd(r.level))}</small></span>
                </button>
                <span className="reactor-emoji" aria-hidden="true">{r.emoji}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
