// Saving, checking and merging copies of the learner's progress (backup files and the cloud).
// Loaded on demand: it pulls in Zod, which the rest of the app does not need at start-up.
import { z } from "zod";
import { GOALS, syncedOf, type SyncedProgress } from "../store";
import { MAX_MISTAKES } from "./mistakes";
import { MAX_FREEZES } from "./streak";

const day = z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/);
const count = z.number().finite().min(0).transform(Math.floor);
const small = z.number().int().min(0).max(50);
const AvatarSchema = z.object({ skin: small, hair: small, hairColor: small, head: small, headColor: small, eyes: small, mouth: small, glasses: small, shirt: small, bg: small });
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
  course: z.enum(["code", "en", "dsa"]).default("code"),
  completed: z.array(z.string().max(120)).max(5000).default([]),
  xp: count.default(0),
  streak: z.object({ count, last: day }).default({ count: 0, last: "" }),
  profile: ProfileSchema.nullable().default(null),
  today: z.object({ date: day, xp: count }).default({ date: "", xp: 0 }),
  bestStreak: count.default(0),
  mistakes: z.array(z.string().max(160)).default([]).transform((m) => m.slice(-MAX_MISTAKES)),
  freezes: z.number().int().min(0).max(MAX_FREEZES).catch(MAX_FREEZES).default(MAX_FREEZES),
  updatedAt: count.default(0),
});

export const BACKUP_APP = "barfi";
export interface Backup { app: typeof BACKUP_APP; version: 1; exportedAt: string; progress: SyncedProgress }

export const makeBackup = (p: SyncedProgress, now = new Date()): Backup => ({ app: BACKUP_APP, version: 1, exportedAt: now.toISOString(), progress: syncedOf(p) });

/** Read progress from cloud data or any object; throws when it is not Barfi progress. */
export function parseProgress(data: unknown): SyncedProgress {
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
  return {
    language: newer.language ?? older.language,
    course: newer.course ?? older.course,
    completed: [...new Set([...newer.completed, ...older.completed])],
    xp: Math.max(a.xp, b.xp),
    streak: { ...streakFrom.streak },
    freezes: streakFrom.freezes,
    bestStreak: Math.max(a.bestStreak, b.bestStreak, a.streak.count, b.streak.count),
    profile: newer.profile ?? older.profile,
    today,
    mistakes,
    updatedAt: Math.max(a.updatedAt ?? 0, b.updatedAt ?? 0),
  };
}
