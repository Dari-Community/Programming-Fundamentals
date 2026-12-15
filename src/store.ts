import { create } from "zustand";
import { persist, createJSONStorage, type StateStorage } from "zustand/middleware";
import type { CourseId, Lang } from "./content/schema";
import { today } from "./lib/text";
import { advanceStreak, streakOn, MAX_FREEZES } from "./lib/streak";
import { addMistake, removeMistake } from "./lib/mistakes";
import { DEFAULT_AVATAR, type AvatarConfig } from "./components/Avatar";
import { setSoundEnabled } from "./lib/sound";

export const GOALS = [{ min: 5, xp: 10 }, { min: 10, xp: 20 }, { min: 15, xp: 30 }, { min: 20, xp: 50 }] as const;
export const XP = { lesson: 20, review: 30, exam: 50, replay: 5 } as const;
export const MAX_HEARTS = 5;

export interface Profile { name: string; level: number | null; reason: number | null; goal: number; avatar?: AvatarConfig }
/** Everything that belongs to the learner's progress (saved in exports and in the cloud). */
export interface SyncedProgress {
  language: Lang | null;
  course: CourseId;
  completed: string[];
  xp: number;
  streak: { count: number; last: string };
  profile: Profile | null;
  today: { date: string; xp: number };
  bestStreak: number;
  /** Ids of questions answered wrong (newest last), see lib/mistakes. */
  mistakes: string[];
  /** Streak freezes ready to cover a missed day (0 or 1). */
  freezes: number;
  /** When this progress last changed (ms since 1970); decides which copy is newer when merging. */
  updatedAt: number;
}
interface Progress extends SyncedProgress {
  sound: boolean;
}
interface Actions {
  setLanguage(l: Lang | null): void;
  setCourse(c: CourseId): void;
  setGoal(g: number): void;
  setName(n: string): void;
  setAvatar(a: AvatarConfig): void;
  setSound(on: boolean): void;
  finishOnboarding(p: Profile, course: CourseId, skip: string[]): void;
  /** Record a finished item; returns the XP earned and whether today's goal was just reached. */
  complete(id: string, xp: number, alsoComplete?: string[]): { goalHit: boolean; usedFreeze: boolean };
  /** Remember a wrong answer; a right answer on a first try clears it. */
  answered(questionId: string, ok: boolean, firstTry: boolean): void;
  /** Replace the progress with merged or imported progress (keeps device settings such as sound). */
  applyProgress(p: SyncedProgress): void;
  reset(): void;
}

const fresh: Progress = { language: null, course: "code", completed: [], xp: 0, streak: { count: 0, last: "" }, profile: null, today: { date: "", xp: 0 }, sound: true, bestStreak: 0, mistakes: [], freezes: MAX_FREEZES, updatedAt: 0 };
export const SYNCED_KEYS = ["language", "course", "completed", "xp", "streak", "profile", "today", "bestStreak", "mistakes", "freezes", "updatedAt"] as const satisfies readonly (keyof SyncedProgress)[];
export const syncedOf = (s: SyncedProgress): SyncedProgress => Object.fromEntries(SYNCED_KEYS.map((k) => [k, s[k]])) as unknown as SyncedProgress;
const touch = () => ({ updatedAt: Date.now() });

// v0.1 saved a plain object (and the first version used another key); read both so nobody loses progress.
// Corrupt or hand-edited data must never crash the app: fall back to a fresh start instead.
const parseJSON = (raw: string | null): unknown => {
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
};
export const progressStorage: StateStorage = {
  getItem(name) {
    const parsed = parseJSON(localStorage.getItem(name));
    if (parsed && typeof parsed === "object") {
      return JSON.stringify("state" in parsed ? parsed : { state: { ...fresh, ...parsed }, version: 0 });
    }
    const legacy = parseJSON(localStorage.getItem("programming-fundamentals-progress")) as { completed?: unknown; xp?: unknown } | null;
    const legacyLang = localStorage.getItem("pf-language");
    if ((!legacy || typeof legacy !== "object") && !legacyLang) return null;
    const completed = Array.isArray(legacy?.completed) ? legacy.completed.filter((x): x is string => typeof x === "string") : [];
    return JSON.stringify({ state: { ...fresh, language: legacyLang === "ps" ? "ps" : "fa", completed, xp: Number(legacy?.xp) || 0 }, version: 0 });
  },
  setItem: (name, value) => { try { localStorage.setItem(name, value); } catch { /* storage full or blocked: keep going in memory */ } },
  removeItem: (name) => localStorage.removeItem(name),
};

export const useStore = create<Progress & Actions>()(persist((set, get) => ({
  ...fresh,
  setLanguage: (language) => set({ language, ...touch() }),
  setCourse: (course) => set({ course, ...touch() }),
  setName: (name) => set((s) => ({ profile: s.profile ? { ...s.profile, name } : s.profile, ...touch() })),
  setAvatar: (avatar) => set((s) => ({ profile: s.profile ? { ...s.profile, avatar } : s.profile, ...touch() })),
  setSound: (sound) => { setSoundEnabled(sound); set({ sound }); },
  setGoal: (goal) => set((s) => ({ profile: s.profile ? { ...s.profile, goal } : s.profile, ...touch() })),
  finishOnboarding: (profile, course, skip) => set((s) => ({ profile, course, completed: [...new Set([...s.completed, ...skip])], ...touch() })),
  complete(id, xp, alsoComplete = []) {
    const s = get(), d = today();
    const before = s.today.date === d ? s.today.xp : 0;
    const goalXp = GOALS[s.profile?.goal ?? 1].xp;
    const { streak, freezes, usedFreeze } = advanceStreak(s.streak, s.freezes ?? MAX_FREEZES, d);
    set({
      completed: [...new Set([...s.completed, id, ...alsoComplete])],
      xp: s.xp + xp, streak, freezes, bestStreak: Math.max(s.bestStreak ?? 0, streak.count), today: { date: d, xp: before + xp }, ...touch(),
    });
    return { goalHit: before < goalXp && before + xp >= goalXp, usedFreeze };
  },
  answered(questionId, ok, firstTry) {
    const s = get();
    if (!ok) set({ mistakes: addMistake(s.mistakes ?? [], questionId), ...touch() });
    else if (firstTry && s.mistakes?.includes(questionId)) set({ mistakes: removeMistake(s.mistakes, questionId), ...touch() });
  },
  applyProgress: (p) => set(syncedOf(p)),
  reset: () => set({ ...fresh, sound: get().sound, ...touch() }),
}), { name: "barfi-progress", version: 1, storage: createJSONStorage(() => progressStorage), migrate: (s) => ({ ...fresh, ...(s as Partial<Progress>) }),
  onRehydrateStorage: () => (s) => { if (s) setSoundEnabled(s.sound !== false); } }));

export const avatarOf = (s: Progress) => s.profile?.avatar ?? DEFAULT_AVATAR;

// Derived values.
export const streakNow = (s: Progress) => streakOn(s.streak, s.freezes ?? 0, today());
export const xpToday = (s: Progress) => (s.today.date === today() ? s.today.xp : 0);
export const goalOf = (s: Progress) => GOALS[s.profile?.goal ?? 1];
