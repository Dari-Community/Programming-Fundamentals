import { lazy, Suspense, useEffect, useState } from "react";
import { useStore } from "./store";
import { useLang, Loading } from "./components/ui";
import { Shell, type View } from "./screens/Shell";
import type { Run } from "./screens/Session";
import { PasswordRecovery, AccountSheet } from "./components/Account";
import { cloudEnabled, useCloud } from "./lib/supabase";
import { startReminders } from "./lib/reminders";
import { TEACHER_ENABLED } from "./lib/config";
import { useStreakBadge } from "./components/StreakWidget";
import { handlePayReturn } from "./lib/pay";

// Screens that are not the home screen load on demand, keeping the first download small.
const Session = lazy(() => import("./screens/Session").then((m) => ({ default: m.Session })));
const Onboarding = lazy(() => import("./screens/Onboarding").then((m) => ({ default: m.Onboarding })));

/** Light or dark (from the setting or the device) and the accent theme bought in the shop. */
function useTheme() {
  const mode = useStore((s) => s.themeMode);
  const accent = useStore((s) => s.equipped?.theme ?? "barfi");
  useEffect(() => {
    const root = document.documentElement;
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = mode === "dark" || (mode !== "light" && !!mq?.matches);
      root.dataset.theme = dark ? "dark" : "light";
      root.style.colorScheme = dark ? "dark" : "light";
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#151b26" : "#3b78c2");
    };
    apply();
    mq?.addEventListener?.("change", apply);
    return () => mq?.removeEventListener?.("change", apply);
  }, [mode]);
  useEffect(() => { document.documentElement.dataset.accent = accent; }, [accent]);
}

export default function App() {
  const lang = useLang();
  const hasLanguage = useStore((s) => !!s.language);
  const hasProfile = useStore((s) => !!s.profile);
  const signedIn = useCloud((c) => !!c.user);
  const authChecked = useCloud((c) => c.checked);
  // A home-screen shortcut opens the app on a tab (?view=profile).
  const [view, setView] = useState<View>(() => {
    const v = new URLSearchParams(location.search).get("view");
    return v === "profile" || v === "practice" || v === "league" || v === "feed" ? v : "learn";
  });
  const [active, setActive] = useState<Run | null>(null);
  const [teacherDraft, setTeacherDraft] = useState("");
  useTheme();
  useStreakBadge();

  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  useEffect(() => {
    const s = useStore.getState();
    // Progress saved before achievements existed: unlock what was already earned (gems only, no XP).
    s.checkAchievements(true);
    s.ensureQuests();
    if (s.reminders) startReminders();
  }, []);

  // Back from HesabPay checkout (/?pay=…): open the shop and wait there for the server to confirm the payment.
  useEffect(() => {
    if (!signedIn && cloudEnabled) return;
    if (new URLSearchParams(window.location.search).has("pay")) { setView("shop"); void handlePayReturn(); }
  }, [signedIn]);

  // Sign-in is required: nothing else opens until the learner is signed in.
  if (cloudEnabled && !authChecked) return <Loading />;
  if (cloudEnabled && !signedIn) return <><AccountSheet required onClose={() => {}} /><PasswordRecovery /></>;
  if (!hasLanguage || !hasProfile) return <><Suspense fallback={<Loading />}><Onboarding /></Suspense><PasswordRecovery /></>;
  if (active) return <Suspense fallback={<Loading />}><Session key={JSON.stringify(active)} run={active}
    onExit={() => { setActive(null); if (active.type === "path") setView("learn"); }}
    onRestart={() => { const r = active; setActive(null); setTimeout(() => setActive(r)); }}
    onAskTeacher={TEACHER_ENABLED ? (draft) => { setActive(null); setTeacherDraft(draft); setView("teacher"); } : undefined} /></Suspense>;
  return <><Shell view={view} setView={setView} onStart={(id) => setActive({ type: "path", itemId: id })} onPractice={(mode) => setActive({ type: "practice", mode })}
    teacherDraft={teacherDraft} clearDraft={() => setTeacherDraft("")} /><PasswordRecovery /></>;
}
