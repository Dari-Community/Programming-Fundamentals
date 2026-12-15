// Daily quests and weekly challenges with progress bars and a claim button. Driven by real activity counters.
import { useEffect, useRef } from "react";
import { useStore, dailyOf, weeklyOf, dailyCounters, weeklyCounters } from "../store";
import { useT, Art } from "./ui";
import { AnimatedBar } from "./motion";
import { questViews, type QuestView } from "../lib/quests";
import { sparkle, burst } from "../lib/fx";
import { sfx } from "../lib/sound";
import { haptic } from "../lib/haptics";
import { fd } from "../lib/text";

function QuestRow({ v }: { v: QuestView }) {
  const t = useT();
  const claim = useStore((s) => s.claimQuest);
  const ref = useRef<HTMLDivElement>(null);
  const text = t.questText[v.quest.metric](fd(v.quest.target));
  return (
    <div ref={ref} className={`quest ${v.done ? "done" : ""} ${v.claimed ? "claimed" : ""}`}>
      <div className="quest-main">
        <strong>{text}</strong>
        <div className="quest-bar"><AnimatedBar pct={v.pct} label={text} /><small>{fd(v.value)}/{fd(v.quest.target)}</small></div>
      </div>
      {v.claimed ? <span className="quest-claimed">{t.claimed}</span>
        : v.done ? <button className="btn primary small claim-btn" onClick={() => { if (claim(v.quest.id)) { sfx.claim(); haptic.celebrate(); burst(ref.current?.querySelector(".claim-btn") ?? null, 1.4); } }}>{t.claim}</button>
        : <span className="quest-reward" aria-label={`${fd(v.quest.gems)} ${t.gems}, ${fd(v.quest.xp)} XP`}><span><Art name="gem" />{fd(v.quest.gems)}</span><span><Art name="bolt" />{fd(v.quest.xp)}</span></span>}
    </div>
  );
}

export function QuestList({ weekly = false, compact = false }: { weekly?: boolean; compact?: boolean }) {
  const s = useStore();
  const ensure = useStore((x) => x.ensureQuests);
  useEffect(() => { ensure(); }, [ensure, s.course]);
  const scope = weekly ? weeklyOf(s) : dailyOf(s);
  const views = questViews(scope.quests, weekly ? weeklyCounters(s) : dailyCounters(s), scope.claimed);
  const ref = useRef<HTMLDivElement>(null);
  const ready = views.some((v) => v.done && !v.claimed);
  useEffect(() => { if (ready && compact) sparkle(ref.current); }, [ready, compact]);
  return <div ref={ref} className={`quest-list ${compact ? "compact" : ""}`}>{views.map((v) => <QuestRow key={v.quest.id} v={v} />)}</div>;
}
