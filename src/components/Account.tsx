import { useState, type FormEvent } from "react";
import { useT } from "./ui";
import { cloudEnabled, useCloud } from "../lib/supabase";
import type { AuthProblem } from "../lib/sync";

// Signing in is optional and never blocks learning; without Supabase settings this renders nothing.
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
            <p className="account-who"><span aria-hidden="true">☁️ </span>{t.signedInAs(user.email)}</p>
            {t.syncStatus[status] && <p className={`account-status ${status}`} role="status">{t.syncStatus[status]}</p>}
            <button className="btn ghost small" disabled={busy} onClick={async () => { setBusy(true); try { await (await sync()).signOut(); } finally { setBusy(false); } }}>{t.signOut}</button>
          </>
        ) : (
          <>
            <p>{t.accountHint}</p>
            <button className="btn primary small" onClick={() => setOpen(true)}><span aria-hidden="true">☁️ </span>{t.signInOrUp}</button>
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

export function AccountSheet({ initial = "signIn", onClose }: { initial?: Mode; onClose(): void }) {
  const t = useT();
  const [mode, setMode] = useState<Mode>(initial);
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
    <div className="modal" onClick={onClose}>
      <form className="modal-card account-sheet" role="dialog" aria-modal="true" aria-labelledby="account-title" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <button type="button" className="icon-btn sheet-close" aria-label={t.close} onClick={onClose}>✕</button>
        <h3 id="account-title">☁️ {title}</h3>
        {mode === "signIn" || mode === "signUp" ? <p>{t.accountHint}</p> : null}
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
      </form>
    </div>
  );
}
