import { lazy, Suspense, useEffect, useState } from "react";
import { useStore } from "./store";
import { useLang, Loading } from "./components/ui";
import { Shell, lastSegment, type View } from "./screens/Shell";
import type { Run } from "./screens/Session";
import { PasswordRecovery, AccountSheet } from "./components/Account";
import { cloudEnabled, useCloud } from "./lib/supabase";
import { startReminders } from "./lib/reminders";
import { TEACHER_ENABLED } from "./lib/config";
import { useStreakBadge } from "./components/StreakWidget";
import { handlePayReturn } from "./lib/pay";
import { isNative } from "./lib/platform";
import { useNet } from "./lib/net";
import { useSocial } from "./lib/socialStore";
import { useProgressWatchers } from "./lib/appWatchers";
import { ReminderAsk } from "./components/ReminderAsk";
import { InstallPrompt } from "./components/InstallPrompt";
import { detectKeyboard } from "./lib/keys";
import { StreakSheets } from "./components/StreakSheets";
import { inviteCodeFromLocation, savePendingInvite } from "./lib/invite";

// Screens that are not the home screen load on demand, keeping the first download small.
const Session = lazy(() => import("./screens/Session").then((m) => ({ default: m.Session })));
import { ResetUndoBar } from "./components/ResetUndo";
import { sharedProfileId } from "./lib/profileLink";
import { useStudyClock } from "./lib/studyTracker";
const BuddyLayer = lazy(() => import("./components/StudyBuddies").then((m) => ({ default: m.BuddyLayer })));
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
      if (isNative()) void import("./lib/native").then((m) => m.themeStatusBar(dark));
    };
    apply();
    mq?.addEventListener?.("change", apply);
    return () => mq?.removeEventListener?.("change", apply);
  }, [mode]);
  useEffect(() => { document.documentElement.dataset.accent = accent; }, [accent]);
}

/** Keep the next lessons of the open course saved for offline use (lib/offline), refreshed as the learner moves on. */
function useOfflineLessons() {
  const course = useStore((s) => s.course), lang = useStore((s) => s.language);
  const done = useStore((s) => s.completed.length);
  const online = useNet((n) => n.online);
  useEffect(() => {
    if (!lang) return;
    const id = setTimeout(() => {
      void import("./lib/offline").then((m) => m.prepareOffline(course, lang, useStore.getState().completed, online));
    }, 2500);
    return () => clearTimeout(id);
  }, [course, lang, done, online]);
}

export default function App() {
  const lang = useLang();
  const hasLanguage = useStore((s) => !!s.language);
  const hasProfile = useStore((s) => !!s.profile);
  const signedIn = useCloud((c) => !!c.user);
  const authChecked = useCloud((c) => c.checked);
  // A study buddy invite link (/i/CODE or ?invite=CODE): kept through sign-in, then offered by BuddyLayer.
  useState(() => {
    const code = inviteCodeFromLocation(location.pathname, location.search, import.meta.env.BASE_URL);
    if (!code) return;
    savePendingInvite(code);
    const url = new URL(location.href); url.pathname = import.meta.env.BASE_URL; url.searchParams.delete("invite"); history.replaceState(history.state, "", url);
  });
  // A home-screen shortcut opens the app on a tab (?view=profile).
  const [view, setView] = useState<View>(() => {
    // A shared profile link (?u=<id>) opens that learner's profile.
    const shared = sharedProfileId(location.search);
    if (shared) {
      useSocial.getState().openPeople({ kind: "learner", id: shared }, true);
      const url = new URL(location.href); url.searchParams.delete("u"); history.replaceState(history.state, "", url);
      return "people";
    }
    const v = new URLSearchParams(location.search).get("view");
    // League and feed are the two halves of the community tab; ?view=community opens the half chosen last.
    return v === "profile" || v === "practice" || v === "league" || v === "feed" ? v : v === "community" ? lastSegment() : "learn";
  });
  const [active, setActive] = useState<Run | null>(null);
  const [teacherDraft, setTeacherDraft] = useState("");
  // Screens visited, for the Android back button (the website keeps its own browser history).
  const [trail, setTrail] = useState<View[]>([]);
  const go = (v: View) => { if (v !== view) setTrail((t) => [...t, view].slice(-20)); setView(v); };
  useTheme();
  useStreakBadge();
  useProgressWatchers();
  useOfflineLessons();
  useStudyClock(!!active); // learning time for the calendar heatmap (lib/studyTime)
  useEffect(() => {
    if (!isNative()) return;
    void import("./lib/native").then((m) => m.setNavigateBack(() => {
      if (view === "people" && useSocial.getState().backPeople()) return true;
      if (trail.length) { setView(trail[trail.length - 1]); setTrail(trail.slice(0, -1)); window.scrollTo({ top: 0 }); return true; }
      if (view !== "learn") { setView("learn"); return true; }
      return false; // home: leave the app
    }));
  }, [view, trail]);

  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  // Number hints on answer options appear once a physical keyboard is used (lib/keys.ts).
  useEffect(() => detectKeyboard(), []);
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
  if (cloudEnabled && !authChecked) return <Loading screen />;
  if (cloudEnabled && !signedIn) return <><AccountSheet required onClose={() => {}} /><PasswordRecovery /></>;
  if (!hasLanguage || !hasProfile) return <><Suspense fallback={<Loading screen />}><Onboarding /></Suspense><PasswordRecovery /><ResetUndoBar /></>;
  if (active) return <Suspense fallback={<Loading screen />}><Session key={JSON.stringify(active)} run={active}
    onExit={() => { setActive(null); if (active.type === "path") { setView("learn"); setTrail([]); } }}
    onRestart={() => { const r = active; setActive(null); setTimeout(() => setActive(r)); }}
    onAskTeacher={TEACHER_ENABLED ? (draft) => { setActive(null); setTeacherDraft(draft); go("teacher"); } : undefined} /></Suspense>;
  return <><ResetUndoBar /><Shell view={view} setView={go} onStart={(id) => setActive({ type: "path", itemId: id })} onPractice={(mode) => setActive({ type: "practice", mode })}
    teacherDraft={teacherDraft} clearDraft={() => setTeacherDraft("")} /><StreakSheets onShop={() => go("shop")} /><ReminderAsk />{!isNative() && <InstallPrompt />}<Suspense fallback={null}><BuddyLayer /></Suspense><PasswordRecovery /></>;
}
