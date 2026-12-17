import { useState, type FormEvent } from "react";
import { useT, Art, Icon } from "./ui";
import { cloudEnabled, useCloud } from "../lib/supabase";
import type { AuthProblem } from "../lib/sync";
import { LegalLinks } from "./LegalLinks";
import { useBack } from "../lib/back";

// Signing in is required whenever Supabase is configured (App shows AccountSheet as a full-screen gate).
const sync = () => import("../lib/sync");

export function AccountSection() {
  const t = useT();
  const { user, status } = useCloud();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!cloudEnabled) return null;
  return (
    <>
      <h2 className="section-title">{t.account}</h2>
      <div className="card account-card">
        {user ? (
          <>
            <p className="account-who"><Art name="cloud" className="art-lead" />{t.signedInAs(user.email)}</p>
            {t.syncStatus[status] && <p className={`account-status ${status}`} role="status">{t.syncStatus[status]}</p>}
            <button className="btn ghost small" disabled={busy} onClick={async () => { setBusy(true); try { await (await sync()).signOut(); } finally { setBusy(false); } }}>{t.signOut}</button>
            <LegalLinks />
          </>
        ) : (
          <>
            <p>{t.accountHint}</p>
            <button className="btn primary small" onClick={() => setOpen(true)}><Art name="cloud" className="art-lead" />{t.signInOrUp}</button>
          </>
        )}
      </div>
      {open && !user && <AccountSheet onClose={() => setOpen(false)} />}
    </>
  );
}

/** Shown anywhere after opening a password-reset link. */
export function PasswordRecovery() {
  const recovery = useCloud((s) => s.recovery);
  if (!cloudEnabled || !recovery) return null;
  return <AccountSheet initial="newPassword" onClose={() => useCloud.setState({ recovery: false })} />;
}

type Mode = "signIn" | "signUp" | "reset" | "newPassword";

export function AccountSheet({ initial = "signIn", onClose, required = false }: { initial?: Mode; onClose(): void; required?: boolean }) {
  const t = useT();
  const [mode, setMode] = useState<Mode>(initial);
  useBack(!required, onClose);
  useBack(required && (mode === "signUp" || mode === "reset"), () => setMode("signIn"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const go = (m: Mode) => { setMode(m); setMsg(null); };
  const bad = (p: AuthProblem) => setMsg({ ok: false, text: t.authErrors[p] });

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setMsg(null);
    try {
      const s = await sync();
      if (mode === "signIn") { const r = await s.signIn(email.trim(), password); if (r.ok) onClose(); else bad(r.problem); }
      if (mode === "signUp") {
        const r = await s.signUp(email.trim(), password);
        if (!r.ok) bad(r.problem);
        else if (r.confirm) { setMsg({ ok: true, text: t.checkEmail }); setMode("signIn"); setPassword(""); }
        else onClose();
      }
      if (mode === "reset") { const r = await s.sendPasswordReset(email.trim()); if (r.ok) setMsg({ ok: true, text: t.resetSent }); else bad(r.problem); }
      if (mode === "newPassword") {
        const r = await s.setNewPassword(password);
        if (r.ok) { setMsg({ ok: true, text: t.passwordSaved }); setTimeout(onClose, 1200); } else bad(r.problem);
      }
    } catch { bad("other"); } finally { setBusy(false); }
  }

  const title = mode === "signUp" ? t.signUp : mode === "reset" ? t.forgotPassword : mode === "newPassword" ? t.newPassword : t.signIn;
  const action = mode === "signUp" ? t.signUp : mode === "reset" ? t.sendReset : mode === "newPassword" ? t.setPassword : t.signIn;
  return (
    <div className={required ? "modal sign-in-gate" : "modal"} onClick={required ? undefined : onClose}>
      <form className="modal-card account-sheet" role="dialog" aria-modal="true" aria-labelledby="account-title" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        {!required && <button type="button" className="icon-btn sheet-close" aria-label={t.close} onClick={onClose}><Icon name="close" /></button>}
        <h3 id="account-title"><Art name="cloud" className="art-lead" />{title}</h3>
        {mode === "signIn" || mode === "signUp" ? <>
          <p>{required ? t.signInRequired : t.accountHint}</p>
          <button type="button" className="btn google-btn" disabled={busy} onClick={async () => {
            setBusy(true); setMsg(null);
            try { const r = await (await sync()).signInWithGoogle(); if (!r.ok) bad(r.problem); } catch { bad("other"); } finally { setBusy(false); }
          }}><GoogleMark />{t.continueGoogle}</button>
          <p className="or-line"><span>{t.orEmail}</span></p>
        </> : null}
        {mode !== "newPassword" && (
          <label className="field"><span>{t.email}</span>
            <input className="answer-input" type="email" dir="ltr" required autoComplete="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
        )}
        {mode !== "reset" && (
          <label className="field"><span>{mode === "newPassword" ? t.newPassword : t.password}{mode !== "signIn" && <small> · {t.passwordRule}</small>}</span>
            <input className="answer-input" type="password" dir="ltr" required minLength={mode === "signIn" ? 1 : 8} autoFocus={mode === "newPassword"}
              autoComplete={mode === "signIn" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
        )}
        {msg && <p className={`account-msg ${msg.ok ? "ok" : "bad"}`} role={msg.ok ? "status" : "alert"}>{msg.text}</p>}
        <button className="btn primary" disabled={busy}>{action}</button>
        {mode === "signIn" && <>
          <button type="button" className="link-btn" onClick={() => go("reset")}>{t.forgotPassword}</button>
          <button type="button" className="link-btn" onClick={() => go("signUp")}>{t.noAccount}</button>
        </>}
        {mode === "signUp" && <button type="button" className="link-btn" onClick={() => go("signIn")}>{t.haveAccount}</button>}
        {mode === "reset" && <button type="button" className="link-btn" onClick={() => go("signIn")}>{t.backToSignIn}</button>}
        {/* Google's OAuth verification needs the privacy policy linked from the home page, which is this gate. */}
        <LegalLinks />
      </form>
    </div>
  );
}

/** Google's "G" mark, drawn inline (no image request). */
const GoogleMark = () => (
  <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z" />
    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" />
  </svg>
);
