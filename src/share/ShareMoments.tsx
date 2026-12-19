// The share sheet for a milestone: a preview of the Stories card (or the certificate), and Share / Save / Close.
// Shown once per milestone after a lesson (see LessonComplete) and any time from the badges page (ShareGallery).
import { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "../store";
import { useLang } from "../components/ui";
import { getOutline, COURSE_IDS } from "../content";
import type { CourseId, Lang } from "../content/schema";
import { useBack } from "../lib/back";
import { haptic, tier } from "../lib/haptics";
import { today } from "../lib/text";
import { pathItems, doneChecker } from "../lib/path";
import { cardText, num, trackNameEn, courseNameEn, type CardLang } from "./text";
import type { CardData, CertData } from "./render";
import { renderCard, renderCertificate, toBlob, certificatePdf, shareFile, saveFile, type ShareOutcome } from "./export";
import { markSeen, momentKey, certFor, setCertName, readShare, tracksOf, doneTracks, reachedStreaks, type ShareMoment } from "./milestones";
import "./share.css";

const SHARE_URL = "https://barfiaf.vercel.app";

function trackNames(course: CourseId, key: string, lang: Lang) {
  const t = tracksOf(getOutline(course, lang)).find((x) => x.key === key);
  const fa = tracksOf(getOutline(course, "fa")).find((x) => x.key === key);
  const outline = getOutline(course, lang);
  return { local: t ? `${outline.name} · ${t.level}` : outline.name, en: trackNameEn(course, fa?.level ?? "") };
}

function cardFor(m: Exclude<ShareMoment, { kind: "track" }>, lang: CardLang, appLang: Lang, name: string): CardData {
  if (m.kind === "streak") return { kind: "streak", lang, name, days: m.days };
  const o = getOutline(m.course, appLang);
  // Unit titles exist in Dari and Pashto; an English card keeps the title the learner studied.
  return { kind: "unit", lang, name, unitTitle: o.units[m.unit]?.title ?? "", unitNumber: m.unit + 1, course: lang === "en" ? courseNameEn(m.course) : o.name };
}

function Sheet({ moment, onClose }: { moment: ShareMoment; onClose(): void }) {
  const appLang = useLang();
  const profileName = useStore((s) => s.profile?.name ?? "");
  const [lang, setLang] = useState<CardLang>(appLang);
  const t = cardText(appLang);
  const cert = moment.kind === "track";
  const record = useMemo(() => (cert ? certFor(moment.track, today()) : null), [cert, moment]);
  const [name, setName] = useState(() => (record?.name ?? profileName).trim());
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  useBack(true, onClose);
  useEffect(() => { markSeen([momentKey(moment)]); }, [moment]);
  // A certificate is one of the biggest moments: heavy success when it opens.
  useEffect(() => { if (cert) tier.heavy(); }, [cert]);

  const certData = (): CertData | null => {
    if (moment.kind !== "track" || !record) return null;
    const n = trackNames(moment.course, moment.track, appLang);
    return { lang, name: name || profileName, track: lang === "en" ? n.en : n.local, trackEn: n.en, day: record.day, id: record.id };
  };

  // Redraw the preview when the language or the name changes (the name only on certificates, after a short pause).
  useEffect(() => {
    let live = true, url = "";
    const id = setTimeout(async () => {
      try {
        const c = moment.kind === "track" ? await renderCertificate(certData()!, 1.2) : await renderCard(cardFor(moment, lang, appLang, profileName.trim()));
        if (!live) return;
        canvasRef.current = moment.kind === "track" ? null : c;
        url = URL.createObjectURL(await toBlob(c, "image/png"));
        if (live) setPreview(url); else URL.revokeObjectURL(url);
      } catch { if (live) setNote(t.failed); }
    }, cert ? 250 : 0);
    return () => { live = false; clearTimeout(id); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, name, moment]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const fileBase = moment.kind === "streak" ? `barfi-${moment.days}-days` : moment.kind === "unit" ? `barfi-unit-${moment.unit + 1}` : `barfi-certificate-${record?.id ?? ""}`;
  const done = (o: ShareOutcome) => {
    if (o === "failed") setNote(t.failed);
    else if (o === "saved" || o === "downloaded") { setNote(t.saved); haptic.tap(); }
  };
  async function blob(kind: "png" | "pdf"): Promise<Blob> {
    if (moment.kind === "track") {
      if (record && name) setCertName(moment.track, name);
      const c = await renderCertificate(certData()!, 3);
      return kind === "pdf" ? certificatePdf(c, record!.id) : toBlob(c, "image/png");
    }
    return toBlob(canvasRef.current ?? (await renderCard(cardFor(moment, lang, appLang, profileName.trim()))), "image/png");
  }
  const run = (f: () => Promise<ShareOutcome>) => async () => {
    if (busy) return;
    setBusy(true); setNote("");
    try { done(await f()); } catch { setNote(t.failed); } finally { setBusy(false); }
  };
  const share = run(async () => shareFile(await blob("png"), `${fileBase}.png`, SHARE_URL));
  const savePng = run(async () => saveFile(await blob("png"), `${fileBase}.png`));
  const savePdf = run(async () => saveFile(await blob("pdf"), `${fileBase}.pdf`));
  const langs: CardLang[] = [appLang, "en"];

  return (
    <div className="modal sheet-modal milestone-share" onClick={onClose}>
      <section className="modal-card ms-card" role="dialog" aria-modal="true" aria-labelledby="ms-title" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="cs-close" onClick={onClose} aria-label={t.close}>×</button>
        <h3 id="ms-title">{cert ? t.certReady : t.readyTitle}</h3>
        <p>{cert ? t.certReadySub : t.readySub}</p>
        <div className="ms-langs" role="radiogroup">
          {langs.map((l) => (
            <button key={l} type="button" role="radio" aria-checked={lang === l} className={`ms-lang ${lang === l ? "on" : ""}`} onClick={() => setLang(l)}>
              {l === "en" ? t.langEn : l === "ps" ? "پښتو" : "دری"}
            </button>
          ))}
        </div>
        {cert && (
          <label className="ms-name">
            <span>{t.nameLabel}</span>
            <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} dir="auto" />
          </label>
        )}
        <div className={`ms-preview ${cert ? "landscape" : "story"}`} aria-busy={!preview}>
          {preview ? <img src={preview} alt="" /> : <span className="ms-making">{t.making}</span>}
        </div>
        {note && <p className="ms-note" role="status">{note}</p>}
        <div className="ms-actions">
          <button type="button" className="btn primary big-cta" disabled={busy || !preview} onClick={() => void share()}>{t.share}</button>
          {cert ? (
            <>
              <button type="button" className="btn" disabled={busy || !preview} onClick={() => void savePdf()}>{t.pdf}</button>
              <button type="button" className="btn" disabled={busy || !preview} onClick={() => void savePng()}>{t.png}</button>
            </>
          ) : <button type="button" className="btn" disabled={busy || !preview} onClick={() => void savePng()}>{t.save}</button>}
          <button type="button" className="btn ghost" onClick={onClose}>{t.close}</button>
        </div>
      </section>
    </div>
  );
}

/** Offer each moment in turn (certificates first), then call onDone. */
export default function ShareMoments({ moments, onDone }: { moments: ShareMoment[]; onDone(): void }) {
  const [i, setI] = useState(0);
  useEffect(() => { if (!moments.length) onDone(); }, [moments, onDone]);
  if (i >= moments.length) return null;
  const next = () => { if (i + 1 < moments.length) setI(i + 1); else onDone(); };
  return <Sheet key={i} moment={moments[i]} onClose={next} />;
}

/** Badges page: certificates for finished tracks, and cards for streak milestones and finished units. */
export function ShareGallery() {
  const appLang = useLang();
  const completed = useStore((s) => s.completed);
  const best = useStore((s) => Math.max(s.bestStreak ?? 0, s.streak?.count ?? 0));
  const course = useStore((s) => s.course);
  const t = cardText(appLang);
  const [open, setOpen] = useState<ShareMoment | null>(null);
  const certs = useMemo(() => COURSE_IDS.flatMap((c) => doneTracks(getOutline(c, appLang), completed).map((tr) => ({ course: c, key: tr.key }))), [completed, appLang]);
  const units = useMemo(() => {
    const o = getOutline(course, appLang), done = doneChecker(pathItems(o), completed);
    return o.units.map((u, i) => ({ u, i })).filter(({ u }) => done(`exam-${u.id}`)).slice(-6).reverse();
  }, [course, completed, appLang]);
  const streaks = reachedStreaks(best).slice().reverse();
  const stored = readShare().certs;
  return (
    <>
      <h2 className="section-title certs-title" id="certificates">{t.certsTitle}</h2>
      {certs.length ? (
        <div className="ms-gallery">
          {certs.map((c) => {
            const n = trackNames(c.course, c.key, appLang);
            return (
              <button key={c.key} type="button" className="ms-item cert" onClick={() => setOpen({ kind: "track", course: c.course, track: c.key })}>
                <span className="ms-seal" aria-hidden="true" /><strong>{n.local}</strong><small dir="ltr">{stored[c.key]?.id ?? n.en}</small>
              </button>
            );
          })}
        </div>
      ) : <p className="hint-line">{t.noCerts}</p>}
      {(streaks.length > 0 || units.length > 0) && (
        <>
          <h2 className="section-title">{t.cardsTitle}</h2>
          <div className="ms-gallery">
            {streaks.map((d) => (
              <button key={`s${d}`} type="button" className="ms-item streak" onClick={() => setOpen({ kind: "streak", days: d })}>
                <strong>{num(appLang, d)}</strong><small>{t.streakChip(num(appLang, d)).replace(num(appLang, d), "").trim()}</small>
              </button>
            ))}
            {units.map(({ u, i }) => (
              <button key={u.id} type="button" className="ms-item unit" onClick={() => setOpen({ kind: "unit", course, unit: i, unitId: u.id })}>
                <strong>{num(appLang, i + 1)}</strong><small>{u.title}</small>
              </button>
            ))}
          </div>
        </>
      )}
      {open && <ShareMoments moments={[open]} onDone={() => setOpen(null)} />}
    </>
  );
}
