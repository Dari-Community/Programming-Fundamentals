// Saving, checking and merging copies of the learner's progress (backup files and the cloud).
// Loaded on demand: it pulls in Zod, which the rest of the app does not need at start-up.
import { z } from "zod";
import { GOALS, syncedOf, migrateHearts, type SyncedProgress } from "../store";
import { ENERGY_BONUS_CAP, MAX_ENERGY } from "./energy";
import { MAX_MISTAKES } from "./mistakes";
import { MAX_FREEZES } from "./streak";
import { THEMES, FRAMES, BADGES, isShieldItem, isUniqueItem, wearOutfit } from "./shop";
import { mergeLedgers, unappliedShields, MAX_LEDGER } from "./wallet";
import { applyRepair, mergeRepairs } from "./streakRepair";
import { mergeDecks, MAX_CARDS, type Deck } from "./srs";
import { mergeStudy } from "./studyTime";

const day = z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/);
const count = z.number().finite().min(0).transform(Math.floor);
const small = z.number().int().min(0).max(50);
const ids = z.array(z.string().max(80)).max(200);
const freshDaily = () => ({ date: "", quests: [], claimed: [], lessons: 0, correct: 0, words: 0, combo: 0, code: 0, ds: 0, perfect: 0, replays: [], practice: 0 });
const freshWeekly = () => ({ start: "", quests: [], claimed: [], lessons: 0, correct: 0, perfect: 0, combo: 0 });
const AvatarSchema = z.object({ skin: small, hair: small, hairColor: small, head: small, headColor: small, eyes: small, mouth: small, glasses: small, shirt: small, bg: small, acc: small.optional().catch(undefined) });
const ProfileSchema = z.object({
  name: z.string().trim().min(1).max(40),
  level: z.number().int().min(0).max(10).nullable().catch(null),
  reason: z.number().int().min(0).max(10).nullable().catch(null),
  goal: z.number().int().min(0).max(GOALS.length - 1).catch(1),
  avatar: AvatarSchema.optional().catch(undefined),
});

/** A progress object from a file or the cloud. Missing fields get safe defaults; wrong shapes are rejected. */
export const ProgressSchema = z.object({
  language: z.enum(["fa", "ps"]).nullable().default(null),
  // The DSA course is now part of the programming course; old progress that pointed at it opens programming.
  course: z.preprocess((v) => (v === "dsa" ? "code" : v), z.enum(["code", "en", "ds", "abc"]).catch("code").default("code")),
  completed: z.array(z.string().max(120)).max(5000).default([]),
  xp: count.default(0),
  streak: z.object({ count, last: day }).default({ count: 0, last: "" }),
  profile: ProfileSchema.nullable().default(null),
  today: z.object({ date: day, xp: count }).default({ date: "", xp: 0 }),
  bestStreak: count.default(0),
  mistakes: z.array(z.string().max(160)).default([]).transform((m) => m.slice(-MAX_MISTAKES)),
  freezes: z.number().int().min(0).max(MAX_FREEZES).catch(1).default(1),
  gems: z.object({ earned: count, spent: count }).catch({ earned: 0, spent: 0 }).default({ earned: 0, spent: 0 }),
  bestCombo: count.catch(0).default(0),
  perfectLessons: count.catch(0).default(0),
  wordsLearned: count.catch(0).default(0),
  questsClaimed: count.catch(0).default(0),
  history: z.record(z.string().regex(/^\d{4}-\d{2}-\d{2}$/), count).catch({}).default({})
    .transform((h) => Object.fromEntries(Object.entries(h).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, 400))),
  shieldDays: z.array(day).max(400).catch([]).default([]),
  studyLog: z.record(z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.object({
    s: count.transform((v) => Math.min(v, 86_400)), l: count, c: count.optional().catch(undefined), a: count.optional().catch(undefined),
    u: z.record(z.string().max(160), count).optional().catch(undefined) }))
    .optional().catch(undefined).transform((log) => (log ? mergeStudy(log, {}) : undefined)),
  daily: z.object({
    date: day, quests: ids, claimed: ids, lessons: count, correct: count, words: count, combo: count, code: count, ds: count.catch(0).default(0), perfect: count,
    replays: z.array(z.string().max(120)).max(500), practice: count,
  }).catch(freshDaily).default(freshDaily),
  weekly: z.object({ start: day, quests: ids, claimed: ids, lessons: count, correct: count, perfect: count, combo: count }).catch(freshWeekly).default(freshWeekly),
  achievements: ids.catch([]).default([]),
  owned: ids.catch([]).default([]),
  energyRefills: z.object({ bought: count, used: count }).catch({ bought: 0, used: 0 }).default({ bought: 0, used: 0 }),
  // A copy with no energy (written before energy existed) gets full energy at time 0, so any copy that has real energy wins a merge.
  energy: z.object({ value: z.number().finite().min(0).max(ENERGY_BONUS_CAP).transform(Math.floor), at: count })
    .catch({ value: MAX_ENERGY, at: 0 }).default({ value: MAX_ENERGY, at: 0 }),
  equipped: z.object({ theme: z.enum(THEMES).catch("barfi"), frame: z.enum(FRAMES).catch("none"), badge: z.enum(BADGES).catch("none").default("none") })
    .catch({ theme: "barfi", frame: "none", badge: "none" }).default({ theme: "barfi", frame: "none", badge: "none" }),
  // The gem ledger (lib/wallet). A broken entry is dropped on its own rather than losing the whole ledger.
  purchases: z.array(z.unknown()).max(MAX_LEDGER).catch([]).default([])
    .transform((list) => list.flatMap((x) => { const r = PurchaseSchema.safeParse(x); return r.success ? [r.data] : []; })),
  shieldsApplied: z.array(z.string().max(80)).max(MAX_LEDGER).catch([]).default([]),
  outfit: z.array(z.string().max(80)).max(10).catch([]).default([]),
  shieldSeen: day.catch("").default(""),
  lastBreak: z.object({ key: day, count, freezes: count }).nullable().catch(null).default(null),
  repairs: z.array(z.object({ key: day, count, day })).max(40).catch([]).default([]),
  repairOffered: day.catch("").default(""),
  srs: z.record(z.string().max(160), z.object({ b: z.number().int().min(0).max(5), due: day, lapses: count, seen: count, e: z.number().min(1).max(4).optional().catch(undefined), i: z.number().int().min(0).max(3650).optional().catch(undefined) })).catch({}).default({})
    .transform((d) => Object.fromEntries(Object.entries(d).slice(0, MAX_CARDS)) as Deck),
  updatedAt: count.default(0),
});

