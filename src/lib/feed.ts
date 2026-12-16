// The social feed: which moments become posts, how posts are deduplicated, how community highlights are ranked,
// and how a reaction changes a post. Pure rules only; the Supabase calls live in social.ts.
// The database mirrors the significance and score formulas in supabase/migrations/0004_social.sql: keep both in sync.
import type { ArtName } from "../components/art";
import type { CourseId } from "../content/schema";
import { LEAGUES, isLeague, type League } from "./league";

export const FEED_KINDS = ["streak", "level", "achievement", "section", "course", "league-up", "league-top", "xp"] as const;
export type FeedKind = (typeof FEED_KINDS)[number];
export const isFeedKind = (x: unknown): x is FeedKind => typeof x === "string" && (FEED_KINDS as readonly string[]).includes(x);

/** Extra facts a post needs to be shown (never personal data). */
export interface FeedMeta { achievement?: string; course?: CourseId; section?: number; league?: League; rank?: number }
/** A moment worth posting, before it reaches the server. `key` is unique per learner, so a moment posts once. */
export interface FeedDraft { kind: FeedKind; key: string; value: number; meta: FeedMeta; at: number }

/** Streak lengths that make a post (a broken streak can post the same length again: the key carries the day). */
export const FEED_STREAKS = [7, 14, 30, 50, 100, 150, 200, 250, 300, 365, 500, 730, 1000] as const;
/** Levels that make a post: every fifth. */
export const FEED_LEVEL_EVERY = 5;
/** Total XP that makes a post. */
export const FEED_XP = [1000, 5000, 10000, 25000, 50000, 100000] as const;
/** Emoji a learner can congratulate with (the database allows exactly these). */
export const REACTIONS = ["🎉", "🔥", "💪", "👏", "❤️"] as const;
export type Reaction = (typeof REACTIONS)[number];
export const isReaction = (x: unknown): x is Reaction => typeof x === "string" && (REACTIONS as readonly string[]).includes(x);
/** Posts kept on the device until they reach the server (or forever without cloud save, as the learner's own history). */
export const MAX_OUTBOX = 30;

/** What the generator compares before and after a finished run. */
export interface FeedSnapshot {
  streak: number; level: number; xp: number; achievements: readonly string[];
  /** Finished sections as "course:index" and finished courses, see stats.feedMarks. */
  sections: readonly string[]; courses: readonly string[];
}

/** Achievements that say the same as another post made in the same moment (a 7-day streak is one post, not two). */
const COVERED_BY: Record<string, (d: FeedDraft) => boolean> = {
  streak7: (d) => d.kind === "streak" && d.value === 7,
  streak30: (d) => d.kind === "streak" && d.value === 30,
  level10: (d) => d.kind === "level" && d.value === 10,
  xp1000: (d) => d.kind === "xp" && d.value === 1000,
  graduate: (d) => d.kind === "course",
  "code-expert": (d) => d.kind === "course" && (d.meta.course === "code" || d.meta.course === "ds"),
};

const crossed = (list: readonly number[], before: number, after: number) => list.filter((m) => before < m && after >= m);

/** The posts a change from `before` to `after` earns. `day` is the local date (YYYY-MM-DD) of the change. */
export function feedEvents(before: FeedSnapshot, after: FeedSnapshot, day: string, at = Date.now()): FeedDraft[] {
  const out: FeedDraft[] = [];
  const add = (kind: FeedKind, key: string, value: number, meta: FeedMeta = {}) => out.push({ kind, key, value, meta, at });
  // Only the biggest streak milestone of one moment is posted (a shield can jump past two).
  const streak = crossed(FEED_STREAKS, before.streak, after.streak).at(-1);
  if (streak) add("streak", `streak-${streak}-${day}`, streak);
  const level = Math.floor(after.level / FEED_LEVEL_EVERY) * FEED_LEVEL_EVERY;
  if (after.level > before.level && level > before.level && level >= FEED_LEVEL_EVERY) add("level", `level-${level}`, level);
  const xp = crossed(FEED_XP, before.xp, after.xp).at(-1);
  if (xp) add("xp", `xp-${xp}`, xp);
  for (const c of after.courses) if (!before.courses.includes(c)) add("course", `course-${c}`, 1, { course: c as CourseId });
  for (const s of after.sections) {
    if (before.sections.includes(s)) continue;
    const [course, index] = s.split(":");
    // The last section of a course is announced by the course post.
    if (after.courses.includes(course) && !before.courses.includes(course) && isLastSection(after.sections, s)) continue;
    add("section", `section-${course}-${index}`, Number(index) + 1, { course: course as CourseId, section: Number(index) });
  }
  for (const id of after.achievements) {
    if (before.achievements.includes(id)) continue;
    if (COVERED_BY[id] && out.some(COVERED_BY[id])) continue;
    add("achievement", `ach-${id}`, 1, { achievement: id });
  }
  return out;
}
const isLastSection = (sections: readonly string[], s: string) => {
  const [course, index] = s.split(":");
  return !sections.some((x) => x.startsWith(`${course}:`) && Number(x.split(":")[1]) > Number(index));
};

