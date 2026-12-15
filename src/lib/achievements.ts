// Achievements: each has a condition on real progress and a gem reward. Unlocked ids are stored, so each pays once.
import type { ArtName } from "../components/art";
import { addDays, weekStart } from "./text";

export interface AchStats {
  lessons: number; perfectLessons: number; xp: number; level: number; bestStreak: number; bestCombo: number;
  examsPassed: number; coursesTouched: number; coursesComplete: number; words: number;
  codeLessons: number; codeCoursesComplete: number; perfectWeek: boolean; questsClaimed: number;
}
export interface Achievement { id: string; icon: ArtName; gems: number; check(s: AchStats): boolean; /** progress 0..1 for the gallery */ progress(s: AchStats): number }

const at = (v: number, n: number) => Math.min(1, v / n);
const a = (id: string, icon: ArtName, gems: number, value: (s: AchStats) => number, target: number): Achievement =>
  ({ id, icon, gems, check: (s) => value(s) >= target, progress: (s) => at(value(s), target) });

export const ACHIEVEMENTS: readonly Achievement[] = [
  a("first-lesson", "paw", 5, (s) => s.lessons, 1),
  a("first-perfect", "sparkles", 5, (s) => s.perfectLessons, 1),
  a("three-days", "flame", 5, (s) => s.bestStreak, 3),
  a("xp100", "gem", 10, (s) => s.xp, 100),
  a("unit-champion", "trophy", 10, (s) => s.examsPassed, 1),
  a("combo-starter", "bolt", 5, (s) => s.bestCombo, 5),
  a("streak7", "calendar", 15, (s) => s.bestStreak, 7),
  a("code-beginner", "laptop", 10, (s) => s.codeLessons, 5),
  a("explorer", "globe", 15, (s) => s.coursesTouched, 3),
  a("xp1000", "crown", 25, (s) => s.xp, 1000),
  a("combo-master", "whirl", 20, (s) => s.bestCombo, 15),
  a("vocab-explorer", "books", 15, (s) => s.words, 50),
  a("perfect-week", "calendar-check", 20, (s) => (s.perfectWeek ? 1 : 0), 1),
  a("quest-hunter", "target", 15, (s) => s.questsClaimed, 10),
  a("level10", "mountain", 20, (s) => s.level, 10),
  a("streak30", "volcano", 40, (s) => s.bestStreak, 30),
  a("graduate", "gradcap", 50, (s) => s.coursesComplete, 1),
  a("code-expert", "brain", 40, (s) => s.codeCoursesComplete, 1),
];
export const achievementById = (id: string) => ACHIEVEMENTS.find((x) => x.id === id);

/** Achievements whose condition holds now but that are not unlocked yet. */
export const newlyUnlocked = (s: AchStats, unlocked: readonly string[]) => ACHIEVEMENTS.filter((x) => !unlocked.includes(x.id) && x.check(s)).map((x) => x.id);

/** True when some whole Monday–Sunday week in `history` met the daily goal on all seven days. */
export function hasPerfectWeek(history: Record<string, number>, goalXp: number): boolean {
  const weeks = new Set(Object.keys(history).map(weekStart));
  for (const w of weeks) {
    let ok = true;
    for (let i = 0; i < 7 && ok; i++) ok = (history[addDays(w, i)] ?? 0) >= goalXp;
    if (ok) return true;
  }
  return false;
}
