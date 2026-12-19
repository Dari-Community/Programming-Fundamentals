// Study buddies on Supabase (supabase/migrations/0008_study_buddies.sql): the learner's invite code, accepting an
// invite, the buddy list with nudges, nudges received, and the referral prize. Every call answers with a result
// instead of throwing. Until the backend exists (functions missing) `ready` stays false and the screens hide it all.
import { create } from "zustand";
import { getSupabase, useCloud } from "./supabase";
import { today } from "./text";
import { clearPendingInvite, deviceId } from "./invite";

export interface Buddy { id: string; name: string; username: string | null; avatar: unknown; level: number; streak: number; practicedToday: boolean; nudgedToday: boolean }
export interface Inviter { id: string; name: string; username: string | null; avatar: unknown; level: number; isMe: boolean; alreadyFriends: boolean }
export interface NudgeIn { id: number; fromId: string; name: string; avatar: unknown; at: string }

/** "unknown" until first asked; "ready" when the backend answered; "missing" when it is not set up. */
export type BuddyBackend = "unknown" | "ready" | "missing";
interface BuddyState { backend: BuddyBackend; code: string | null; userId: string | null; list: Buddy[]; loaded: boolean; inbox: NudgeIn[] }
export const useBuddies = create<BuddyState>(() => ({ backend: "unknown", code: null, userId: null, list: [], loaded: false, inbox: [] }));

type Err = { code?: string; message?: string; hint?: string } | null;
export const isMissing = (e: Err) => !!e && (e.code === "42P01" || e.code === "42883" || e.code === "PGRST202" || e.code === "PGRST205" || /does not exist|schema cache|could not find the function/i.test(e.message ?? ""));

async function client() {
  const sb = await getSupabase();
  const user = useCloud.getState().user;
  return sb && user ? { sb, user } : null;
}

/** The learner's invite code (created by the server on first ask). Also tells whether the backend exists. */
export async function loadMyCode(): Promise<string | null> {
  try {
    const c = await client();
    if (!c) return null;
    const s = useBuddies.getState();
    if (s.userId === c.user.id && s.code) return s.code;
    const { data, error } = await c.sb.rpc("buddy_my_code", { p_device: deviceId() });
    if (error) { if (isMissing(error)) useBuddies.setState({ backend: "missing" }); return null; }
    const code = typeof data === "string" ? data : null;
    useBuddies.setState({ backend: "ready", code, userId: c.user.id });
    return code;
  } catch { return null; }
}

export async function previewInvite(code: string): Promise<Inviter | "invalid" | "error"> {
  try {
    const c = await client();
    if (!c) return "error";
    const { data, error } = await c.sb.rpc("buddy_preview", { p_code: code });
    if (error) { if (isMissing(error)) useBuddies.setState({ backend: "missing" }); return "error"; }
    const r = (data as { id: string; display_name: string; username: string | null; avatar: unknown; level: number; is_me: boolean; already_friends: boolean }[] | null)?.[0];
    if (!r) return "invalid";
    useBuddies.setState({ backend: "ready" });
    return { id: r.id, name: r.display_name || "—", username: r.username, avatar: r.avatar, level: r.level ?? 1, isMe: !!r.is_me, alreadyFriends: !!r.already_friends };
  } catch { return "error"; }
}

export type AcceptError = "invalid" | "self" | "error";
export async function acceptInvite(code: string): Promise<AcceptError | null> {
  try {
    const c = await client();
    if (!c) return "error";
    const { error } = await c.sb.rpc("buddy_accept", { p_code: code, p_device: deviceId() });
    if (error) return error.hint === "invalid" || error.hint === "self" ? error.hint : "error";
    clearPendingInvite();
    try { localStorage.removeItem(CLAIMED); } catch { /* ignore */ }
    void loadBuddies();
    void claimReferral();
    return null;
  } catch { return "error"; }
}

