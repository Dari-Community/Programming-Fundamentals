// The admin page: sign-in stats from Supabase and the list of admins. Only shown when is_admin() says so; every
// action is checked again on the server (supabase/migrations/0005_admin.sql). Loaded on demand.
import { useCallback, useEffect, useState } from "react";
import { useT, useLang, Art } from "../components/ui";
import { useX } from "../i18n/extra";
import { fd } from "../lib/text";
import { useCloud } from "../lib/supabase";
import { adminAdd, adminList, adminRemove, adminStats, looksLikeEmail, type AdminRow, type AdminStats } from "../lib/admin";

export default function Admin({ onBack }: { onBack(): void }) {
  const t = useT(), x = useX().admin, lang = useLang();
  const me = useCloud((c) => c.user?.email?.toLowerCase() ?? "");
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [admins, setAdmins] = useState<AdminRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [email, setEmail] = useState("");
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const locale = lang === "ps" ? "ps-AF" : "fa-AF";
  const when = (iso: string) => { try { return new Date(iso).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" }); } catch { return iso; } };

  const load = useCallback(async () => {
    setFailed(false);
    const [s, a] = await Promise.all([adminStats(), adminList()]);
    if (s.ok) setStats(s.data); if (a.ok) setAdmins(a.data);
    if (!s.ok || !a.ok) setFailed(true);
  }, []);
  useEffect(() => { void load(); }, [load]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!looksLikeEmail(email)) return setNote({ ok: false, text: x.invalidEmail });
    setBusy(true);
    const r = await adminAdd(email);
    setBusy(false);
    if (r.ok) { setEmail(""); setNote({ ok: true, text: x.added }); void load(); }
    else setNote({ ok: false, text: r.error === "invalid" ? x.invalidEmail : x.failed });
  };
  const remove = async (target: string) => {
    if ((admins?.length ?? 0) <= 1) return setNote({ ok: false, text: x.lastAdmin });
    if (!confirm(x.confirmRemove(target))) return;
    setBusy(true);
    const r = await adminRemove(target);
    setBusy(false);
    if (r.ok) { setNote({ ok: true, text: x.removed }); void load(); }
    else setNote({ ok: false, text: r.error === "last" ? x.lastAdmin : x.failed });
  };

  const box = (val: number | undefined, label: string) => (
    <div className="card stat-box admin-stat"><strong>{val === undefined ? "–" : fd(val)}</strong><span>{label}</span></div>
  );
  return (
    <>
      <button className="link-btn back-link" onClick={onBack}>‹ {t.profile}</button>
      <h1 className="page-title"><Art name="shield" className="art-lead" />{x.title}</h1>
      {failed && <p className="backup-note bad" role="status">{x.failed} <button className="link-btn" onClick={() => void load()}>{x.retry}</button></p>}
      {!stats && !failed && <p className="muted">{x.loading}</p>}
      <div className="stat-grid admin-grid">
        {box(stats?.total, x.totalAccounts)}
        {box(stats?.new_24h, x.new24h)}
        {box(stats?.new_7d, x.new7d)}
        {box(stats?.active_24h, x.active24h)}
        {box(stats?.active_7d, x.active7d)}
      </div>
      {stats?.at && <small className="muted admin-updated">{x.updated(when(stats.at))}</small>}

      <h2 className="section-title">{x.recentSignups}</h2>
      <ul className="card admin-list">
        {(stats?.recent ?? []).map((r) => (
          <li key={r.email + r.created_at}><span dir="ltr" className="admin-email">{r.email}</span><small className="muted">{when(r.created_at)}</small></li>
        ))}
      </ul>

      <h2 className="section-title">{x.admins}</h2>
      <ul className="card admin-list">
        {(admins ?? []).map((a) => (
          <li key={a.email}>
            <span dir="ltr" className="admin-email">{a.email}{a.email === me ? ` (${x.you})` : ""}</span>
            <button className="link-btn danger" disabled={busy || (admins?.length ?? 0) <= 1} title={(admins?.length ?? 0) <= 1 ? x.lastAdmin : undefined} onClick={() => void remove(a.email)}>{x.remove}</button>
          </li>
        ))}
      </ul>
      <form className="admin-add" onSubmit={add}>
        <input className="answer-input" type="email" dir="ltr" inputMode="email" autoComplete="off" placeholder={x.emailPlaceholder} aria-label={x.emailPlaceholder}
          value={email} maxLength={254} onChange={(e) => setEmail(e.target.value)} />
        <button className="btn primary small" disabled={busy || !email.trim()}>{x.addAdmin}</button>
      </form>
      {note && <p className={`backup-note ${note.ok ? "ok" : "bad"}`} role="status">{note.text}</p>}
    </>
  );
}
