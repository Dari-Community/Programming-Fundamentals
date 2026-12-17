// Friend streak rules on the app side (pure). The server keeps the real count (supabase/migrations/
// 0006_friend_streaks.sql); these mirror it for tests, the reminders and what the screens show.
import { addDays } from "./text";

/** At most this many friend streaks (active or waiting for an answer) per learner; the server enforces it too. */
export const MAX_FRIEND_STREAKS = 5;

export interface FriendStreak {
  id: string; status: "pending" | "active"; friendId: string; name: string; username: string | null;
  avatar: unknown; level: number; count: number; best: number; lastDay: string | null;
  meDone: boolean; friendDone: boolean; invitedByMe: boolean;
}

/** The shared streak after both friends finished a lesson on `day` (same rule as friend_streak_checkin). */
export function nextFriendStreak(s: { count: number; lastDay: string | null }, day: string): { count: number; lastDay: string } {
  if (s.lastDay && s.lastDay >= day) return { count: s.count, lastDay: s.lastDay };
  return { count: s.lastDay === addDays(day, -1) ? s.count + 1 : 1, lastDay: day };
}

/** The shared streak as shown on `today`: 0 once a day passed without both friends (same rule as friend_streak_list). */
export const friendStreakOn = (s: { count: number; lastDay: string | null }, today: string) =>
  s.lastDay && s.lastDay >= addDays(today, -1) ? s.count : 0;

/** The friend streak to mention in tonight's reminder: the longest active one still alive on `riskDay`. */
export function friendAtRisk(list: readonly FriendStreak[], riskDay: string): { name: string; count: number } | null {
  let best: { name: string; count: number } | null = null;
  for (const f of list) {
    if (f.status !== "active" || !f.lastDay) continue;
    const n = friendStreakOn(f, riskDay);
    if (n > 0 && (!best || n > best.count)) best = { name: f.name || "", count: n };
  }
  return best;
}

/** Days worth reporting to the server: the solo streak's last day when it is today or yesterday. */
export const checkinDay = (streakLast: string, today: string): string | null =>
  streakLast && (streakLast === today || streakLast === addDays(today, -1)) ? streakLast : null;

export const canStartMore = (list: readonly FriendStreak[]) => list.length < MAX_FRIEND_STREAKS;
