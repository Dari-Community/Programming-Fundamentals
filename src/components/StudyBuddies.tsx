// Study buddies: the section on the friends screen (invite code and link, add by code, buddy list with nudges), the
// sheet that accepts an invite link, the once-only invite popup at level 2, and nudges received (shown on open).
// Everything stays hidden until the backend answers (lib/buddies.ts `backend`).
import { useEffect, useState, type FormEvent } from "react";
import { Art } from "./ui";
import { LearnerAvatar } from "./SocialBits";
import type { AvatarConfig } from "./Avatar";
import { useBT, inviteShareText, type BuddyText } from "../i18n/buddies";
import { useStore } from "../store";
import { useCloud, cloudEnabled } from "../lib/supabase";
import { levelOf } from "../lib/levels";
import { fd, today } from "../lib/text";
import { isNative } from "../lib/platform";
import { haptic } from "../lib/haptics";
import { useBuddies, loadMyCode, loadBuddies, nudgeBuddy, previewInvite, acceptInvite, loadInbox, markInboxSeen, claimReferral, takeReferralRewards, type Buddy, type Inviter } from "../lib/buddies";
import { inviteLink, parseInviteCode, pendingInvite, clearPendingInvite, invitePopupSeen, markInvitePopupSeen, shouldShowInvitePopup, loadNudgeLog, recordNudge, nudgeState, type NudgeLog } from "../lib/invite";
import "../buddies.css";

const avatar = (a: unknown) => (a as AvatarConfig | null) ?? null;

/** The phone's share sheet, the browser's, or copy the link. Returns "copied" when it fell back to copying. */
async function shareInvite(b: BuddyText, code: string): Promise<"shared" | "copied" | "cancel"> {
  const url = inviteLink(code), text = inviteShareText(b, code);
  if (isNative()) {
    try { const { Share } = await import("@capacitor/share"); await Share.share({ title: "Barfi", text, url, dialogTitle: b.share }); return "shared"; }
    catch (e) { if (String((e as Error)?.message ?? e).toLowerCase().includes("cancel")) return "cancel"; }
  } else if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try { await navigator.share({ title: "Barfi", text, url }); return "shared"; }
    catch (e) { if ((e as Error)?.name === "AbortError") return "cancel"; }
  }
  await copyText(url);
  return "copied";
}
async function copyText(s: string) {
  try { await navigator.clipboard.writeText(s); } catch {
    const el = document.createElement("textarea"); el.value = s; document.body.appendChild(el); el.select(); document.execCommand("copy"); el.remove();
  }
}

/** The learner's code, link, copy and share buttons, and the prize line. */
export function InviteCard({ code }: { code: string }) {
  const b = useBT();
  const [copied, setCopied] = useState(false);
  const flash = () => { setCopied(true); haptic.tap(); setTimeout(() => setCopied(false), 1800); };
  return (
    <div className="card invite-card">
      <p className="ic-row"><span><small>{b.myCode}</small><strong className="ic-code" dir="ltr">{code}</strong></span>
        <span className="ic-actions">
          <button type="button" className={`btn small ${copied ? "primary" : "ghost"}`} onClick={() => void copyText(inviteLink(code)).then(flash)}>{copied ? b.copied : b.copyLink}</button>
          <button type="button" className="btn primary small" onClick={() => void shareInvite(b, code).then((r) => { if (r === "copied") flash(); })}><span aria-hidden="true">⤴ </span>{b.share}</button>
        </span></p>
      <p className="ic-link" dir="ltr">{inviteLink(code)}</p>
      <p className="ic-prize"><Art name="gem" className="art-lead" /><span><strong>{b.prize}</strong><small>{b.prizeFine}</small></span></p>
    </div>
  );
}

