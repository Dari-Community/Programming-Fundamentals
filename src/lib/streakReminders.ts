// Streak reminders: which local notifications to have waiting on the phone. Pure rules (no Capacitor, no store), so
// they can be tested; lib/localReminders.ts hands the plan to the Android notification system.
//
// - Streak at risk: when the streak is alive and no lesson is done on the day, a reminder at 19:00 and a last call
//   at 21:30 local time. Once today's lesson is done, the reminders move to tomorrow evening (the app may not be
//   opened again before then).
// - Comeback: a gentle hello 1 day and 3 days after a missed day (18:30 on the 2nd and 4th day after the last lesson).
// - Friend streak: when a friend streak is alive on that day too, "<friend> is waiting for you" at 20:15.
// - Every plan replaces the one before it (fixed ids), so finishing a lesson cancels tonight's reminders.
import { addDays } from "./text";
import { streakOn, type Streak } from "./streak";
import { friendAtRisk, type FriendStreak } from "./friendStreakRules";

export type ReminderKind = "evening" | "lastCall" | "comeback1" | "comeback3" | "friend";
export interface PlannedReminder { id: number; kind: ReminderKind; at: Date; /** streak days at risk */ n: number; /** the friend, for "friend" */ friend?: string }

/** Notification ids owned by the streak reminders (cancelled and replaced on every plan). */
export const REMINDER_IDS: Record<ReminderKind, number> = { evening: 7101, lastCall: 7102, comeback1: 7103, comeback3: 7104, friend: 7105 };
/** Local times (hour, minute). */
export const REMINDER_TIMES: Record<ReminderKind, [number, number]> = { evening: [19, 0], lastCall: [21, 30], comeback1: [18, 30], comeback3: [18, 30], friend: [20, 15] };

/** YYYY-MM-DD of a moment in the phone's local calendar. */
export const dayOf = (d: Date) => d.toLocaleDateString("en-CA");
/** A local moment on `day` at hh:mm. */
export function atLocal(day: string, [h, m]: [number, number]): Date {
  const [y, mo, d] = day.split("-").map(Number);
  return new Date(y, mo - 1, d, h, m, 0, 0);
}

export function planReminders(s: { streak: Streak; freezes: number }, now: Date, friends: readonly FriendStreak[] = []): PlannedReminder[] {
  const last = s.streak?.last ?? "";
  if (!last) return []; // never finished a lesson: nothing to protect or come back to
  const today = dayOf(now);
  const out: PlannedReminder[] = [];
  const add = (kind: ReminderKind, day: string, n: number, friend?: string) => {
    const at = atLocal(day, REMINDER_TIMES[kind]);
    if (at.getTime() > now.getTime() + 60_000) out.push({ id: REMINDER_IDS[kind], kind, at, n, ...(friend !== undefined ? { friend } : {}) });
  };
  // The day whose evening is at risk: today, or tomorrow once today's lesson is done.
  const riskDay = last === today ? addDays(today, 1) : today;
  const n = streakOn(s.streak, s.freezes ?? 0, riskDay);
  if (n > 0) { add("evening", riskDay, n); add("lastCall", riskDay, n); }
  const f = friendAtRisk(friends, riskDay);
  if (f) add("friend", riskDay, f.count, f.name);
  add("comeback1", addDays(last, 2), 0);
  add("comeback3", addDays(last, 4), 0);
  return out;
}

/** A message variant that changes from day to day but stays the same for one day. */
export function pickVariant<T>(list: readonly T[], day: string): T {
  let h = 0;
  for (const c of day) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return list[h % list.length];
}

/** Fill {n} and {m} (n + 1) in a message, with the digits the language uses. */
export function fillMessage(text: string, n: number, digits: (v: number) => string, friend = ""): string {
  return text.replace(/\{n\}/g, digits(n)).replace(/\{m\}/g, digits(n + 1)).replace(/\{friend\}/g, friend);
}
