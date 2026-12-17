// Friend streaks on Supabase (supabase/migrations/0006_friend_streaks.sql). Every call answers with a result
// instead of throwing, so a missing table, no connection or being signed out never breaks the app.
import { create } from "zustand";
import { getSupabase, useCloud } from "./supabase";
import { today } from "./text";
import { checkinDay, type FriendStreak } from "./friendStreakRules";

export type FriendStreakError = "follow" | "exists" | "limit" | "friend_limit" | "error";
type Row = { id: string; status: string; friend_id: string; display_name: string | null; username: string | null; avatar: unknown; level: number | null;
  count: number; best: number; last_day: string | null; me_done: boolean; friend_done: boolean; invited_by_me: boolean };

export const useFriendStreaks = create<{ list: FriendStreak[]; loaded: boolean; userId: string | null }>(() => ({ list: [], loaded: false, userId: null }));

const toStreak = (r: Row): FriendStreak => ({
  id: r.id, status: r.status === "active" ? "active" : "pending", friendId: r.friend_id, name: r.display_name ?? "", username: r.username,
  avatar: r.avatar, level: r.level ?? 1, count: r.count ?? 0, best: r.best ?? 0, lastDay: r.last_day, meDone: !!r.me_done, friendDone: !!r.friend_done,
  invitedByMe: !!r.invited_by_me,
});

async function client() {
  const sb = await getSupabase();
  const user = useCloud.getState().user;
  return sb && user ? { sb, user } : null;
}

/** Load the learner's friend streaks into the store (keeps the old list on failure). */
export async function loadFriendStreaks(): Promise<FriendStreak[] | null> {
  try {
    const c = await client();
    if (!c) { useFriendStreaks.setState({ list: [], loaded: false, userId: null }); return null; }
    const { data, error } = await c.sb.rpc("friend_streak_list", { p_today: today() });
    if (error) return null;
    const list = ((data ?? []) as Row[]).map(toStreak);
    useFriendStreaks.setState({ list, loaded: true, userId: c.user.id });
    return list;
  } catch { return null; }
}

const problem = (e: { message?: string; hint?: string }): FriendStreakError => {
  const h = e.hint ?? "";
  return h === "follow" || h === "exists" || h === "limit" || h === "friend_limit" ? h : "error";
};

async function act(fn: string, args: Record<string, unknown>): Promise<FriendStreakError | null> {
  try {
    const c = await client();
    if (!c) return "error";
    const { error } = await c.sb.rpc(fn, args);
    if (error) return problem(error);
    void loadFriendStreaks();
    return null;
  } catch { return "error"; }
}

export const inviteFriendStreak = (friendId: string) => act("friend_streak_invite", { p_friend: friendId });
export const respondFriendStreak = (id: string, accept: boolean) => act("friend_streak_respond", { p_id: id, p_accept: accept });
export const endFriendStreak = (id: string) => act("friend_streak_end", { p_id: id });

const SENT = "barfi-friend-checkin";
/** Report the solo streak's last day (today or yesterday) so friend streaks can grow; once per day and account. */
export async function checkinFriendStreaks(streakLast: string): Promise<void> {
  try {
    const day = checkinDay(streakLast, today());
    const c = await client();
    if (!day || !c) return;
    const mark = `${c.user.id}:${day}`;
    if (localStorage.getItem(SENT) === mark) return;
    const { error } = await c.sb.rpc("friend_streak_checkin", { p_day: day });
    if (!error) localStorage.setItem(SENT, mark);
  } catch { /* offline: tried again on the next change or resume */ }
}