export function StudyBuddiesSection({ onOpen }: { onOpen(id: string): void }) {
  const b = useBT();
  const { backend, code, list, loaded } = useBuddies();
  const [log, setLog] = useState<NudgeLog>(() => loadNudgeLog());
  const [typed, setTyped] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [accepting, setAccepting] = useState<string | null>(null);
  useEffect(() => { void loadMyCode().then((c) => { if (c) void loadBuddies(); }); }, []);
  if (backend !== "ready" || !code) return null;
  const day = today();
  const add = (e: FormEvent) => {
    e.preventDefault();
    const c = parseInviteCode(typed);
    if (!c) return setMsg({ ok: false, text: b.badCode });
    setMsg(null); setAccepting(c);
  };
  const nudge = async (x: Buddy) => {
    setMsg(null);
    setLog(recordNudge(log, x.id, day));
    haptic.tap();
    const e = await nudgeBuddy(x.id);
    if (e && e !== "already") setMsg({ ok: false, text: b.nudgeErrors[e] });
  };
  return (
    <section className="study-buddies">
      <h2 className="section-title"><Art name="party" className="art-lead" />{b.title}</h2>
      <p className="hint-line">{b.hint}</p>
      <InviteCard code={code} />
      <form className="people-search buddy-code-form" onSubmit={add}>
        <input className="answer-input" dir="ltr" value={typed} maxLength={80} autoCapitalize="characters" autoComplete="off" spellCheck={false}
          placeholder={b.enterPh} aria-label={b.enterCode} onChange={(e) => setTyped(e.target.value)} />
        <button className="btn primary small">{b.add}</button>
      </form>
      {loaded && list.length === 0 && <p className="hint-line">{b.empty}</p>}
      {list.length > 0 && <ul className="card buddy-list">{list.map((x) => <BuddyRow key={x.id} b={x} state={nudgeState(x, log, day)} onOpen={onOpen} onNudge={() => void nudge(x)} />)}</ul>}
      {msg && <p className={`backup-note ${msg.ok ? "ok" : "bad"}`} role="status">{msg.text}</p>}
      {accepting && <AcceptSheet code={accepting} onClose={(ok) => { setAccepting(null); if (ok) setTyped(""); }} />}
    </section>
  );
}

export function BuddyRow({ b: x, state, onOpen, onNudge }: { b: Buddy; state: ReturnType<typeof nudgeState>; onOpen(id: string): void; onNudge(): void }) {
  const b = useBT();
  const name = x.name || (x.username ? `@${x.username}` : "—");
  return (
    <li className={`buddy-row ${state}`}>
      <button type="button" className="fs-who" onClick={() => onOpen(x.id)}>
        <LearnerAvatar a={avatar(x.avatar)} size={44} />
        <span className="buddy-name"><span dir="auto">{name}</span><small><Art name={x.streak > 0 ? "flame" : "flame-out"} className="art-lead" />{fd(x.streak)}</small></span>
      </button>
      {state === "practiced" ? <span className="buddy-done">{b.practiced}</span>
        : state === "sent" ? <span className="buddy-sent muted">{b.nudged}</span>
        : <button type="button" className="btn small buddy-nudge" onClick={onNudge}>{b.nudge}</button>}
    </li>
  );
}

/** Who invited the learner, and Accept / Later. `onClose(true)` after accepting. */
export function AcceptSheet({ code, onClose, auto = false }: { code: string; onClose(accepted: boolean): void; auto?: boolean }) {
  const b = useBT();
  const [who, setWho] = useState<Inviter | "invalid" | "error" | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { let live = true; void previewInvite(code).then((r) => { if (live) setWho(r); }); return () => { live = false; }; }, [code]);
  // An invite that came with the link (or the install from it) is accepted straight away, as if the code was entered.
  // The server still decides everything: no self-invite, a referral only for a new account, once.
  const [autoTried, setAutoTried] = useState(false);
  useEffect(() => {
    if (!auto || autoTried || !who || typeof who !== "object" || who.isMe || who.alreadyFriends) return;
    setAutoTried(true);
    void accept();
  }, [auto, autoTried, who]);
  const accept = async () => {
    setBusy(true); setErr(null);
    const e = await acceptInvite(code);
    setBusy(false);
    if (e) setErr(b.acceptErrors[e]); else { setDone(true); haptic.tap(); }
  };
  const close = () => onClose(done);
  const name = who && typeof who === "object" ? who.name : "";
  const problem = who === "invalid" ? b.acceptErrors.invalid : who === "error" ? b.acceptErrors.error : who && typeof who === "object" && who.isMe ? b.acceptErrors.self : null;
  return (
    <div className="modal sheet-modal" onClick={close}>
      <section className="modal-card buddy-sheet" role="dialog" aria-modal="true" aria-labelledby="buddy-accept-title" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="cs-close" onClick={close} aria-label={b.later}>×</button>
        <h3 id="buddy-accept-title">{b.acceptTitle}</h3>
        {!who ? <p className="muted">…</p>
          : problem ? <p className="backup-note bad" role="status">{problem}</p>
          : typeof who === "object" && (
            <>
              <div className="buddy-sheet-who"><LearnerAvatar a={avatar(who.avatar)} size={72} /><p dir="auto">{done ? b.accepted(name) : busy && auto ? b.joining(name) : who.alreadyFriends ? b.alreadyFriends(name) : b.acceptBody(name)}</p></div>
              {!who.alreadyFriends && <p className="ic-prize"><Art name="gem" className="art-lead" /><span><strong>{b.prize}</strong><small>{done ? b.prizeNext : b.prizeFine}</small></span></p>}
              {err && <p className="backup-note bad" role="status">{err}</p>}
              <div className="buddy-sheet-actions">
                {done || who.alreadyFriends ? <button type="button" className="btn primary" onClick={close}>{b.ok}</button> : (
                  <>
                    <button type="button" className="btn primary" disabled={busy} onClick={() => void accept()}>{b.accept}</button>
                    <button type="button" className="btn ghost" onClick={close}>{b.later}</button>
                  </>
                )}
              </div>
            </>
          )}
      </section>
    </div>
  );
}

