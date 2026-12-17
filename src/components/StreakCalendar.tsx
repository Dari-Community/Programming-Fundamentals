// The learning calendar: a month heatmap (green by minutes learned, blue when a shield saved the day, gray when missed),
// swipe or tap the arrows for earlier months, a compact strip of the last 12 weeks, and a small card for a tapped day.
import { useEffect, useMemo, useRef, useState } from "react";
import { useStore, streakNow } from "../store";
import { useT, useLang, Art } from "./ui";
import { Flame } from "./motion";
import { addDays, fd, today, weekStart } from "../lib/text";
import { MAX_FREEZES } from "../lib/streak";
import { HEAT, type HeatText } from "../i18n/heatmap";
import { LEVELS, calendarMonths, dayInfo, firstDay, lastWeeks, monthWeeks, totals, weekday, WEEK_START, type DayInfo, type HeatSource } from "../lib/heatmap";
import "../heatmap.css";

const dateLabel = (h: HeatText, day: string) => `${h.weekdayNames[(weekday(day) - WEEK_START + 7) % 7]} ${fd(Number(day.slice(8)))} ${h.months[Number(day.slice(5, 7)) - 1]}`;
const minutesText = (h: HeatText, x: DayInfo) => (x.seconds >= 60 ? h.minutes(fd(Math.round(x.seconds / 60))) : x.seconds > 0 ? h.underMinute : h.noTime);
/** What a day says (tooltip lines and screen readers). */
function describe(h: HeatText, x: DayInfo): string[] {
  if (x.state === "active") return [minutesText(h, x), h.xp(fd(x.xp)), h.lessons(fd(x.lessons))];
  if (x.state === "freeze") return [h.freezeDay];
  if (x.state === "missed") return [h.missedDay];
  if (x.state === "pending") return [h.noLearning];
  if (x.state === "future") return [h.futureDay];
  return [];
}
const cellClass = (x: DayInfo, d: string) => `hm-cell ${x.state}${x.state === "active" ? ` l${x.level}` : ""}${x.day === d ? " today" : ""}`;

