// Following, the feed and congratulations on Supabase. Loaded on demand; every call answers with a status instead of
// throwing, so the feed never breaks the app (no cloud, signed out, offline, tables not created yet).
// Tables, policies and RPCs: supabase/migrations/0004_social.sql. Only real learners appear; nothing is simulated.
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabase, useCloud } from "./supabase";
import { useSocial } from "./socialStore";
import { isFeedKind, isReaction, normUsername, USERNAME_RE, type FeedKind, type FeedMeta, type Reaction, type ReactionState } from "./feed";
import type { AvatarConfig } from "../components/Avatar";

export type SocialProblem = "nocloud" | "signedout" | "notready" | "offline" | "error";
export type SocialResult<T> = { status: "ok"; data: T } | { status: SocialProblem };

export interface FeedPost extends ReactionState {
  id: string; user_id: string; kind: FeedKind; value: number; meta: FeedMeta; created_at: string;
  name: string; username: string | null; avatar: AvatarConfig | null; level: number; me: boolean;
}
export interface Learner {
  id: string; name: string; username: string | null; avatar: AvatarConfig | null; level: number; totalXp: number; streak: number;
  iFollow: boolean; followsMe: boolean; reason?: string; me: boolean;
}
export interface LearnerProfile extends Learner { followers: number; following: number; league: string | null }
export interface Reactor { user_id: string; emoji: Reaction; name: string; avatar: AvatarConfig | null; level: number; me: boolean }

type Err = { code?: string; message?: string } | null;
const missing = (e: Err) => !!e && (e.code === "42P01" || e.code === "42883" || e.code === "PGRST202" || e.code === "PGRST205" || /does not exist|schema cache|could not find the function/i.test(e.message ?? ""));
const online = () => typeof navigator === "undefined" || navigator.onLine !== false;
class Fail extends Error { constructor(readonly problem: SocialProblem) { super(problem); } }
/** Throw the right problem for a Supabase error (caught by `run`). */
function check(e: Err) { if (e) throw new Fail(missing(e) ? "notready" : online() ? "error" : "offline"); }

async function run<T>(fn: (sb: SupabaseClient, me: string) => Promise<T>): Promise<SocialResult<T>> {
  const sb = await getSupabase();
  if (!sb) return { status: "nocloud" };
  const me = useCloud.getState().user?.id;
  if (!me) return { status: "signedout" };
  if (!online()) return { status: "offline" };
  try { return { status: "ok", data: await fn(sb, me) }; }
  catch (e) { return { status: e instanceof Fail ? e.problem : online() ? "error" : "offline" }; }
}

// ---------- rows → app shapes ----------
interface PostRow {
  id: string; user_id: string; kind: string; value: number; meta: FeedMeta | null; created_at: string;
  display_name: string; username: string | null; avatar: AvatarConfig | null; level: number;
  reactions: number; reaction_counts: Record<string, number> | null; my_reaction: string | null;
}
function toPost(r: PostRow, me: string): FeedPost | null {
  if (!isFeedKind(r.kind)) return null; // a kind added later by a newer app version
  const counts: FeedPost["counts"] = {};
  for (const [k, v] of Object.entries(r.reaction_counts ?? {})) if (isReaction(k) && v > 0) counts[k] = Number(v);
  return {
    id: r.id, user_id: r.user_id, kind: r.kind, value: Number(r.value) || 0, meta: r.meta ?? {}, created_at: r.created_at,
    name: r.display_name || "—", username: r.username, avatar: r.avatar, level: r.level ?? 1, me: r.user_id === me,
    total: Number(r.reactions) || 0, counts, mine: isReaction(r.my_reaction) ? r.my_reaction : null,
  };
}
const posts = (rows: PostRow[] | null, me: string) => (rows ?? []).map((r) => toPost(r, me)).filter((p): p is FeedPost => !!p);

interface LearnerRow { id: string; display_name: string; username: string | null; avatar: AvatarConfig | null; level: number; total_xp: number; streak: number | null; i_follow?: boolean; follows_me?: boolean; reason?: string }
const toLearner = (r: LearnerRow, me: string): Learner => ({
  id: r.id, name: r.display_name || "—", username: r.username, avatar: r.avatar, level: r.level ?? 1, totalXp: r.total_xp ?? 0,
  streak: r.streak ?? 0, iFollow: !!r.i_follow, followsMe: !!r.follows_me, reason: r.reason, me: r.id === me,
});

// ---------- posting ----------
let flushing: Promise<unknown> | null = null;
/** Send the posts waiting on this device. A post already on the server (same key) is skipped by the database. */
export function flushFeed(): Promise<unknown> {
  flushing ??= run(async (sb, me) => {
    const { outbox } = useSocial.getState();
    if (!outbox.length) return;
    const rows = outbox.map((d) => ({ user_id: me, kind: d.kind, dedupe_key: d.key, value: Math.max(0, Math.floor(d.value)), meta: d.meta, created_at: new Date(d.at).toISOString() }));
    const { error } = await sb.from("feed_events").upsert(rows, { onConflict: "user_id,dedupe_key", ignoreDuplicates: true });
    check(error);
    useSocial.getState().markPosted(outbox.map((d) => d.key));
  }).finally(() => { flushing = null; });
  return flushing;
}

