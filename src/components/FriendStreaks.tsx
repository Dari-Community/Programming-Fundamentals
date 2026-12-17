// Friend streaks on the friends screen: active ones (friend, shared streak, who did today's lesson), invites to
// answer and invites waiting for an answer. Data: lib/friendStreaks.ts.
import { useEffect, useState } from "react";
import { Art } from "./ui";
import { useX } from "../i18n/extra";
import { fd } from "../lib/text";
import { LearnerAvatar } from "./SocialBits";
import type { AvatarConfig } from "./Avatar";
import { useFriendStreaks, loadFriendStreaks, respondFriendStreak, endFriendStreak, inviteFriendStreak, type FriendStreakError } from "../lib/friendStreaks";
import { canStartMore, type FriendStreak } from "../lib/friendStreakRules";

export function FriendStreaksSection({ onOpen }: { onOpen(id: string): void }) {
  const x = useX().friends;
  const { list, loaded } = useFriendStreaks();
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => { void loadFriendStreaks(); }, []);
  const run = async (p: Promise<FriendStreakError | null>) => { setMsg(null); const e = await p; if (e) setMsg(x.errors[e]); };
  return (
    <section className="friend-streaks">
      <h2 className="section-title"><Art name="flame" className="art-lead" />{x.title}</h2>
      <p className="hint-line">{x.hint}</p>
      {loaded && list.length === 0 && <p className="hint-line">{x.empty}</p>}
      {list.length > 0 && <ul className="card fs-list">{list.map((f) => <FriendStreakRow key={f.id} f={f} onOpen={onOpen} run={run} />)}</ul>}
      {msg && <p className="backup-note bad" role="status">{msg}</p>}
    </section>
  );
}

function FriendStreakRow({ f, onOpen, run }: { f: FriendStreak; onOpen(id: string): void; run(p: Promise<FriendStreakError | null>): void }) {
  const x = useX().friends;
  const name = f.name || (f.username ? `@${f.username}` : "—");
  return (
    <li className={`fs-row ${f.status}`}>
      <button type="button" className="fs-who" onClick={() => onOpen(f.friendId)}>
        <LearnerAvatar a={(f.avatar as AvatarConfig | null) ?? null} size={44} />
        <span className="fs-name" dir="auto">{name}</span>
      </button>
      {f.status === "active" ? (
        <>
          <span className={`fs-count ${f.count > 0 ? "on" : ""}`} aria-label={x.days(fd(f.count))}><Art name={f.count > 0 ? "flame" : "flame-out"} />{fd(f.count)}</span>
          <span className="fs-today">
            <small className={f.meDone ? "ok" : ""}>{x.you}: {f.meDone ? x.done : x.notYet}</small>
            <small className={f.friendDone ? "ok" : ""} dir="auto">{name}: {f.friendDone ? x.done : x.notYet}</small>
          </span>
          <button type="button" className="link-btn fs-end" onClick={() => { if (confirm(x.confirmEnd(name))) run(endFriendStreak(f.id)); }}>{x.end}</button>
        </>
      ) : f.invitedByMe ? (
        <span className="fs-wait muted">{x.waiting} <button type="button" className="link-btn" onClick={() => run(endFriendStreak(f.id))}>{x.end}</button></span>
      ) : (
        <span className="fs-invite"><small>{x.invitesYou}</small>
          <span className="fs-actions">
            <button type="button" className="btn primary small" onClick={() => run(respondFriendStreak(f.id, true))}>{x.accept}</button>
            <button type="button" className="btn ghost small" onClick={() => run(respondFriendStreak(f.id, false))}>{x.decline}</button>
          </span>
        </span>
      )}
    </li>
  );
}

/** On a friend's page: start a friend streak (needs following them; the friend accepts). */
export function StartFriendStreak({ friendId, following }: { friendId: string; following: boolean }) {
  const x = useX().friends;
  const list = useFriendStreaks((s) => s.list);
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => { void loadFriendStreaks(); }, []);
  const existing = list.find((f) => f.friendId === friendId);
  if (existing) return <p className="hint-line fs-has"><Art name="flame" className="art-lead" />{existing.status === "active" ? `${x.title}: ${x.days(fd(existing.count))}` : x.waiting}</p>;
  if (!following) return null;
  const start = async () => {
    setState("busy"); setMsg(null);
    const e = await inviteFriendStreak(friendId);
    if (e) { setState("idle"); setMsg(x.errors[e]); } else setState("sent");
  };
  return (
    <div className="fs-start">
      <button type="button" className="btn primary small" disabled={state !== "idle" || !canStartMore(list)} onClick={() => void start()}>
        <Art name="flame" className="art-lead" />{state === "sent" ? x.invited : x.start}</button>
      {!canStartMore(list) && <small className="muted">{x.errors.limit}</small>}
      {msg && <p className="backup-note bad" role="status">{msg}</p>}
    </div>
  );
}

/** One line on Profile: how many friend streaks are alive. */
export function FriendStreaksLine({ onOpen }: { onOpen(): void }) {
  const x = useX().friends;
  const list = useFriendStreaks((s) => s.list);
  useEffect(() => { void loadFriendStreaks(); }, []);
  const active = list.filter((f) => f.status === "active" && f.count > 0).length;
  const pending = list.filter((f) => f.status === "pending" && !f.invitedByMe).length;
  if (!active && !pending) return null;
  return (
    <button type="button" className="card link-card fs-line" onClick={onOpen}>
      <span className="lc-ic" aria-hidden="true"><Art name="flame" /></span>
      <span className="lc-main"><strong>{x.profileLine(fd(active))}</strong>{pending > 0 && <small>{x.invitesYou} ({fd(pending)})</small>}</span>
      <span className="lc-arrow" aria-hidden="true">‹</span>
    </button>
  );
}
