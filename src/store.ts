import { create } from "zustand";
import { persist, createJSONStorage, type StateStorage } from "zustand/middleware";
import type { CourseId, Lang } from "./content/schema";
import { today, weekStart, addDays } from "./lib/text";
import { advanceStreak, streakOn, crossedMilestone, streakMilestoneGems, MAX_FREEZES } from "./lib/streak";
import { addMistake, removeMistake } from "./lib/mistakes";
import { DEFAULT_AVATAR, type AvatarConfig } from "./components/Avatar";
import { setSoundEnabled } from "./lib/sound";
import { setHapticsEnabled } from "./lib/haptics";
import { setPreferredVoice } from "./lib/speech";
import { XP } from "./lib/config";
import { energyAt, fullEnergy, gainEnergy, refillEnergy, spendEnergy as spend, finishBonus, plusActive, MAX_ENERGY, ENERGY_BONUS_CAP, type EnergyState } from "./lib/energy";
import { levelOf } from "./lib/levels";
import { THEME_LEVELS, themeUnlocked } from "./lib/themes";
import { computeRewards, type Rewards, type RunKind } from "./lib/rewards";
import { DAILY_COUNT, DAILY_POOL, WEEKLY_COUNT, WEEKLY_POOL, canClaim, fitQuests, pickQuests, questById, type Counters } from "./lib/quests";
import { achievementById, newlyUnlocked } from "./lib/achievements";
import { recordInDeck, gradeInDeck, type Deck, type Grade } from "./lib/srs";
import { buyProblem, itemById, isUniqueItem, wearOutfit, type Badge, type BuyProblem, type Frame, type Theme } from "./lib/shop";
import { ledgerSpent, newPurchaseId, type Purchase } from "./lib/wallet";
import { latestBreak, mergeRepairs, repairBlock, repairedStreak, type StreakBreak, type StreakRepair } from "./lib/streakRepair";
import { achievementStats, feedMarks } from "./lib/stats";
import { feedEvents, type FeedSnapshot } from "./lib/feed";
import { useSocial } from "./lib/socialStore";
import { enqueueRun, clearSynced, type QueuedRun } from "./lib/offlineQueue";
import { streakMoment, type StreakMoment } from "./lib/streakMoment";
import { addRun, type StudyLog } from "./lib/studyTime";

export { XP, MAX_ENERGY };
export const GOALS = [{ min: 5, xp: 10 }, { min: 10, xp: 20 }, { min: 15, xp: 30 }, { min: 20, xp: 50 }] as const;
/** Days of XP history kept (streak calendar, weekly chart, weekly XP). */
export const HISTORY_DAYS = 120;
/** A new learner starts with one streak shield. */
export const START_FREEZES = 1;

export interface Profile { name: string; level: number | null; reason: number | null; goal: number; avatar?: AvatarConfig }
export interface Daily {
  date: string; quests: string[]; claimed: string[];
  lessons: number; correct: number; words: number; combo: number; code: number; ds?: number; perfect: number;
  /** Items whose replay already paid XP today, and practice sessions that paid. */
  replays: string[]; practice: number;
}
export interface Weekly { start: string; quests: string[]; claimed: string[]; lessons: number; correct: number; perfect: number; combo: number }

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
  /** Streak shields ready to cover missed days (0 to MAX_FREEZES). */
  freezes: number;
  /** Gems as two growing totals, so merging two devices can never create gems. */
  gems: { earned: number; spent: number };
  bestCombo: number;
  perfectLessons: number;
  /** English words met in finished lessons (each lesson counted once). */
  wordsLearned: number;
  questsClaimed: number;
  /** XP earned per day (YYYY-MM-DD → XP), last HISTORY_DAYS days. */
  history: Record<string, number>;
  /** Days a streak shield saved. */
  shieldDays: string[];
  /** Active learning time and finished runs per day (lib/studyTime), for the learning calendar's heatmap. */
  studyLog?: StudyLog;
  daily: Daily;
  weekly: Weekly;
  achievements: string[];
  /** Shop items owned for good (themes, accessories, frames, outfits, badges). */
  owned: string[];
  /** Every gem purchase, one entry per purchase id (see lib/wallet); merged by id so nothing is charged twice. */
  purchases: Purchase[];
  /** Shield purchases (ledger ids) already added to `freezes`. */
  shieldsApplied: string[];
  /** Barfi's outfit: owned outfit item ids, one per slot (see lib/shop wearOutfit). */
  outfit: string[];
  /** The last shield day the "your shield saved your streak" sheet was shown for. */
  shieldSeen: string;
  /** The streak that broke when a lesson last restarted the count (for Streak Repair). */
  lastBreak: StreakBreak | null;
  /** Streak repairs done (one per break). */
  repairs: StreakRepair[];
  /** The break (its key) the repair offer was last shown for: offered once per break. */
  repairOffered: string;
  /** Energy refills bought with gems and not used yet (bought − used, at most MAX_ENERGY_REFILLS). */
  energyRefills: { bought: number; used: number };
  /** Energy as it was at a moment; the current value adds what regenerated since (see lib/energy). */
  energy: EnergyState;
  equipped: { theme: Theme; frame: Frame; badge?: Badge };
  /** Spaced-repetition deck (question ids and vocabulary cards). */
  srs: Deck;
  /** When this progress last changed (ms since 1970); decides which copy is newer when merging. */
  updatedAt: number;
}
export type ThemeMode = "system" | "light" | "dark";
interface Device {
  sound: boolean;
  haptics: boolean;
  /** The English reading voice chosen in settings (its voiceURI), or "" for the device default. Kept on this device. */
  voice?: string;
  themeMode: ThemeMode;
  reminders: boolean;
  /** Ids of recently finished runs, so a finish can never be counted twice. */
  sessions: string[];
  /** Paid gems and Barfi Super, read from the server for the signed-in learner (never written by the app). */
  paid: Paid;
  /** Finished runs not yet in a cloud save (see lib/offlineQueue). */
  pendingRuns: QueuedRun[];
  /** The last day the streak moment was shown on this device (once per day). */
  streakShown: string;
}
/** What the learner bought with real money, as the server recorded it. */
export interface Paid { userId: string | null; gems: number; plusUntil: number; checkedAt: number }
export const noPaid = (): Paid => ({ userId: null, gems: 0, plusUntil: 0, checkedAt: 0 });
type Progress = SyncedProgress & Device;