const PurchaseSchema = z.object({ id: z.string().min(1).max(80), item: z.string().max(80), qty: count, price: count, at: count });

export const BACKUP_APP = "barfi";
export interface Backup { app: typeof BACKUP_APP; version: 1; exportedAt: string; progress: SyncedProgress }

export const makeBackup = (p: SyncedProgress, now = new Date()): Backup => ({ app: BACKUP_APP, version: 1, exportedAt: now.toISOString(), progress: syncedOf(p) });

/** Read progress from cloud data or any object; throws when it is not Barfi progress. */
export function parseProgress(data: unknown): SyncedProgress {
  // Copies saved with hearts: unused heart refills become energy refills. (No energy given here: the schema default is used.)
  if (data && typeof data === "object" && "heartRefills" in data) {
    const { energy, ...rest } = migrateHearts(data as Record<string, unknown>);
    data = "energy" in data ? { ...rest, energy } : rest;
  }
  return ProgressSchema.parse(data) as SyncedProgress;
}

/** Read a backup file (or a raw copy of the saved state); throws a readable error when it is not one. */
export function parseBackup(text: string): SyncedProgress {
  let data: unknown;
  try { data = JSON.parse(text); } catch { throw new Error("not-json"); }
  if (!data || typeof data !== "object") throw new Error("not-barfi");
  const o = data as Record<string, unknown>;
  const inner = o.app === BACKUP_APP ? o.progress : "state" in o ? o.state : o;
  if (!inner || typeof inner !== "object" || !("completed" in inner || "xp" in inner)) throw new Error("not-barfi");
  return parseProgress(inner);
}

const later = (a: string, b: string) => (a > b ? a : b); // YYYY-MM-DD compares as text

/**
 * Merge two copies of progress so nothing earned is lost: lessons are united, XP and best streak take
 * the larger, the streak and today's XP follow the later day, and the profile and settings come from
 * the copy changed most recently (updatedAt).
 */
