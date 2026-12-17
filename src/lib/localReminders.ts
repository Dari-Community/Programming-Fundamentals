// Streak reminders in the Android app, as local notifications (@capacitor/local-notifications): they fire even
// when Barfi is closed. What to schedule is decided by lib/streakReminders.ts; this file only talks to the plugin.
// Loaded only inside the app.
import { LocalNotifications } from "@capacitor/local-notifications";
import { useStore } from "../store";
import { extraFor } from "../i18n/extra";
import { fd } from "./text";
import { useFriendStreaks } from "./friendStreaks";
import { REMINDER_IDS, dayOf, fillMessage, pickVariant, planReminders } from "./streakReminders";

const CHANNEL = "barfi-streak";
const ALL_IDS = Object.values(REMINDER_IDS).map((id) => ({ id }));
let channelReady = false;

export type PermissionAnswer = "granted" | "denied";

export async function notificationPermission(): Promise<PermissionAnswer | "prompt"> {
  try {
    const p = await LocalNotifications.checkPermissions();
    return p.display === "granted" ? "granted" : p.display === "denied" ? "denied" : "prompt";
  } catch { return "denied"; }
}

/** Ask Android for permission to show notifications (Android 13+ shows the system dialog once). */
export async function askNotificationPermission(): Promise<PermissionAnswer> {
  try {
    const p = await LocalNotifications.requestPermissions();
    return p.display === "granted" ? "granted" : "denied";
  } catch { return "denied"; }
}

async function ensureChannel(name: string) {
  if (channelReady) return;
  try {
    await LocalNotifications.createChannel({ id: CHANNEL, name, importance: 4, visibility: 1, vibration: true, lights: true, lightColor: "#3B78C2" });
    channelReady = true;
  } catch { /* older Android: no channels */ }
}

async function cancelAll() {
  try { await LocalNotifications.cancel({ notifications: ALL_IDS }); } catch { /* nothing pending */ }
}

let running: Promise<void> | null = null;
let again = false;
/** Replace the waiting streak reminders with a fresh plan (or remove them when reminders are off). */
export function syncLocalReminders(): Promise<void> {
  if (running) { again = true; return running; }
  running = (async () => {
    do {
      again = false;
      await syncOnce();
    } while (again);
  })().finally(() => { running = null; });
  return running;
}

async function syncOnce() {
  const s = useStore.getState();
  await cancelAll();
  if (!s.reminders || (await notificationPermission()) !== "granted") return;
  const x = extraFor(s.language);
  await ensureChannel(x.remindersTitle);
  const now = new Date();
  const plan = planReminders({ streak: s.streak, freezes: s.freezes ?? 0 }, now, useFriendStreaks.getState().list);
  if (!plan.length) return;
  const digits = s.language === "fa" || s.language === "ps" ? (v: number) => fd(v) : (v: number) => String(v);
  try {
    await LocalNotifications.schedule({
      notifications: plan.map((r) => {
        const [title, body] = pickVariant(r.kind === "friend" ? x.friends.notif : x.notif[r.kind], dayOf(r.at));
        const friend = r.friend || x.friends.you;
        return {
          id: r.id, title: fillMessage(title, r.n, digits, friend), body: fillMessage(body, r.n, digits, friend),
          channelId: CHANNEL, smallIcon: "ic_stat_barfi", iconColor: "#3B78C2",
          // Inexact on purpose: a reminder a few minutes late is fine, and it never asks for the alarms permission.
          isExactNotification: false,
          schedule: { at: r.at, allowWhileIdle: true },
          extra: { kind: r.kind },
        };
      }),
    });
  } catch { /* the system refused (permission revoked meanwhile): try again on the next change */ }
}