export interface RunResult {
  sessionId: string;
  kind: RunKind;
  /** The path item, for lessons, reviews and exams. */
  itemId?: string;
  course: CourseId;
  passed: boolean;
  correct: number; answered: number; mistakes: number;
  maxCombo: number; comboBonus: number;
  /** Lessons a clean review opens. */
  extra?: string[];
  /** English words in this lesson (counted once, on the first completion). */
  words?: number;
  unitComplete?: boolean;
}
export interface FinishSummary {
  duplicate: boolean;
  rewards: Rewards;
  goalHit: boolean; usedFreeze: boolean;
  levelBefore: number; levelAfter: number;
  streakBefore: number; streakAfter: number;
  streakMilestone: number | null; milestoneGems: number;
  /** Energy given for finishing (lesson +1, perfect +2 more, never above full). */
  energyBonus: number;
  achievements: string[];
  /** Quests finished by this run, ready to claim. */
  questsReady: string[];
  firstTime: boolean;
  /** The full-screen streak moment to show: milestone, the daily one, or none. */
  streakMoment: StreakMoment;
}

interface Actions {
  setLanguage(l: Lang | null): void;
  setCourse(c: CourseId): void;
  setGoal(g: number): void;
  setName(n: string): void;
  setAvatar(a: AvatarConfig): void;
  setSound(on: boolean): void;
  setHaptics(on: boolean): void;
  setVoice(id: string): void;
  setThemeMode(m: ThemeMode): void;
  setReminders(on: boolean): void;
  finishOnboarding(p: Profile, course: CourseId, skip: string[]): void;
  /** Record a finished item (low level: XP, streak, history); returns whether today's goal was just reached. */
  complete(id: string, xp: number, alsoComplete?: string[]): { goalHit: boolean; usedFreeze: boolean };
  /** Record a whole finished run once (rewards, counters, quests, achievements). */
  finishRun(r: RunResult): FinishSummary;
  /** Remember a wrong answer; a right answer on a first try clears it. Also schedules it for spaced repetition. */
  answered(questionId: string, ok: boolean, firstTry: boolean): void;
  /** A flashcard or practice answer: moves the card in the spaced-repetition deck. */
  reviewed(cardId: string, ok: boolean): void;
  /** A flashcard rated again / hard / good / easy (spaced repetition). */
  rated(cardId: string, grade: Grade): void;
  /** Make sure today's quests and this week's challenges are picked. */
  ensureQuests(): void;
  claimQuest(id: string): { xp: number; gems: number } | null;
  /** Spend gems on a shop item. `purchaseId` makes it idempotent: the same id is never charged twice. */
  buy(id: string, purchaseId?: string): BuyProblem | null;
  /** Put an owned outfit item on Barfi (replacing the item in its slot) or take it off. */
  wear(id: string, on: boolean): void;
  /** Give back the streak that just broke (after the two repair questions). False when no repair is possible. */
  repairStreak(): boolean;
  /** The shield sheet for `day` was shown. */
  markShieldSeen(day: string): void;
  /** The repair offer for break `key` was shown. */
  markRepairOffered(key: string): void;
  /** Spend energy for an answer (nothing with Barfi Super); returns the energy left. */
  spendEnergy(cost: number): number;
  /** Add energy (combo reward up to ENERGY_BONUS_CAP by default). */
  gainEnergy(n: number, cap?: number): number;
  /** Use one stored energy refill: energy goes back to full. */
  useEnergyRefill(): boolean;
  /** Buy a refill with gems and use it at once (out-of-energy screen). */
  buyEnergyRefill(): BuyProblem | null;
  /** Store what the server says the learner bought (paid gems, Plus). */
  setPaid(p: Paid): void;
  /** A cloud save made at `savedAt` went through: forget the runs it contains. */
  markSynced(savedAt: number): void;
  equip(p: Partial<SyncedProgress["equipped"]>): void;
  /** Unlock achievements already earned (silent: gems only, used for progress saved before achievements existed). */
  checkAchievements(silent?: boolean): string[];
  /** Replace the progress with merged or imported progress (keeps device settings such as sound). */
  applyProgress(p: SyncedProgress): void;
  reset(): void;
}

