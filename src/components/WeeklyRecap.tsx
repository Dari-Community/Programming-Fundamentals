// The weekly recap card on the home screen: Friday 17:00 until the end of Saturday, for the Saturday–Friday week.
// Dismissable (remembered per week on this device) and shareable as a 1080×1920 story image.
import { useEffect, useMemo, useState } from "react";
import { useStore } from "../store";
import { useLang, useT, Art } from "./ui";
import { fd } from "../lib/text";
import { pathItems } from "../lib/path";
import { getWeeklyRecap, recapWeekAt, type TopicOf, type WeeklyRecap as Recap } from "../lib/weeklyRecap";
import { recapText, type RecapText } from "../i18n/recap";
import { HEAT } from "../i18n/heatmap";
import type { Course } from "../content";
import "../recap.css";

const DISMISS_KEY = "barfi-recap-dismissed";
const EN_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Date range and number formatting for a language. */
export function recapLabels(r: Recap, lang: string, topicName: string) {
  const text = recapText(lang), fa = text.dir === "rtl";
  const num = (v: number) => (fa ? fd(v) : String(v));
  const months = fa ? HEAT[lang === "ps" ? "ps" : "fa"].months : EN_MONTHS;
  const date = (d: string) => (fa ? `${num(Number(d.slice(8)))} ${months[Number(d.slice(5, 7)) - 1]}` : `${months[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8))}`);
  return { text, num, range: text.subtitle(date(r.weekStart), date(r.weekEnd)), topic: topicName || text.noTopic };
}

/** Units of the open course by path item, for naming the top topic. */
function topicResolver(course: Course | null): TopicOf | undefined {
  if (!course) return undefined;
  const items = pathItems(course);
  const byId = new Map(items.map((it) => [it.id, it.unit]));
  return (c, item) => {
    if (c !== course.id) return null;
    const u = byId.get(item);
    return u == null ? null : { unit: course.units[u].id, title: course.units[u].title };
  };
}

export function WeeklyRecapSlot({ course, now: nowProp }: { course: Course | null; now?: Date }) {
  const s = useStore(), lang = useLang(), t = useT();
  const [now, setNow] = useState(() => nowProp ?? new Date());
  useEffect(() => { if (nowProp) return; const id = setInterval(() => setNow(new Date()), 60_000); return () => clearInterval(id); }, [nowProp]);
  const week = recapWeekAt(now);
  const [dismissed, setDismissed] = useState(() => { try { return localStorage.getItem(DISMISS_KEY) ?? ""; } catch { return ""; } });
  const recap = useMemo(() => (week ? getWeeklyRecap(week, { history: s.history, studyLog: s.studyLog, xp: s.xp }, topicResolver(course)) : null),
    [week, s.history, s.studyLog, s.xp, course]);
  if (!recap || dismissed === recap.weekStart) return null;
  const topicName = recap.topTopic ? recap.topTopic.title ?? (t.courses as Record<string, readonly string[]>)[recap.topTopic.course]?.[1] ?? "" : "";
  const dismiss = () => { try { localStorage.setItem(DISMISS_KEY, recap.weekStart); } catch { /* private mode */ } setDismissed(recap.weekStart); };
  return <RecapCard recap={recap} lang={lang} topicName={topicName} onDismiss={dismiss} />;
}

export function RecapCard({ recap, lang, topicName, onDismiss }: { recap: Recap; lang: string; topicName: string; onDismiss(): void }) {
  const l = recapLabels(recap, lang, topicName);
  const x: RecapText = l.text;
  const [busy, setBusy] = useState(false);
  const share = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const m = await import("../lib/recapImage");
      const blob = await m.recapImage(recap, l, lang, `${import.meta.env.BASE_URL}img/barfi-logo.webp`);
      await m.shareRecap(blob, `barfi-week-${recap.weekStart}.png`, x.shareText);
    } catch (e) { console.warn("Barfi: could not share the weekly recap", e); }
    setBusy(false);
  };
  const acc = recap.accuracy == null ? x.noAccuracy : `${l.num(recap.accuracy)}${x.dir === "rtl" ? "٪" : "%"}`;
  return (
    <section className="card recap" dir={x.dir} aria-labelledby="recap-title">
      <button type="button" className="recap-x" onClick={onDismiss} aria-label={x.dismiss}>×</button>
      <header><strong id="recap-title"><Art name="calendar" className="art-lead" />{x.title}</strong><small>{l.range}</small></header>
      <div className="recap-stats">
        <div><b>{l.num(recap.lessons)}</b><span>{x.lessons}</span></div>
        <div><b>{l.num(recap.minutes)}</b><span>{x.minutes}</span></div>
        <div><b>{acc}</b><span>{x.accuracy}</span></div>
      </div>
      <p className="recap-line"><span>{x.topTopic}</span><strong>{l.topic}</strong></p>
      <p className="recap-goal"><Art name="target" className="art-lead" />{x.goal(recap.goal, l.num)}</p>
      <button type="button" className="btn small recap-share" onClick={share} disabled={busy} aria-busy={busy}>{busy ? x.sharing : x.share}</button>
    </section>
  );
}
