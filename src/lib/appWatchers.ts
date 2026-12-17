// Things that follow the learner's progress while the app runs: the toast when a level-up unlocks an accent theme,
// friend streaks (check-in and reload), and in the Android app the home-screen widget and the streak reminders (rescheduled whenever the streak changes).
import { useEffect } from "react";
import { useStore } from "../store";
import { UI } from "../i18n/ui";
import { extraFor } from "../i18n/extra";
import { useToasts } from "../components/Celebrate";
import { levelOf } from "./levels";
import { themesUnlockedBetween } from "./themes";
import { isNative } from "./platform";
import { cloudEnabled, useCloud } from "./supabase";

/** Wait this long after a level-up before the theme toast, so it lands after the level-up moment. */
const THEME_TOAST_DELAY = 2600;

export function useProgressWatchers() {
  useEffect(() => {
    const native = isNative();
    const widget = () => { if (native) void import("./widget").then((m) => m.syncWidget()); };
    const reminders = () => { if (native) void import("./localReminders").then((m) => m.syncLocalReminders()); };
    // Friend streaks: report today's lesson, then reload them (the reminders mention a friend who is waiting).
    const friends = () => {
      if (!cloudEnabled || !useCloud.getState().user) return;
      void import("./friendStreaks").then(async (m) => {
        await m.checkinFriendStreaks(useStore.getState().streak?.last ?? "");
        if (await m.loadFriendStreaks()) reminders();
      });
    };
    const unsubCloud = useCloud.subscribe((c, prev) => { if (c.user?.id !== prev.user?.id) friends(); });
    const unsub = useStore.subscribe((s, prev) => {
      // A level-up that opens accent themes: a small toast for each.
      const before = levelOf(prev.xp ?? 0).level, after = levelOf(s.xp ?? 0).level;
      if (after > before && prev.profile) {
        const opened = themesUnlockedBetween(before, after, s.owned ?? []);
        if (opened.length) {
          const t = UI[s.language ?? "fa"], x = extraFor(s.language);
          setTimeout(() => opened.forEach((th) => useToasts.getState().push({ kind: "text", icon: `theme-${th}`, text: x.themeUnlockedToast(t.themes[th]) })), THEME_TOAST_DELAY);
        }
      }
      if (s.streak !== prev.streak || s.freezes !== prev.freezes || s.bestCombo !== prev.bestCombo || s.language !== prev.language || s.profile !== prev.profile) widget();
      if (s.streak !== prev.streak || s.freezes !== prev.freezes || s.reminders !== prev.reminders || s.language !== prev.language) reminders();
      if (s.streak?.last !== prev.streak?.last) friends();
    });
    // On start and every time the app comes back: the day may have changed (tonight's reminders, the widget's streak).
    const onResume = () => { if (native) void import("./widget").then((m) => m.syncWidget(true)); reminders(); friends(); };
    onResume();
    window.addEventListener("barfi:resume", onResume);
    return () => { unsub(); unsubCloud(); window.removeEventListener("barfi:resume", onResume); };
  }, []);
}