const freshDaily = (date = ""): Daily => ({ date, quests: [], claimed: [], lessons: 0, correct: 0, words: 0, combo: 0, code: 0, ds: 0, perfect: 0, replays: [], practice: 0 });
const freshWeekly = (start = ""): Weekly => ({ start, quests: [], claimed: [], lessons: 0, correct: 0, perfect: 0, combo: 0 });
export const freshProgress = (): SyncedProgress => ({
  language: null, course: "code", completed: [], xp: 0, streak: { count: 0, last: "" }, profile: null, today: { date: "", xp: 0 },
  bestStreak: 0, mistakes: [], freezes: START_FREEZES, gems: { earned: 0, spent: 0 }, bestCombo: 0, perfectLessons: 0, wordsLearned: 0,
  questsClaimed: 0, history: {}, shieldDays: [], daily: freshDaily(), weekly: freshWeekly(), achievements: [], owned: [],
  purchases: [], shieldsApplied: [], outfit: [], shieldSeen: "", lastBreak: null, repairs: [], repairOffered: "",
  energyRefills: { bought: 0, used: 0 }, energy: fullEnergy(0), equipped: { theme: "barfi", frame: "none" }, srs: {}, updatedAt: 0,
});
const freshDevice = (): Device => ({ sound: true, haptics: true, themeMode: "system", reminders: false, sessions: [], paid: noPaid(), pendingRuns: [], streakShown: "" });
const fresh = (): Progress => ({ ...freshProgress(), ...freshDevice() });

export const SYNCED_KEYS = ["language", "studyLog", "course", "completed", "xp", "streak", "profile", "today", "bestStreak", "mistakes", "freezes",
  "gems", "bestCombo", "perfectLessons", "wordsLearned", "questsClaimed", "history", "shieldDays", "daily", "weekly", "achievements",
  "owned", "energyRefills", "energy", "equipped", "srs", "updatedAt",
  "purchases", "shieldsApplied", "outfit", "shieldSeen", "lastBreak", "repairs", "repairOffered"] as const satisfies readonly (keyof SyncedProgress)[];
export const syncedOf = (s: SyncedProgress): SyncedProgress => Object.fromEntries(SYNCED_KEYS.map((k) => [k, s[k]])) as unknown as SyncedProgress;
const touch = () => ({ updatedAt: Date.now() });

/** Add XP to a day in the history, dropping days older than HISTORY_DAYS. */
export function addHistory(h: Record<string, number>, day: string, xp: number): Record<string, number> {
  const from = addDays(day, -HISTORY_DAYS);
  const out: Record<string, number> = {};
  for (const [d, v] of Object.entries(h)) if (d >= from) out[d] = v;
  out[day] = (out[day] ?? 0) + Math.max(0, xp);
  return out;
}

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
      return JSON.stringify("state" in parsed ? parsed : { state: { ...fresh(), ...parsed }, version: 0 });
    }
    const legacy = parseJSON(localStorage.getItem("programming-fundamentals-progress")) as { completed?: unknown; xp?: unknown } | null;
    const legacyLang = localStorage.getItem("pf-language");
    if ((!legacy || typeof legacy !== "object") && !legacyLang) return null;
    const completed = Array.isArray(legacy?.completed) ? legacy.completed.filter((x): x is string => typeof x === "string") : [];
    return JSON.stringify({ state: { ...fresh(), language: legacyLang === "ps" ? "ps" : "fa", completed, xp: Number(legacy?.xp) || 0 }, version: 0 });
  },
  setItem: (name, value) => { try { localStorage.setItem(name, value); } catch { /* storage full or blocked: keep going in memory */ } },
  removeItem: (name) => localStorage.removeItem(name),
};