/** App-wide: an invite link opened before (or after) sign-in; the level-2 invite popup; nudges received. */
export function BuddyLayer() {
  const user = useCloud((c) => c.user?.id ?? null);
  const level = useStore((s) => levelOf(s.xp).level);
  const { backend, code, inbox } = useBuddies();
  const [pending, setPending] = useState<string | null>(() => pendingInvite());
  const [popup, setPopup] = useState(false);
  useEffect(() => {
    const onInvite = () => setPending(pendingInvite());
    window.addEventListener("barfi:invite", onInvite);
    return () => window.removeEventListener("barfi:invite", onInvite);
  }, []);
  // Ask the backend once per account (code, nudges received, referral prize), and again when the app comes back.
  useEffect(() => {
    if (!cloudEnabled || !user) return;
    const refresh = () => { void loadMyCode().then((c) => { if (c) { void loadInbox(); void claimReferral(); void takeReferralRewards(); } }); };
    refresh();
    window.addEventListener("barfi:resume", refresh);
    return () => window.removeEventListener("barfi:resume", refresh);
  }, [user]);
  // A finished lesson may qualify the referral prize.
  useEffect(() => useStore.subscribe((s, prev) => { if (s.streak?.last !== prev.streak?.last && useBuddies.getState().backend === "ready") setTimeout(() => void claimReferral(), 4000); }), []);
  useEffect(() => {
    if (!user || pending || popup) return;
    if (shouldShowInvitePopup({ userId: user, level, code, seen: invitePopupSeen(user) })) setPopup(true);
  }, [user, level, code, pending, popup]);
  if (!user || backend !== "ready") return null;
  if (pending) return <AcceptSheet code={pending} auto onClose={() => { clearPendingInvite(); setPending(null); }} />;
  if (popup && code) return <InvitePopup code={code} onClose={() => { markInvitePopupSeen(user); setPopup(false); }} />;
  if (inbox.length) return <NudgeInbox />;
  return null;
}

/** The invite sheet: once at level 2 (`again` unset), and any time from the profile's Invite friends card (`again`). */
export function InvitePopup({ code, onClose, again = false }: { code: string; onClose(): void; again?: boolean }) {
  const b = useBT();
  return (
    <div className="modal sheet-modal" onClick={onClose}>
      <section className="modal-card buddy-sheet invite-popup" role="dialog" aria-modal="true" aria-labelledby="invite-popup-title" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="cs-close" onClick={onClose} aria-label={b.popupClose}>×</button>
        <span className="ip-art" aria-hidden="true"><Art name="gem" /></span>
        <h3 id="invite-popup-title">{again ? b.inviteTitle : b.popupTitle}</h3>
        <p>{again ? b.inviteBody : b.popupBody}</p>
        <InviteCard code={code} />
        <button type="button" className="btn ghost" onClick={onClose}>{b.popupClose}</button>
      </section>
    </div>
  );
}

/**
 * The Invite friends card on the profile: always there once the backend is ready, so the invite link can be found again
 * after the level-2 popup was closed. Opens the same invite sheet.
 */
export function InviteEntry() {
  const b = useBT();
  const { backend, code } = useBuddies();
  const [open, setOpen] = useState(false);
  useEffect(() => { if (!code) void loadMyCode(); }, [code]);
  if (backend !== "ready" || !code) return null;
  return (
    <>
      <button type="button" className="card invite-entry" onClick={() => { haptic.tap(); setOpen(true); }}>
        <span className="ie-art" aria-hidden="true"><Art name="gem" /></span>
        <span className="ie-text"><strong>{b.inviteCta}</strong><small>{b.prize}</small></span>
        <span className="ie-go" aria-hidden="true">‹</span>
      </button>
      {open && <InvitePopup code={code} again onClose={() => setOpen(false)} />}
    </>
  );
}

export function NudgeInbox() {
  const b = useBT();
  const inbox = useBuddies((s) => s.inbox);
  if (!inbox.length) return null;
  const first = inbox[0];
  const title = inbox.length > 1 ? b.nudgeInMany(first.name, fd(inbox.length - 1)) : b.nudgeIn(first.name);
  return (
    <div className="nudge-inbox card" role="status">
      <LearnerAvatar a={avatar(first.avatar)} size={44} />
      <span className="ni-text"><strong dir="auto">{title}</strong><small>{b.nudgeInBody}</small></span>
      <button type="button" className="btn primary small" onClick={() => void markInboxSeen()}>{b.ok}</button>
    </div>
  );
}
