// The Android home-screen widget (streak and best combo). The app writes the values to Capacitor Preferences
// (Android SharedPreferences "CapacitorStorage", keys "barfi.widget.*") and asks the native BarfiWidget plugin
// to redraw; the widget also redraws by itself every 30 minutes and works out from the saved date whether the
// streak is still alive. Loaded only inside the app.
import { registerPlugin } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";
import { useStore } from "../store";
import { UI } from "../i18n/ui";
import { extraFor } from "../i18n/extra";
import { comboTier } from "./combo";
import { widgetValues, type WidgetValues } from "./widgetValues";

interface BarfiWidgetPlugin { refresh(): Promise<void> }
const BarfiWidget = registerPlugin<BarfiWidgetPlugin>("BarfiWidget");

let lastWritten = "";
/** Write the widget's values (only when they changed) and redraw it. */
export async function syncWidget(force = false): Promise<void> {
  const s = useStore.getState();
  if (!s.profile) return;
  const lang = s.language ?? "fa";
  const t = UI[lang];
  const v: WidgetValues = widgetValues(s, {
    streakLabel: t.streak, comboLabel: extraFor(lang).widgetCombo, comboWord: t.comboTiers[comboTier(s.bestCombo ?? 0)] ?? "",
  });
  const key = JSON.stringify(v);
  if (!force && key === lastWritten) return;
  try {
    await Promise.all(Object.entries(v).map(([k, value]) => Preferences.set({ key: `barfi.widget.${k}`, value: String(value) })));
    lastWritten = key;
    await BarfiWidget.refresh();
  } catch { /* no widget support (web or an old app build): nothing to draw */ }
}