// ---------- reading the feed ----------
export const loadFollowingFeed = (before?: string) => run(async (sb, me) => {
  await flushFeed();
  const { data, error } = await sb.rpc("feed_following", { p_limit: 30, p_before: before ?? null });
  check(error);
  return posts(data as PostRow[], me);
});

export const loadHighlights = () => run(async (sb, me) => {
  await flushFeed();
  const { data, error } = await sb.rpc("feed_highlights", { p_limit: 60, p_days: 7 });
  check(error);
  return posts(data as PostRow[], me);
});

/** Posts by one learner, newest first. */
export const loadPostsOf = (userId: string) => run(async (sb, me) => {
  const { data, error } = await sb.from("feed_events_public").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(20);
  check(error);
  return posts(data as PostRow[], me);
});

/** Congratulate a post with `emoji`, or take the congratulation back (null). */
export const react = (eventId: string, emoji: Reaction | null) => run(async (sb, me) => {
  const { error } = emoji
    ? await sb.rpc("feed_react", { p_event: eventId, p_emoji: emoji })
    : await sb.from("feed_reactions").delete().eq("event_id", eventId).eq("user_id", me);
  check(error);
});

export const loadReactors = (eventId: string) => run(async (sb, me) => {
  const { data, error } = await sb.rpc("feed_reactors", { p_event: eventId });
  check(error);
  return ((data ?? []) as { user_id: string; emoji: string; display_name: string; avatar: AvatarConfig | null; level: number }[])
    .filter((r) => isReaction(r.emoji))
    .map((r): Reactor => ({ user_id: r.user_id, emoji: r.emoji as Reaction, name: r.display_name || "—", avatar: r.avatar, level: r.level ?? 1, me: r.user_id === me }));
});

/** New congratulations since the feed was last opened (the badge on the feed tab). */
export async function refreshUnseen(): Promise<void> {
  const { seenAt } = useSocial.getState();
  const r = await run(async (sb) => {
    const { data, error } = await sb.rpc("feed_unseen_congrats", { p_since: seenAt || null });
    check(error);
    return Number(data) || 0;
  });
  if (r.status === "ok") useSocial.getState().setUnseen(r.data);
}

// ---------- following ----------
export const follow = (userId: string) => run(async (sb, me) => {
  const { error } = await sb.from("follows").upsert({ follower_id: me, followee_id: userId }, { onConflict: "follower_id,followee_id", ignoreDuplicates: true });
  check(error);
});
export const unfollow = (userId: string) => run(async (sb, me) => {
  const { error } = await sb.from("follows").delete().eq("follower_id", me).eq("followee_id", userId);
  check(error);
});

export const loadProfile = (userId: string) => run(async (sb, me): Promise<LearnerProfile | null> => {
  const { data, error } = await sb.rpc("social_profile", { p_user: userId });
  check(error);
  const r = (data as (LearnerRow & { followers: number; following: number; league: string | null })[] | null)?.[0];
  return r ? { ...toLearner(r, me), followers: r.followers ?? 0, following: r.following ?? 0, league: r.league } : null;
});

export const loadFollowList = (userId: string, which: "followers" | "following") => run(async (sb, me) => {
  const { data, error } = await sb.rpc("follow_list", { p_user: userId, p_which: which, p_limit: 200 });
  check(error);
  return ((data ?? []) as LearnerRow[]).map((r) => toLearner(r, me));
});

export const searchLearners = (query: string) => run(async (sb, me) => {
  const { data, error } = await sb.rpc("search_profiles", { p_query: query.trim().slice(0, 40), p_limit: 20 });
  check(error);
  return ((data ?? []) as LearnerRow[]).map((r) => toLearner(r, me));
});

export const loadSuggestions = () => run(async (sb, me) => {
  const { data, error } = await sb.rpc("follow_suggestions", { p_limit: 12 });
  check(error);
  return ((data ?? []) as LearnerRow[]).map((r) => toLearner(r, me));
});

/** The learner's own username (null when none is set yet). */
export const loadMyUsername = () => run(async (sb, me) => {
  const { data, error } = await sb.from("profiles").select("username").eq("id", me).maybeSingle();
  check(error);
  return (data?.username as string | null | undefined) ?? null;
});

export type UsernameResult = "ok" | "invalid" | "taken" | "noprofile" | SocialProblem;
/** Set the learner's username (shown as @name and used by search). */
export async function saveUsername(value: string, retry = true): Promise<UsernameResult> {
  const name = normUsername(value);
  if (!USERNAME_RE.test(name)) return "invalid";
  const out: { problem: UsernameResult } = { problem: "ok" };
  const r = await run(async (sb, me) => {
    const { data, error } = await sb.from("profiles").update({ username: name }).eq("id", me).select("id");
    if (error?.code === "23505") { out.problem = "taken"; return; }
    if (error?.code === "23514") { out.problem = "invalid"; return; }
    check(error);
    if (!data?.length) out.problem = "noprofile";
  });
  // No public profile yet (it is written with the first cloud save): write it now and try once more.
  if (r.status === "ok" && out.problem === "noprofile" && retry) {
    const pushed = await (await import("./leaderboard")).pushGameData().catch(() => ({ ok: false }));
    if (pushed.ok) return saveUsername(value, false);
  }
  return r.status === "ok" ? out.problem : r.status;
}