export function mergeProgress(a: SyncedProgress, b: SyncedProgress): SyncedProgress {
  const [older, newer] = (b.updatedAt ?? 0) > (a.updatedAt ?? 0) ? [a, b] : [b, a];
  const streakFrom = a.streak.last !== b.streak.last
    ? (later(a.streak.last, b.streak.last) === a.streak.last ? a : b)
    : (a.streak.count !== b.streak.count ? (a.streak.count > b.streak.count ? a : b) : newer);
  const today = a.today.date === b.today.date
    ? { date: a.today.date, xp: Math.max(a.today.xp, b.today.xp) }
    : (later(a.today.date, b.today.date) === a.today.date ? a.today : b.today);
  const mistakes = [...older.mistakes, ...newer.mistakes].reverse().filter((x, i, all) => all.indexOf(x) === i).reverse().slice(-MAX_MISTAKES);
  const union = (x: readonly string[], y: readonly string[]) => [...new Set([...x, ...y])];
  // Daily and weekly counters: the same day keeps the larger of each counter, otherwise the later day wins.
  const daily = a.daily.date === b.daily.date
    ? { date: a.daily.date, quests: newer.daily.quests.length ? newer.daily.quests : older.daily.quests, claimed: union(a.daily.claimed, b.daily.claimed),
        lessons: Math.max(a.daily.lessons, b.daily.lessons), correct: Math.max(a.daily.correct, b.daily.correct), words: Math.max(a.daily.words, b.daily.words),
        combo: Math.max(a.daily.combo, b.daily.combo), code: Math.max(a.daily.code, b.daily.code), ds: Math.max(a.daily.ds ?? 0, b.daily.ds ?? 0), perfect: Math.max(a.daily.perfect, b.daily.perfect),
        replays: union(a.daily.replays, b.daily.replays), practice: Math.max(a.daily.practice, b.daily.practice) }
    : (later(a.daily.date, b.daily.date) === a.daily.date ? a.daily : b.daily);
  const weekly = a.weekly.start === b.weekly.start
    ? { start: a.weekly.start, quests: newer.weekly.quests.length ? newer.weekly.quests : older.weekly.quests, claimed: union(a.weekly.claimed, b.weekly.claimed),
        lessons: Math.max(a.weekly.lessons, b.weekly.lessons), correct: Math.max(a.weekly.correct, b.weekly.correct),
        perfect: Math.max(a.weekly.perfect, b.weekly.perfect), combo: Math.max(a.weekly.combo, b.weekly.combo) }
    : (later(a.weekly.start, b.weekly.start) === a.weekly.start ? a.weekly : b.weekly);
  // Gem purchases: united by id (lib/wallet). Shields bought on the device whose streak was not kept are added once.
  const purchases = mergeLedgers(a.purchases, b.purchases);
  const shields = unappliedShields(purchases, streakFrom.shieldsApplied ?? [], isShieldItem);
  const owned = union(union(a.owned, b.owned), purchases.filter((p) => isUniqueItem(p.item)).map((p) => p.item));
  // Streak repairs: one made on the other device is applied to the streak kept here (lib/streakRepair).
  const repairs = mergeRepairs(a.repairs, b.repairs);
  const seenRepairs = new Set((streakFrom.repairs ?? []).map((r) => r.key));
  const streak = repairs.filter((r) => !seenRepairs.has(r.key)).reduce(applyRepair, { ...streakFrom.streak });
  const laterBreak = !a.lastBreak ? b.lastBreak : !b.lastBreak ? a.lastBreak : (a.lastBreak.key >= b.lastBreak.key ? a.lastBreak : b.lastBreak);
  const history: Record<string, number> = { ...a.history };
  for (const [d, v] of Object.entries(b.history)) history[d] = Math.max(history[d] ?? 0, v);
  return {
    gems: { earned: Math.max(a.gems.earned, b.gems.earned), spent: Math.max(a.gems.spent, b.gems.spent) },
    bestCombo: Math.max(a.bestCombo, b.bestCombo),
    perfectLessons: Math.max(a.perfectLessons, b.perfectLessons),
    wordsLearned: Math.max(a.wordsLearned, b.wordsLearned),
    questsClaimed: Math.max(a.questsClaimed, b.questsClaimed),
    history,
    ...(a.studyLog || b.studyLog ? { studyLog: mergeStudy(a.studyLog, b.studyLog) } : {}),
    shieldDays: union(a.shieldDays, b.shieldDays).sort().slice(-60),
    daily, weekly,
    achievements: union(a.achievements, b.achievements),
    owned,
    purchases,
    shieldsApplied: union(union(a.shieldsApplied ?? [], b.shieldsApplied ?? []), shields.ids),
    outfit: (newer.outfit ?? []).reduce<string[]>((o, id) => wearOutfit(o, id, owned, true), []),
    shieldSeen: later(a.shieldSeen ?? "", b.shieldSeen ?? ""),
    lastBreak: laterBreak ?? null,
    repairs,
    repairOffered: later(a.repairOffered ?? "", b.repairOffered ?? ""),
    energyRefills: { bought: Math.max(a.energyRefills.bought, b.energyRefills.bought), used: Math.max(a.energyRefills.used, b.energyRefills.used) },
    // Energy goes up and down, so it is not a growing total: the copy changed most recently wins,
    // unless that copy never had energy (written by an app from before energy).
    energy: { ...(newer.energy.at > 0 || older.energy.at === 0 ? newer.energy : older.energy) },
    equipped: { badge: "none", ...newer.equipped },
    srs: mergeDecks(a.srs, b.srs),
    language: newer.language ?? older.language,
    course: newer.course ?? older.course,
    completed: [...new Set([...newer.completed, ...older.completed])],
    xp: Math.max(a.xp, b.xp),
    streak,
    freezes: Math.min(MAX_FREEZES, streakFrom.freezes + shields.units),
    bestStreak: Math.max(a.bestStreak, b.bestStreak, a.streak.count, b.streak.count, streak.count),
    profile: newer.profile ?? older.profile,
    today,
    mistakes,
    updatedAt: Math.max(a.updatedAt ?? 0, b.updatedAt ?? 0),
  };
}
