// The achievements grid: unlocked badges in colour with the gems they paid, locked ones greyed with a lock, the goal
// in words and how far along the learner is ("6 of 14" and a bar).
import { useStore } from "../store";
import { Art, Icon, useT } from "./ui";
import { AnimatedBar } from "./motion";
import { ACHIEVEMENTS } from "../lib/achievements";
import { achievementStats } from "../lib/stats";
import { fd } from "../lib/text";
import { useShopText, ACHIEVEMENT_TEXT_EN } from "../i18n/shop";
import "../shop.css";

export function BadgeGrid() {
  const t = useT(), x = useShopText(), s = useStore();
  const lang = s.language;
  const stats = achievementStats(s);
  const unlocked = new Set(s.achievements ?? []);
  const texts = t.achievementTexts as Record<string, readonly string[]>;
  // Unlocked first (in the order earned), then the locked ones closest to done.
  const list = [...ACHIEVEMENTS].sort((a, b) => {
    const ua = unlocked.has(a.id), ub = unlocked.has(b.id);
    if (ua !== ub) return ua ? -1 : 1;
    return ua ? 0 : b.progress(stats) - a.progress(stats);
  });
  return (
    <ul className="badge-grid" role="list">
      {list.map((a, i) => {
        const [name, how] = ((lang === "fa" || lang === "ps" ? texts[a.id] : undefined) ?? ACHIEVEMENT_TEXT_EN[a.id] ?? [a.id, ""]) as readonly [string, string];
        const on = unlocked.has(a.id);
        const g = a.goal(stats);
        const label = on ? x.unlockedLabel(name, fd(a.gems)) : x.lockedLabel(name, how, fd(g.value), fd(g.target));
        return (
          <li key={a.id} className={`bg-badge ${on ? "on" : "off"}`} style={{ "--d": `${Math.min(i, 12) * 30}ms` } as React.CSSProperties} aria-label={label}>
            <span className="bg-ic" aria-hidden="true"><Art name={a.icon} />{!on && <span className="bg-lock"><Icon name="lock" /></span>}</span>
            <strong className="bg-name">{name}</strong>
            <small className="bg-how">{how}</small>
            {on
              ? <span className="bg-reward" aria-hidden="true"><Art name="gem" className="art-lead" />{fd(a.gems)}</span>
              : <span className="bg-progress" aria-hidden="true"><AnimatedBar pct={a.progress(stats)} className="badge-bar" label="" /><small>{x.goal(fd(g.value), fd(g.target))}</small></span>}
          </li>
        );
      })}
    </ul>
  );
}
