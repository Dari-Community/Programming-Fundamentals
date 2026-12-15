// The streak widget: today's flame, the streak in days and this week's days, compact enough for a phone's first screen.
// It also writes the streak onto the installed app's icon (App Badging API), where the phone supports it.
import { useEffect } from "react";
import { useStore, streakNow } from "../store";
import { useT } from "./ui";
import { Flame, CountUp } from "./motion";
import { addDays, fd, today, weekStart } from "../lib/text";

export function useStreakBadge() {
  const streak = useStore(streakNow);
  useEffect(() => {
    const nav = navigator as Navigator & { setAppBadge?(n?: number): Promise<void>; clearAppBadge?(): Promise<void> };
    if (!nav.setAppBadge) return;
    (streak > 0 ? nav.setAppBadge(streak) : nav.clearAppBadge?.())?.catch(() => {});
  }, [streak]);
}

export function StreakWidget({ onOpen }: { onOpen?(): void }) {
  const t = useT(), s = useStore();
  const streak = streakNow(s), d = today(), w = weekStart(d);
  const learnedToday = (s.history?.[d] ?? 0) > 0;
  const shields = new Set(s.shieldDays ?? []);
  const days = Array.from({ length: 7 }, (_, i) => addDays(w, i));
  return (
    <button className={`streak-widget ${learnedToday ? "safe" : streak ? "at-risk" : "cold"}`} onClick={onOpen} aria-label={`${t.streakWidget}: ${t.streakDays(fd(streak))}`}>
      <span className="sw-flame"><Flame on={streak > 0} size={52} big /></span>
      <span className="sw-main">
        <strong><CountUp value={streak} /> <small>{t.streakDays("").trim()}</small></strong>
        <span className="sw-week" aria-hidden="true">
          {days.map((x, i) => {
            const st = x > d ? "future" : (s.history?.[x] ?? 0) > 0 ? "on" : shields.has(x) ? "shield" : "off";
            return <span key={x} className={`sw-day ${st} ${x === d ? "today" : ""}`}><i>{st === "on" ? "✓" : st === "shield" ? "🛡" : ""}</i><em>{t.weekdays[i]}</em></span>;
          })}
        </span>
        <span className="sw-note">{learnedToday ? t.streakSafe : t.streakKeep}</span>
      </span>
    </button>
  );
}
