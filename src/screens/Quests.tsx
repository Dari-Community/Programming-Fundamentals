// All quests: today's three and this week's challenges.
import { useT } from "../components/ui";
import { QuestList } from "../components/QuestList";
import { Barfi } from "../mascot";

export default function Quests({ onBack }: { onBack(): void }) {
  const t = useT();
  return (
    <>
      <button className="link-btn back-link" onClick={onBack}>‹ {t.learn}</button>
      <div className="page-hero quests-hero"><Barfi state="correct" /><div><h1 className="page-title">{t.quests}</h1><p className="page-sub">{t.questsReset}</p></div></div>
      <h2 className="section-title">{t.dailyQuests}</h2>
      <div className="card"><QuestList /></div>
      <h2 className="section-title">{t.weeklyChallenges}</h2>
      <div className="card weekly"><QuestList weekly /></div>
    </>
  );
}