export function StreakCalendar() {
  const t = useT(), h = HEAT[useLang()], s = useStore();
  const d = today();
  const src: HeatSource = { history: s.history, studyLog: s.studyLog, shieldDays: s.shieldDays };
  const first = useMemo(() => firstDay(src, d), [s.history, s.studyLog, s.shieldDays, d]); // eslint-disable-line react-hooks/exhaustive-deps
  const months = useMemo(() => calendarMonths(first, d), [first, d]);
  const [back, setBack] = useState(0); // months before the current one
  const [slide, setSlide] = useState<"" | "older" | "newer">("");
  const [tip, setTip] = useState<{ day: string; x: number; y: number } | null>(null);
  const wrap = useRef<HTMLDivElement>(null), touch = useRef<{ x: number; y: number } | null>(null);
  const idx = Math.max(0, months.length - 1 - back), month = months[idx];
  const info = (day: string) => dayInfo(day, src, d, first);
  const weeks = monthWeeks(month);
  const days = weeks.flat().filter((x): x is string => !!x).map(info);
  const sum = totals(days);
  const streak = streakNow(s);

  const go = (n: number) => { // n > 0: earlier months
    const b = Math.min(months.length - 1, Math.max(0, back + n));
    if (b === back) return;
    setSlide(n > 0 ? "older" : "newer"); setBack(b); setTip(null);
  };
  useEffect(() => {
    if (!tip) return;
    const close = (e: Event) => { if (!(e.target as Element)?.closest?.(".hm-cell, .hm-tip")) setTip(null); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setTip(null); };
    document.addEventListener("pointerdown", close); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", esc); };
  }, [tip]);
  const open = (day: string, el: HTMLElement) => {
    if (tip?.day === day) return setTip(null);
    const w = wrap.current?.clientWidth ?? 300;
    setTip({ day, x: Math.min(w - 84, Math.max(84, el.offsetLeft + el.offsetWidth / 2)), y: el.offsetTop });
  };
  // Swipe: in a right-to-left page earlier months lie to the right, so a swipe to the left goes back in time.
  const onDown = (e: React.PointerEvent) => { touch.current = { x: e.clientX, y: e.clientY }; };
  const onUp = (e: React.PointerEvent) => {
    const p = touch.current; touch.current = null;
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (Math.abs(dx) < 40 || Math.abs(dy) > Math.abs(dx)) return;
    const rtl = wrap.current ? getComputedStyle(wrap.current).direction === "rtl" : true;
    go((dx < 0) === rtl ? 1 : -1);
  };
  const sel = tip ? info(tip.day) : null;
  const strip = lastWeeks(d, 12);

  return (
    <div className="card calendar heatmap">
      <div className="cal-head">
        <Flame on={streak > 0} size={44} big />
        <div><strong>{t.streakDays(fd(streak))}</strong><small>{t.freeze}: {fd(s.freezes)}/{fd(MAX_FREEZES)} <Art name="shield" /></small></div>
      </div>

      <div className="hm-month-head">
        <button type="button" className="hm-nav" onClick={() => go(1)} disabled={idx === 0} aria-label={h.prev}>›</button>
        <div className="hm-title" aria-live="polite">
          <strong>{h.months[Number(month.slice(5)) - 1]} {fd(month.slice(0, 4))}</strong>
          <small>{h.monthSummary(fd(sum.active), fd(Math.round(sum.seconds / 60)))}</small>
        </div>
        <button type="button" className="hm-nav" onClick={() => go(-1)} disabled={back === 0} aria-label={h.next}>‹</button>
      </div>

      <div className="hm-wrap" ref={wrap} onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => (touch.current = null)}>
        <div key={month} className={`hm-grid hm-${slide}`} role="grid" aria-label={`${t.calendar} · ${h.months[Number(month.slice(5)) - 1]} ${fd(month.slice(0, 4))}`}>
          <div role="row" className="hm-row">
            {h.weekdays.map((w, i) => <span key={i} role="columnheader" className="hm-wd" aria-label={h.weekdayNames[i]}>{w}</span>)}
          </div>
          {weeks.map((row, r) => (
            <div role="row" className="hm-row" key={r}>
              {row.map((day, c) => {
                if (!day) return <span key={c} role="gridcell" className="hm-cell blank" aria-hidden="true" />;
                const x = info(day);
                return (
                  <span key={day} role="gridcell">
                    <button type="button" className={cellClass(x, d)} aria-pressed={tip?.day === day}
                      aria-label={[dateLabel(h, day), ...describe(h, x)].join("، ") + (day === d ? ` (${h.today})` : "")}
                      onClick={(e) => open(day, e.currentTarget)}>{fd(Number(day.slice(8)))}</button>
                  </span>
                );
              })}
            </div>
          ))}
        </div>
        {tip && sel && (
          <div className="hm-tip" role="status" style={{ left: tip.x, top: tip.y }}>
            <strong>{dateLabel(h, sel.day)}</strong>
            {describe(h, sel).map((line) => <span key={line}>{line}</span>)}
          </div>
        )}
      </div>

      <div className="hm-legend" aria-hidden="true">
        <span className="hm-scale">{h.less}{Array.from({ length: LEVELS }, (_, i) => <i key={i} className={`hm-dot l${i + 1}`} title={h.levelName[i + 1]} />)}{h.more}</span>
        <span><i className="hm-dot freeze" />{h.freeze}</span>
        <span><i className="hm-dot missed" />{h.missed}</span>
        <span><i className="hm-dot today" />{h.today}</span>
      </div>

      <div className="hm-strip-box">
        <small className="hm-strip-title">{h.last12}</small>
        <div className="hm-strip" role="grid" aria-label={h.last12}>
          {strip.map((week, w) => (
            <div key={w} role="row" className="hm-strip-col">
              {week.map((day) => { const x = info(day); return <span key={day} role="gridcell" className={cellClass(x, d)} aria-label={[dateLabel(h, day), ...describe(h, x)].join("، ")} />; })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** XP per day for this week (Monday to Sunday), drawn as growing bars. */
export function WeekChart() {
  const t = useT(), s = useStore();
  const d = today(), w = weekStart(d);
  const days = Array.from({ length: 7 }, (_, i) => addDays(w, i));
  const max = Math.max(20, ...days.map((x) => s.history?.[x] ?? 0));
  return (
    <div className="card week-chart" role="img" aria-label={t.weeklyActivity}>
      {days.map((x, i) => {
        const v = s.history?.[x] ?? 0;
        return (
          <div key={x} className={`wc-col ${x === d ? "today" : ""}`}>
            <span className="wc-val">{v ? fd(v) : ""}</span>
            <span className="wc-bar"><span style={{ transform: `scaleY(${v / max})`, transitionDelay: `${i * 60}ms` }} /></span>
            <span className="wc-day">{t.weekdays[i]}</span>
          </div>
        );
      })}
    </div>
  );
}