/**
 * Gems to spend: earned in the app, plus gems bought (as the server recorded them), minus spent (the old total plus
 * the purchase ledger). Never below zero: if two devices spent the same gems offline, the shortfall is paid back from
 * the next gems earned (the shop stays closed until then), and no item is taken away.
 */
export const gemBalance = (s: Pick<SyncedProgress, "gems"> & { paid?: Paid; purchases?: readonly Purchase[] }) =>
  (s.gems?.earned ?? 0) + (s.paid?.gems ?? 0) - (s.gems?.spent ?? 0) - ledgerSpent(s.purchases ?? [], isUniqueItem);
export const gemsOf = (s: Pick<SyncedProgress, "gems"> & { paid?: Paid; purchases?: readonly Purchase[] }) => Math.max(0, gemBalance(s));
export const energyRefillsOf = (s: Pick<SyncedProgress, "energyRefills">) => Math.max(0, (s.energyRefills?.bought ?? 0) - (s.energyRefills?.used ?? 0));
/** True while Barfi Super (unlimited energy) is active for this learner. */
export const plusOf = (s: { paid?: Paid }, now = Date.now()) => plusActive(s.paid?.plusUntil, now);
/** Energy right now (after regeneration). */
export const energyOf = (s: Pick<SyncedProgress, "energy">, now = Date.now()) => energyAt(s.energy, now).value;

/** Bring progress saved with hearts (store version < 3) to energy: unused heart refills become energy refills. */
export function migrateHearts<T extends Record<string, unknown>>(p: T, now = Date.now()): T {
  const o = { ...p } as Record<string, unknown>;
  const old = o.heartRefills as { bought?: unknown; used?: unknown } | undefined;
  if (!o.energyRefills && old && typeof old === "object") o.energyRefills = { bought: Number(old.bought) || 0, used: Number(old.used) || 0 };
  delete o.heartRefills;
  if (!o.energy || typeof o.energy !== "object") o.energy = fullEnergy(now);
  return o as T;
}

/** Today's daily state (a fresh one when the day changed). */
export const dailyOf = (s: Pick<SyncedProgress, "daily">, d = today()) => (s.daily?.date === d ? s.daily : freshDaily(d));
export const weeklyOf = (s: Pick<SyncedProgress, "weekly">, d = today()) => (s.weekly?.start === weekStart(d) ? s.weekly : freshWeekly(weekStart(d)));
export const weekXp = (s: Pick<SyncedProgress, "history">, d = today()) => {
  const w = weekStart(d);
  return Object.entries(s.history ?? {}).reduce((n, [day, xp]) => (day >= w && day <= d ? n + xp : n), 0);
};
export const activeDaysInWeek = (s: Pick<SyncedProgress, "history">, d = today()) => {
  const w = weekStart(d);
  return Object.entries(s.history ?? {}).filter(([day, xp]) => day >= w && day <= d && xp > 0).length;
};
export function dailyCounters(s: SyncedProgress, d = today()): Counters {
  const x = dailyOf(s, d);
  return { lessons: x.lessons, xp: s.history?.[d] ?? 0, correct: x.correct, words: x.words, combo: x.combo, code: x.code, ds: x.ds ?? 0, perfect: x.perfect };
}
export function weeklyCounters(s: SyncedProgress, d = today()): Counters {
  const w = weeklyOf(s, d);
  return { lessons: w.lessons, xp: weekXp(s, d), correct: w.correct, perfect: w.perfect, combo: w.combo, days: activeDaysInWeek(s, d) };
}

// The DSA course became part of the programming course; a save that still points at it opens programming.
function withCourse<T extends { course?: unknown }>(s: T): T {
  return (s.course as string) === "dsa" ? { ...s, course: "code" } : s;
}

/** What the feed compares before and after a moment (see lib/feed). */
export function feedSnapshot(s: SyncedProgress, d = today()): FeedSnapshot {
  return { streak: streakOn(s.streak, s.freezes ?? 0, d), level: levelOf(s.xp ?? 0).level, xp: s.xp ?? 0, achievements: s.achievements ?? [], ...feedMarks(s.completed ?? [], s.language ?? "fa") };
}

