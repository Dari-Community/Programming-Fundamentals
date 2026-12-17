// Accent themes unlock by level (since v0.10.0) instead of being bought with gems. Levels come from total XP
// (lib/levels.ts): a lesson gives 20 XP, so level 3 (140 XP) is about a day of learning, level 6 (500 XP) about
// a week, and level 10 (1260 XP) a few weeks. Themes bought in the shop before v0.10.0 stay unlocked for good.
import type { Theme } from "./shop";
import { levelOf } from "./levels";

/** The level each accent theme unlocks at ("barfi" is always open). */
export const THEME_LEVELS: Readonly<Record<Theme, number>> = { barfi: 1, sunset: 3, night: 6, garden: 10 };

/** True when the learner may use `theme`: reached its level, or bought it earlier ("theme-<name>" in owned). */
export const themeUnlocked = (theme: Theme, level: number, owned: readonly string[] = []) =>
  theme === "barfi" || level >= THEME_LEVELS[theme] || owned.includes(`theme-${theme}`);

/** Themes a level-up from `levelBefore` to `levelAfter` opens, leaving out ones already bought. */
export function themesUnlockedBetween(levelBefore: number, levelAfter: number, owned: readonly string[] = []): Theme[] {
  if (levelAfter <= levelBefore) return [];
  return (Object.keys(THEME_LEVELS) as Theme[]).filter((th) => th !== "barfi" && THEME_LEVELS[th] > levelBefore && THEME_LEVELS[th] <= levelAfter && !owned.includes(`theme-${th}`));
}

/** The learner's level from total XP (convenience for the screens). */
export const levelForXp = (xp: number) => levelOf(xp).level;
