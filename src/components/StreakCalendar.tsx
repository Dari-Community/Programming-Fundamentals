// The learning calendar: the last five weeks, with days learned, days a shield saved, and today.
import { useStore, streakNow } from "../store";
import { useT, Art } from "./ui";
import { Flame } from "./motion";
import { addDays, fd, today, weekStart } from "../lib/text";
import { MAX_FREEZES } from "../lib/streak";

export function StreakCalendar({ weeks = 5 }: { weeks?: number }) {
  const t = useT(), s = useStore();
  const d = today();
  const start = addDays(weekStart(d), -7 * (weeks - 1));
  const shields = new Set(s.shieldDays ?? []);
  const days = Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i));
  const streak = streakNow(s);
  return (
    <div className="card calendar">
      <div className="cal-head">
        <Flame on={streak > 0} size={44} big />
        <div><strong>{t.streakDays(fd(streak))}</strong><small>{t.freeze}: {fd(s.freezes)}/{fd(MAX_FREEZES)} <Art name="shield" /></small></div>
      </div>
      <div className="cal-grid" role="grid" aria-label={t.calendar}>
        {t.weekdays.map((w, i) => <span key={`h${i}`} className="cal-wd" aria-hidden="true">{w}</span>)}
        {days.map((day, i) => {
          const xp = s.history?.[day] ?? 0;
          const state = day > d ? "future" : xp > 0 ? "active" : shields.has(day) ? "shield" : "empty";
          return (
            <span key={day} role="gridcell" className={`cal-day ${state} ${day === d ? "today" : ""}`} style={{ "--i": i } as React.CSSProperties}
              title={`${day}${xp ? ` · ${xp} XP` : ""}`} aria-label={`${day}: ${state === "active" ? t.calActive : state === "shield" ? t.calShield : ""}`}>
              {state === "shield" ? <Art name="shield" /> : fd(Number(day.slice(8)))}
            </span>
          );
        })}
      </div>
      <div className="cal-legend"><span><i className="cal-dot active" />{t.calActive}</span><span><i className="cal-dot shield" />{t.calShield}</span><span><i className="cal-dot today" />{t.calToday}</span></div>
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