export const useStore = create<Progress & Actions>()(persist((set, get) => {
  /** Queue the feed posts a moment earned (sent to the server by lib/social when signed in). Never breaks a run. */
  const post = (before: FeedSnapshot) => {
    try {
      const d = today();
      useSocial.getState().record(feedEvents(before, feedSnapshot(get(), d), d));
    } catch { /* the feed is optional */ }
  };
  /** Grant achievements whose conditions hold now. */
  const unlock = (silent: boolean): string[] => {
    const s = get();
    const ids = newlyUnlocked(achievementStats(s), s.achievements ?? []);
    if (!ids.length) return ids;
    const gems = ids.reduce((n, id) => n + (achievementById(id)?.gems ?? 0), 0);
    const xp = silent ? 0 : gems; // retro unlocks pay gems only, so old progress does not jump in this week's league
    const d = today();
    set({
      achievements: [...(s.achievements ?? []), ...ids],
      gems: { ...s.gems, earned: s.gems.earned + gems },
      ...(xp ? { xp: s.xp + xp, history: addHistory(s.history ?? {}, d, xp), today: { date: d, xp: (s.today.date === d ? s.today.xp : 0) + xp } } : {}),
      ...touch(),
    });
    return ids;
  };
  const readyQuests = (before: SyncedProgress, after: SyncedProgress): string[] => {
    const d = today();
    const done = (ids: string[], c0: Counters, c1: Counters) => ids.filter((id) => { const q = questById(id)!; return q && (c0[q.metric] ?? 0) < q.target && (c1[q.metric] ?? 0) >= q.target; });
    return [...done(dailyOf(after, d).quests, dailyCounters(before, d), dailyCounters(after, d)), ...done(weeklyOf(after, d).quests, weeklyCounters(before, d), weeklyCounters(after, d))];
  };
  return {
    ...fresh(),
    setLanguage: (language) => set({ language, ...touch() }),
    setCourse: (course) => { set({ course, ...touch() }); get().ensureQuests(); },
    setName: (name) => set((s) => ({ profile: s.profile ? { ...s.profile, name } : s.profile, ...touch() })),
    setAvatar: (avatar) => set((s) => ({ profile: s.profile ? { ...s.profile, avatar } : s.profile, ...touch() })),
    setSound: (sound) => { setSoundEnabled(sound); set({ sound }); },
    setHaptics: (haptics) => { setHapticsEnabled(haptics); set({ haptics }); },
    setVoice: (voice) => { setPreferredVoice(voice); set({ voice }); },
    setThemeMode: (themeMode) => set({ themeMode }),
    setReminders: (reminders) => set({ reminders }),
    setGoal: (goal) => set((s) => ({ profile: s.profile ? { ...s.profile, goal } : s.profile, ...touch() })),
    finishOnboarding: (profile, course, skip) => set((s) => ({ profile, course, completed: [...new Set([...s.completed, ...skip])], ...touch() })),
    complete(id, xp, alsoComplete = []) {
      const s = get(), d = today();
      const before = s.today.date === d ? s.today.xp : 0;
      const goalXp = GOALS[s.profile?.goal ?? 1].xp;
      const { streak, freezes, usedFreeze, covered } = advanceStreak(s.streak, s.freezes ?? START_FREEZES, d);
      // A lesson that restarts a broken streak at 1: remember the old streak so it can still be repaired.
      const broke = latestBreak(s.streak, s.freezes ?? START_FREEZES, d, null);
      set({
        ...(broke && streak.count === 1 ? { lastBreak: broke } : {}),
        completed: id ? [...new Set([...s.completed, id, ...alsoComplete])] : s.completed,
        xp: s.xp + xp, streak, freezes, bestStreak: Math.max(s.bestStreak ?? 0, streak.count), today: { date: d, xp: before + xp },
        history: addHistory(s.history ?? {}, d, xp),
        shieldDays: covered.length ? [...(s.shieldDays ?? []), ...covered].slice(-60) : s.shieldDays ?? [],
        ...touch(),
      });
      return { goalHit: before < goalXp && before + xp >= goalXp, usedFreeze };
    },
    finishRun(r) {
      const s0 = get(), d = today();
      const empty: Rewards = { base: 0, perfect: 0, combo: 0, unit: 0, total: 0, perfectRun: false };
      const lvl0 = levelOf(s0.xp).level, st0 = streakOn(s0.streak, s0.freezes, d);
      if ((s0.sessions ?? []).includes(r.sessionId)) {
        return { duplicate: true, rewards: empty, goalHit: false, usedFreeze: false, levelBefore: lvl0, levelAfter: lvl0, streakBefore: st0, streakAfter: st0, streakMilestone: null, milestoneGems: 0, energyBonus: 0, achievements: [], questsReady: [], firstTime: false, streakMoment: null };
      }
      const feedBefore = feedSnapshot(s0, d);
      get().ensureQuests();
      const s = get();
      const daily = dailyOf(s, d), weekly = weeklyOf(s, d);
      const firstTime = !!r.itemId && !s.completed.includes(r.itemId);
      const rewards = computeRewards({
        kind: r.kind, passed: r.passed, firstTime, replayPaidToday: !!r.itemId && daily.replays.includes(r.itemId),
        practicePaidToday: daily.practice, mistakes: r.mistakes, answered: r.answered, comboBonus: r.comboBonus, unitComplete: r.unitComplete && firstTime,
      });
      set({ sessions: [...(s.sessions ?? []), r.sessionId].slice(-30), studyLog: addRun(s.studyLog, d, r) });
      let goalHit = false, usedFreeze = false;
      if (r.passed) ({ goalHit, usedFreeze } = get().complete(r.itemId ?? "", rewards.total, r.extra ?? []));
      const s1 = get();
      const st1 = streakOn(s1.streak, s1.freezes, d);
      const isCode = r.course === "code";
      const lessonLike = r.kind !== "practice";
      const words = r.passed && firstTime && r.course === "en" ? r.words ?? 0 : 0;
      const perfect = r.passed && rewards.perfectRun && r.kind !== "practice" ? 1 : 0;
      const milestone = r.passed ? crossedMilestone(st0, st1) : null;
      const energyBefore = energyAt(s1.energy);
      const energyAfter = gainEnergy(energyBefore, finishBonus({ passed: r.passed, practice: r.kind === "practice", perfect: r.passed && rewards.perfectRun }), Date.now(), MAX_ENERGY);
      const energyBonus = energyAfter.value - energyBefore.value;
      const milestoneGems = milestone ? streakMilestoneGems(milestone) : 0;
      const nextDaily: Daily = {
        ...daily,
        lessons: daily.lessons + (r.passed && lessonLike ? 1 : 0),
        correct: daily.correct + (r.passed ? r.correct : 0),
        words: daily.words + words,
        combo: Math.max(daily.combo, r.maxCombo),
        code: daily.code + (r.passed && lessonLike && isCode ? 1 : 0),
        ds: (daily.ds ?? 0) + (r.passed && lessonLike && r.course === "ds" ? 1 : 0),
        perfect: daily.perfect + perfect,
        replays: r.passed && !firstTime && r.itemId && rewards.base > 0 ? [...daily.replays, r.itemId] : daily.replays,
        practice: daily.practice + (r.kind === "practice" && rewards.base > 0 ? 1 : 0),
      };
      const nextWeekly: Weekly = {
        ...weekly,
        lessons: weekly.lessons + (r.passed && lessonLike ? 1 : 0),
        correct: weekly.correct + (r.passed ? r.correct : 0),
        perfect: weekly.perfect + perfect,
        combo: Math.max(weekly.combo, r.maxCombo),
      };
      set({
        daily: nextDaily, weekly: nextWeekly,
        bestCombo: Math.max(s1.bestCombo ?? 0, r.maxCombo),
        perfectLessons: (s1.perfectLessons ?? 0) + (perfect && firstTime ? 1 : 0),
        wordsLearned: (s1.wordsLearned ?? 0) + words,
        gems: { ...s1.gems, earned: s1.gems.earned + milestoneGems },
        energy: energyAfter,
        ...touch(),
      });
      const achievements = unlock(false);
      post(feedBefore);
      const moment = streakMoment({ passed: r.passed, streakBefore: st0, streakAfter: st1, streakMilestone: milestone }, get().streakShown ?? "", d);
      set({
        ...(moment ? { streakShown: d } : {}),
        ...(r.passed ? { pendingRuns: enqueueRun(get().pendingRuns ?? [], { id: r.sessionId, day: d, item: r.itemId, xp: rewards.total, at: Date.now() }) } : {}),
      });
      const s2 = get();
      return {
        duplicate: false, rewards, goalHit, usedFreeze, levelBefore: lvl0, levelAfter: levelOf(s2.xp).level, streakBefore: st0, streakAfter: st1,
        streakMilestone: milestone, milestoneGems, energyBonus, achievements, questsReady: readyQuests(s, s2), firstTime, streakMoment: moment,
      };
    },
    answered(questionId, ok, firstTry) {
      const s = get(), d = today();
      const srs = recordInDeck(s.srs ?? {}, questionId, ok, d);
      if (!ok) set({ mistakes: addMistake(s.mistakes ?? [], questionId), srs, ...touch() });
      else if (firstTry && s.mistakes?.includes(questionId)) set({ mistakes: removeMistake(s.mistakes, questionId), srs, ...touch() });
      else if (srs !== s.srs) set({ srs, ...touch() });
    },
    reviewed(cardId, ok) {
      const s = get();
      set({ srs: recordInDeck(s.srs ?? {}, cardId, ok, today(), true), ...touch() });
      if (ok && s.mistakes?.includes(cardId)) set({ mistakes: removeMistake(s.mistakes, cardId) });
    },
    rated(cardId, grade) {
      const s = get();
      set({ srs: gradeInDeck(s.srs ?? {}, cardId, grade, today()), ...touch() });
      if (grade > 0 && s.mistakes?.includes(cardId)) set({ mistakes: removeMistake(s.mistakes, cardId) });
    },
    ensureQuests() {
      const s = get(), d = today(), w = weekStart(d);
      const daily = dailyOf(s, d), weekly = weeklyOf(s, d);
      const patch: Partial<SyncedProgress> = {};
      if (s.daily?.date !== d || !daily.quests.length) patch.daily = { ...daily, quests: pickQuests(DAILY_POOL, d, s.course, DAILY_COUNT) };
      else {
        // After a course switch, a quest only for the old course (like "finish a programming lesson") gets a fitting replacement.
        const fit = fitQuests(DAILY_POOL, daily.quests, daily.claimed, d, s.course, DAILY_COUNT);
        if (fit.join() !== daily.quests.join()) patch.daily = { ...daily, quests: fit };
      }
      if (s.weekly?.start !== w || !weekly.quests.length) patch.weekly = { ...weekly, quests: pickQuests(WEEKLY_POOL, w, s.course, WEEKLY_COUNT) };
      if (patch.daily || patch.weekly) set({ ...patch, ...touch() });
    },
    claimQuest(id) {
      get().ensureQuests();
      const s = get(), d = today();
      const q = questById(id);
      if (!q) return null;
      const isDaily = id.startsWith("d-");
      const scope = isDaily ? dailyOf(s, d) : weeklyOf(s, d);
      const counters = isDaily ? dailyCounters(s, d) : weeklyCounters(s, d);
      if (!canClaim(id, scope.quests, counters, scope.claimed)) return null;
      const claimed = [...scope.claimed, id];
      const feedBefore = feedSnapshot(s, d);
      set({
        ...(isDaily ? { daily: { ...(scope as Daily), claimed } } : { weekly: { ...(scope as Weekly), claimed } }),
        gems: { ...s.gems, earned: s.gems.earned + q.gems },
        xp: s.xp + q.xp, history: addHistory(s.history ?? {}, d, q.xp), today: { date: d, xp: (s.today.date === d ? s.today.xp : 0) + q.xp },
        questsClaimed: (s.questsClaimed ?? 0) + 1,
        ...touch(),
      });
      unlock(false);
      post(feedBefore);
      return { xp: q.xp, gems: q.gems };
    },
    buy(id, purchaseId) {
      const s = get();
      const pid = purchaseId ?? newPurchaseId();
      // The same purchase again (a double tap, a retried call): it already happened, charge nothing.
      if ((s.purchases ?? []).some((p) => p.id === pid)) return null;
      const problem = buyProblem({ gems: gemsOf(s), freezes: s.freezes, energyRefills: energyRefillsOf(s), owned: s.owned ?? [] }, id);
      if (problem) return problem;
      const it = itemById(id)!;
      const qty = it.qty ?? 1;
      // One set() call: the gems, the item and the ledger entry change together or not at all.
      const patch: Partial<SyncedProgress> = { purchases: [...(s.purchases ?? []), { id: pid, item: id, qty, price: it.price, at: Date.now() }] };
      if (it.kind === "freeze") { patch.freezes = Math.min(MAX_FREEZES, s.freezes + qty); patch.shieldsApplied = [...(s.shieldsApplied ?? []), pid]; }
      else if (it.kind === "energy") patch.energyRefills = { ...s.energyRefills, bought: s.energyRefills.bought + 1 };
      else {
        const owned = [...(s.owned ?? []), id];
        patch.owned = owned;
        if (it.kind === "theme") patch.equipped = { ...s.equipped, theme: it.value as Theme };
        if (it.kind === "frame") patch.equipped = { ...s.equipped, frame: it.value as Frame };
        if (it.kind === "badge") patch.equipped = { ...s.equipped, badge: it.value as Badge };
        if (it.kind === "outfit") patch.outfit = wearOutfit(s.outfit ?? [], id, owned, true);
        if (it.kind === "accessory" && s.profile) patch.profile = { ...s.profile, avatar: { ...(s.profile.avatar ?? DEFAULT_AVATAR), acc: it.value as number } };
      }
      set({ ...patch, ...touch() });
      return null;
    },
    wear(id, on) {
      const s = get();
      const outfit = wearOutfit(s.outfit ?? [], id, s.owned ?? [], on);
      if (outfit.join() !== (s.outfit ?? []).join()) set({ outfit, ...touch() });
    },
    repairStreak() {
      const s = get(), d = today();
      const b = latestBreak(s.streak, s.freezes ?? 0, d, s.lastBreak);
      if (!b || repairBlock(b, s.repairs ?? [], d)) return false;
      const streak = repairedStreak(s.streak, b, d);
      set({ streak, bestStreak: Math.max(s.bestStreak ?? 0, streak.count), repairs: mergeRepairs(s.repairs, [{ key: b.key, count: b.count, day: d }]), ...touch() });
      return true;
    },
    markShieldSeen: (day) => { if (day > (get().shieldSeen ?? "")) set({ shieldSeen: day, ...touch() }); },
    markRepairOffered: (key) => { if (key !== get().repairOffered) set({ repairOffered: key, ...touch() }); },
    spendEnergy(cost) {
      const s = get();
      const energy = spend(s.energy, cost, Date.now(), plusOf(s));
      if (energy.value !== energyOf(s) || energy.at !== s.energy?.at) set({ energy, ...touch() });
      return energy.value;
    },
    gainEnergy(n, cap = ENERGY_BONUS_CAP) {
      const s = get();
      const energy = gainEnergy(s.energy, n, Date.now(), cap);
      set({ energy, ...touch() });
      return energy.value;
    },
    useEnergyRefill() {
      const s = get();
      if (energyRefillsOf(s) <= 0 || energyOf(s) >= MAX_ENERGY) return false;
      set({ energyRefills: { ...s.energyRefills, used: s.energyRefills.used + 1 }, energy: refillEnergy(s.energy), ...touch() });
      return true;
    },
    buyEnergyRefill() {
      const s = get();
      if (energyOf(s) >= MAX_ENERGY) return "full";
      const it = itemById("energy-refill")!;
      if (gemsOf(s) < it.price) return "gems";
      set({ purchases: [...(s.purchases ?? []), { id: newPurchaseId(), item: it.id, qty: 0, price: it.price, at: Date.now() }], energy: refillEnergy(s.energy), ...touch() });
      return null;
    },
    setPaid: (paid) => set({ paid }),
    markSynced: (savedAt) => { const q = get().pendingRuns ?? []; if (q.length) set({ pendingRuns: clearSynced(q, savedAt) }); },
    equip(p) {
      const s = get();
      const owns = (kind: "theme" | "frame" | "badge", v: string) => v === "barfi" || v === "none" || (s.owned ?? []).includes(`${kind}-${v}`);
      // Themes open by level since v0.10.0 (lib/themes.ts), not only by purchase.
      const themeOpen = (v: string) => owns("theme", v) || (v in THEME_LEVELS && themeUnlocked(v as Theme, levelOf(s.xp ?? 0).level, s.owned ?? []));
      const next = { ...s.equipped };
      if (p.theme && themeOpen(p.theme)) next.theme = p.theme;
      if (p.frame && owns("frame", p.frame)) next.frame = p.frame;
      if (p.badge && owns("badge", p.badge)) next.badge = p.badge;
      set({ equipped: next, ...touch() });
    },
    checkAchievements: (silent = false) => unlock(silent),
    applyProgress: (p) => set(syncedOf(p)),
    reset: () => { const s = get(); set({ ...fresh(), energy: fullEnergy(), sound: s.sound, haptics: s.haptics, voice: s.voice, themeMode: s.themeMode, sessions: s.sessions, paid: s.paid, streakShown: s.streakShown, ...touch() }); },
  };
}, {
  name: "barfi-progress", version: 3, storage: createJSONStorage(() => progressStorage),
  // v3: hearts became energy (unused heart refills are kept as energy refills; energy starts full).
  migrate: (s) => withCourse({ ...fresh(), energy: fullEnergy(), ...migrateHearts((s ?? {}) as Record<string, unknown>) }) as unknown as Progress,
  // Saves from before these fields existed simply get the defaults.
  merge: (persisted, current) => withCourse({ ...current, ...fresh(), energy: fullEnergy(), ...(persisted as Partial<Progress>) }),
  partialize: (s) => Object.fromEntries(Object.entries(s).filter(([, v]) => typeof v !== "function")) as Progress,
  onRehydrateStorage: () => (s) => { if (s) { setSoundEnabled(s.sound !== false); setHapticsEnabled(s.haptics !== false); setPreferredVoice(s.voice ?? ""); } },
}));

export const avatarOf = (s: Progress) => s.profile?.avatar ?? DEFAULT_AVATAR;

// Derived values.
export const streakNow = (s: Pick<SyncedProgress, "streak" | "freezes">) => streakOn(s.streak, s.freezes ?? 0, today());
export const xpToday = (s: Pick<SyncedProgress, "today">) => (s.today.date === today() ? s.today.xp : 0);
export const goalOf = (s: Pick<SyncedProgress, "profile">) => GOALS[s.profile?.goal ?? 1];