/** Posts from how last week's league ended, made when the first write of a new week picks the league. */
export function leagueEvents(prev: { league: League; rank: number; size: number; xp: number; week: string } | null, next: League, week: string, at = Date.now()): FeedDraft[] {
  if (!prev || !isLeague(prev.league)) return [];
  const out: FeedDraft[] = [];
  if (prev.xp > 0 && prev.size >= 3 && prev.rank >= 1 && prev.rank <= 3) {
    out.push({ kind: "league-top", key: `league-top-${prev.week}`, value: prev.rank, meta: { league: prev.league, rank: prev.rank }, at });
  }
  if (LEAGUES.indexOf(next) > LEAGUES.indexOf(prev.league)) out.push({ kind: "league-up", key: `league-up-${week}`, value: LEAGUES.indexOf(next), meta: { league: next }, at });
  return out;
}

/** Add drafts to the outbox once each (by key), skipping keys already posted, newest kept when full. */
export function enqueue(outbox: readonly FeedDraft[], posted: readonly string[], drafts: readonly FeedDraft[], max = MAX_OUTBOX): FeedDraft[] {
  const seen = new Set([...posted, ...outbox.map((d) => d.key)]);
  const fresh: FeedDraft[] = [];
  for (const d of drafts) if (!seen.has(d.key)) { seen.add(d.key); fresh.push(d); }
  return [...outbox, ...fresh].slice(-max);
}

// ---------- significance and ranking ----------

/** How notable a post is, 0..100 (mirrored by public.feed_significance in the migration). */
export function significance(kind: FeedKind, value: number, meta: FeedMeta = {}): number {
  const leagueTier = meta.league && isLeague(meta.league) ? LEAGUES.indexOf(meta.league) : 0;
  switch (kind) {
    case "streak": return value >= 365 ? 100 : value >= 100 ? 85 : value >= 50 ? 65 : value >= 30 ? 50 : value >= 14 ? 30 : 20;
    case "course": return 90;
    case "section": return 55;
    case "league-top": return Math.min(100, (value === 1 ? 60 : value === 2 ? 50 : 45) + leagueTier * 6);
    case "league-up": return Math.min(100, 30 + Math.max(leagueTier, value) * 8);
    case "level": return Math.min(80, 15 + value);
    case "xp": return value >= 100000 ? 95 : value >= 50000 ? 85 : value >= 25000 ? 70 : value >= 10000 ? 60 : value >= 5000 ? 45 : 30;
    case "achievement": return 25;
  }
}

/** Hours after which a post counts half as much in the highlights. */
export const HALF_LIFE_HOURS = 48;
/** How far back the highlights look. */
export const HIGHLIGHT_DAYS = 7;
/** At most this many highlights from one learner, so one busy learner cannot fill the list. */
export const HIGHLIGHTS_PER_USER = 2;

export interface Rankable { id: string; user_id: string; kind: FeedKind; value: number; meta: FeedMeta; created_at: string; total: number }