type Row = { id: string; display_name: string | null; username: string | null; avatar: unknown; level: number | null; streak: number | null; practiced_today: boolean; nudged_today: boolean };
export async function loadBuddies(): Promise<Buddy[] | null> {
  try {
    const c = await client();
    if (!c) return null;
    const { data, error } = await c.sb.rpc("buddy_list", { p_today: today() });
    if (error) { if (isMissing(error)) useBuddies.setState({ backend: "missing" }); return null; }
    const list = ((data ?? []) as Row[]).map((r): Buddy => ({
      id: r.id, name: r.display_name ?? "", username: r.username, avatar: r.avatar, level: r.level ?? 1, streak: r.streak ?? 0,
      practicedToday: !!r.practiced_today, nudgedToday: !!r.nudged_today,
    }));
    useBuddies.setState({ backend: "ready", list, loaded: true });
    return list;
  } catch { return null; }
}

export type NudgeError = "already" | "limit" | "not_buddy" | "error";
export async function nudgeBuddy(id: string): Promise<NudgeError | null> {
  try {
    const c = await client();
    if (!c) return "error";
    const { error } = await c.sb.rpc("buddy_nudge", { p_to: id });
    if (error) return error.hint === "already" || error.hint === "limit" || error.hint === "not_buddy" ? error.hint : "error";
    useBuddies.setState((s) => ({ list: s.list.map((b) => (b.id === id ? { ...b, nudgedToday: true } : b)) }));
    return null;
  } catch { return "error"; }
}

/** Nudges received and not seen yet (shown in the app on open). */
export async function loadInbox(): Promise<void> {
  try {
    const c = await client();
    if (!c) return;
    const { data, error } = await c.sb.rpc("buddy_inbox");
    if (error) return;
    const inbox = ((data ?? []) as { id: number; from_id: string; display_name: string; avatar: unknown; created_at: string }[])
      .map((r): NudgeIn => ({ id: Number(r.id), fromId: r.from_id, name: r.display_name || "—", avatar: r.avatar, at: r.created_at }));
    useBuddies.setState({ inbox });
  } catch { /* offline */ }
}

export async function markInboxSeen(): Promise<void> {
  const ids = useBuddies.getState().inbox.map((n) => n.id);
  useBuddies.setState({ inbox: [] });
  if (!ids.length) return;
  try { const c = await client(); if (c) await c.sb.rpc("buddy_inbox_seen", { p_ids: ids }); } catch { /* shown again next time */ }
}

const CLAIMED = "barfi-referral-done";
/** Ask the server for the referral prize (it checks everything; a no-op for learners who were not invited). */
export async function claimReferral(): Promise<string | null> {
  try {
    const c = await client();
    if (!c) return null;
    if (localStorage.getItem(CLAIMED) === c.user.id) return "done";
    const { data, error } = await c.sb.rpc("referral_claim", { p_device: deviceId() });
    if (error) return null;
    const r = typeof data === "string" ? data : null;
    if (r === "rewarded" || r === "done" || r === "none" || r === "blocked") localStorage.setItem(CLAIMED, c.user.id);
    if (r === "rewarded") { void import("./pay").then((m) => m.refreshEntitlements()); void prizeToast(null); }
    return r;
  } catch { return null; }
}

/** The small "+200 gems" toast: for the invited friend (`name` null) or for the inviter (the friend's name). */
async function prizeToast(name: string | null) {
  try {
    const [{ useToasts }, { buddyTextFor }, { useStore }] = await Promise.all([import("../components/Celebrate"), import("../i18n/buddies"), import("../store")]);
    const b = buddyTextFor(useStore.getState().language);
    useToasts.getState().push({ kind: "text", icon: "gem", text: name === null ? b.prizeToastMe : b.prizeToastFriend(name || b.yourFriend) });
  } catch { /* no toast */ }
}

/**
 * The inviter's side: referral prizes that landed since last asked (a friend finished their first lesson), each told
 * once with a toast. A no-op until the backend has 0011_referral_links.sql.
 */
export async function takeReferralRewards(): Promise<number> {
  try {
    const c = await client();
    if (!c) return 0;
    const { data, error } = await c.sb.rpc("referral_rewards_take");
    if (error || !Array.isArray(data) || !data.length) return 0;
    void import("./pay").then((m) => m.refreshEntitlements());
    for (const r of (data as { display_name: string | null }[]).slice(0, 3)) void prizeToast(r.display_name ?? "");
    return data.length;
  } catch { return 0; }
}
