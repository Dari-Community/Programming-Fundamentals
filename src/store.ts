import { create } from "zustand";
import { persist, createJSONStorage, type StateStorage } from "zustand/middleware";
import type { CourseId, Lang } from "./content/schema";
import { daysBetween, today } from "./lib/text";
import { DEFAULT_AVATAR, type AvatarConfig } from "./components/Avatar";
import { setSoundEnabled } from "./lib/sound";

export const GOALS = [{ min: 5, xp: 10 }, { min: 10, xp: 20 }, { min: 15, xp: 30 }, { min: 20, xp: 50 }] as const;
export const XP = { lesson: 20, review: 30, exam: 50, replay: 5 } as const;
export const MAX_HEARTS = 5;

export interface Profile { name: string; level: number | null; reason: number | null; goal: number; avatar?: AvatarConfig }
interface Progress {
  language: Lang | null;
  course: CourseId;
  completed: string[];
  xp: number;
  streak: { count: number; last: string };
  profile: Profile | null;
  today: { date: string; xp: number };
  sound: boolean;
  bestStreak: number;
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
  complete(id: string, xp: number, alsoComplete?: string[]): { goalHit: boolean };
  reset(): void;
}

const fresh: Progress = { language: null, course: "code", completed: [], xp: 0, streak: { count: 0, last: "" }, profile: null, today: { date: "", xp: 0 }, sound: true, bestStreak: 0 };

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
  setLanguage: (language) => set({ language }),
  setCourse: (course) => set({ course }),
  setName: (name) => set((s) => ({ profile: s.profile ? { ...s.profile, name } : s.profile })),
  setAvatar: (avatar) => set((s) => ({ profile: s.profile ? { ...s.profile, avatar } : s.profile })),
  setSound: (sound) => { setSoundEnabled(sound); set({ sound }); },
  setGoal: (goal) => set((s) => ({ profile: s.profile ? { ...s.profile, goal } : s.profile })),
  finishOnboarding: (profile, course, skip) => set((s) => ({ profile, course, completed: [...new Set([...s.completed, ...skip])] })),
  complete(id, xp, alsoComplete = []) {
    const s = get(), d = today();
    const before = s.today.date === d ? s.today.xp : 0;
    const goalXp = GOALS[s.profile?.goal ?? 1].xp;
    let streak = s.streak;
    if (streak.last !== d) {
      const diff = streak.last ? daysBetween(streak.last, d) : 99;
      streak = { count: diff === 1 ? streak.count + 1 : 1, last: d };
    }
    set({
      completed: [...new Set([...s.completed, id, ...alsoComplete])],
      xp: s.xp + xp, streak, bestStreak: Math.max(s.bestStreak ?? 0, streak.count), today: { date: d, xp: before + xp },
    });
    return { goalHit: before < goalXp && before + xp >= goalXp };
  },
  reset: () => set({ ...fresh, sound: get().sound }),
}), { name: "barfi-progress", version: 1, storage: createJSONStorage(() => progressStorage), migrate: (s) => ({ ...fresh, ...(s as Partial<Progress>) }),
  onRehydrateStorage: () => (s) => { if (s) setSoundEnabled(s.sound !== false); } }));

export const avatarOf = (s: Progress) => s.profile?.avatar ?? DEFAULT_AVATAR;

// Derived values.
export const streakNow = (s: Progress) => {
  if (!s.streak.last) return 0;
  return daysBetween(s.streak.last, today()) <= 1 ? s.streak.count : 0;
};
export const xpToday = (s: Progress) => (s.today.date === today() ? s.today.xp : 0);
export const goalOf = (s: Progress) => GOALS[s.profile?.goal ?? 1];
