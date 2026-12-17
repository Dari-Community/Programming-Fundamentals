// What the home-screen widget shows, as plain strings (pure, so it can be tested). See lib/widget.ts.
import type { Lang } from "../content/schema";
import type { Streak } from "./streak";

export interface WidgetValues {
  /** Streak count as of `streakLast` (the widget drops it to 0 itself once missed days outnumber shields). */
  streak: number; streakLast: string; freezes: number;
  /** Best combo ever (answers right in a row) and its tier word. */
  combo: number; comboWord: string;
  lang: Lang; streakLabel: string; comboLabel: string;
}

export function widgetValues(
  s: { streak: Streak; freezes?: number; bestCombo?: number; language: Lang | null },
  labels: { streakLabel: string; comboLabel: string; comboWord: string },
): WidgetValues {
  return {
    streak: Math.max(0, Math.floor(s.streak?.count ?? 0)), streakLast: s.streak?.last ?? "", freezes: Math.max(0, s.freezes ?? 0),
    combo: Math.max(0, Math.floor(s.bestCombo ?? 0)), comboWord: labels.comboWord,
    lang: s.language ?? "fa", streakLabel: labels.streakLabel, comboLabel: labels.comboLabel,
  };
}
