import { useEffect, useState } from "react";
import { useStore } from "./store";
import { useLang } from "./components/ui";
import { Onboarding } from "./screens/Onboarding";
import { Shell, type Tab } from "./screens/Shell";
import { Session } from "./screens/Session";
import { PasswordRecovery } from "./components/Account";

export default function App() {
  const lang = useLang();
  const hasLanguage = useStore((s) => !!s.language);
  const hasProfile = useStore((s) => !!s.profile);
  const [tab, setTab] = useState<Tab>("learn");
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  if (!hasLanguage || !hasProfile) return <><Onboarding /><PasswordRecovery /></>;
  if (active) return <Session key={active} itemId={active} onExit={() => { setActive(null); setTab("learn"); }} onRestart={(id) => { setActive(null); setTimeout(() => setActive(id)); }} />;
  return <><Shell tab={tab} setTab={setTab} onStart={setActive} /><PasswordRecovery /></>;
}