/** Significance fading with age, plus a little for each congratulation (`total`) (mirrored by public.feed_highlights). */
export function highlightScore(e: Rankable, now = Date.now()): number {
  const hours = Math.max(0, (now - Date.parse(e.created_at)) / 3_600_000);
  return significance(e.kind, e.value, e.meta) * Math.pow(0.5, hours / HALF_LIFE_HOURS) + 4 * Math.log2(1 + Math.max(0, e.total));
}

/** The community highlights: recent, most notable first, a few per learner. */
export function rankHighlights<T extends Rankable>(events: readonly T[], now = Date.now(), limit = 20): T[] {
  const from = now - HIGHLIGHT_DAYS * 86_400_000;
  const scored = events
    .filter((e) => { const t = Date.parse(e.created_at); return t >= from && t <= now + 60_000; })
    .map((e) => ({ e, s: highlightScore(e, now) }))
    .sort((a, b) => b.s - a.s || Date.parse(b.e.created_at) - Date.parse(a.e.created_at) || (a.e.id < b.e.id ? -1 : 1));
  const perUser = new Map<string, number>();
  const out: T[] = [];
  for (const { e } of scored) {
    const n = perUser.get(e.user_id) ?? 0;
    if (n >= HIGHLIGHTS_PER_USER) continue;
    perUser.set(e.user_id, n + 1);
    out.push(e);
    if (out.length >= limit) break;
  }
  return out;
}

// ---------- reactions ----------

export interface ReactionState { mine: Reaction | null; total: number; counts: Partial<Record<Reaction, number>> }

/**
 * The post after the learner taps an emoji: the same emoji again takes the reaction back, another emoji changes it.
 * One reaction per learner per post, so the total only moves when there was none or it is taken back.
 */
export function toggleReaction(s: ReactionState, emoji: Reaction): ReactionState {
  const counts = { ...s.counts };
  const dec = (r: Reaction) => { const n = (counts[r] ?? 0) - 1; if (n > 0) counts[r] = n; else delete counts[r]; };
  if (s.mine === emoji) { dec(emoji); return { mine: null, total: Math.max(0, s.total - 1), counts }; }
  if (s.mine) dec(s.mine);
  counts[emoji] = (counts[emoji] ?? 0) + 1;
  return { mine: emoji, total: s.mine ? s.total : s.total + 1, counts };
}

/** The emoji to show beside a post's count, most used first (ties in the picker's order). */
export const topReactions = (counts: ReactionState["counts"], n = 3): Reaction[] =>
  REACTIONS.filter((r) => (counts[r] ?? 0) > 0).sort((a, b) => (counts[b] ?? 0) - (counts[a] ?? 0) || REACTIONS.indexOf(a) - REACTIONS.indexOf(b)).slice(0, n);

// ---------- showing a post ----------

/** The illustration for a post. */
export function feedIcon(kind: FeedKind, meta: FeedMeta, achievementIcon?: ArtName): ArtName {
  switch (kind) {
    case "streak": return "flame";
    case "level": return "mountain";
    case "xp": return "gem";
    case "course": return "gradcap";
    case "section": return "flag";
    case "league-up": return meta.league && isLeague(meta.league) ? (`league-${meta.league}` as ArtName) : "arrow-up";
    case "league-top": return meta.rank === 1 ? "medal-gold" : meta.rank === 2 ? "medal-silver" : "medal-bronze";
    case "achievement": return achievementIcon ?? "trophy";
  }
}

export type Ago = { unit: "now" | "min" | "hour" | "day" | "week"; n: number };
/** How long ago a post was made, for "5 minutes ago" style labels. */
export function ago(iso: string, now = Date.now()): Ago {
  const s = Math.max(0, (now - Date.parse(iso)) / 1000);
  if (!Number.isFinite(s) || s < 60) return { unit: "now", n: 0 };
  if (s < 3600) return { unit: "min", n: Math.floor(s / 60) };
  if (s < 86400) return { unit: "hour", n: Math.floor(s / 3600) };
  if (s < 7 * 86400) return { unit: "day", n: Math.floor(s / 86400) };
  return { unit: "week", n: Math.floor(s / (7 * 86400)) };
}

/** Usernames: 3 to 20 of a-z, 0-9 and _ (checked again in the database). */
export const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
export const normUsername = (v: string) => v.trim().replace(/^@/, "").toLowerCase();
