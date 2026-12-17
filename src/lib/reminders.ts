// Daily streak reminder. On the website: the Notifications API, which Barfi (with no push server) can only use while
// the site is open, in a background tab or installed and running: honest about that in the UI.
// In the Android app: real local notifications that fire while Barfi is closed (lib/localReminders.ts).
import { useStore, xpToday, streakNow } from "../store";
import { UI } from "../i18n/ui";
import { today } from "./text";
import { isNative } from "./platform";

const SENT = "barfi-reminder-sent";
const HOUR = 18;
let timer: ReturnType<typeof setInterval> | undefined;

export const notificationsSupported = () => isNative() || (typeof window !== "undefined" && "Notification" in window);

/** Ask for permission; resolves to whether reminders can be shown. */
export async function enableReminders(): Promise<"granted" | "denied" | "unsupported"> {
  if (isNative()) return (await import("./localReminders")).askNotificationPermission();
  if (!notificationsSupported()) return "unsupported";
  const p = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
  return p === "granted" ? "granted" : "denied";
}

async function check() {
  const s = useStore.getState();
  if (isNative()) return;
  if (!s.reminders || !notificationsSupported() || Notification.permission !== "granted") return;
  if (new Date().getHours() < HOUR || xpToday(s) > 0) return;
  const d = today();
  if (localStorage.getItem(SENT) === d) return;
  localStorage.setItem(SENT, d);
  const t = UI[s.language ?? "fa"];
  const body = streakNow(s) > 0 ? `${t.reminderBody} (${t.streakDays(String(streakNow(s)))})` : t.reminderBody;
  const opts = { body, icon: `${import.meta.env.BASE_URL}img/icon-192.png`, tag: "barfi-streak", lang: s.language ?? "fa", dir: "rtl" as const };
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) await reg.showNotification(t.reminderTitle, opts); else new Notification(t.reminderTitle, opts);
  } catch { /* the browser refused: nothing else to do */ }
}

/** Check now and every 10 minutes while Barfi is running. */
export function startReminders() {
  if (isNative()) { void import("./localReminders").then((m) => m.syncLocalReminders()); return; }
  if (timer || typeof window === "undefined") return;
  void check();
  timer = setInterval(() => void check(), 10 * 60 * 1000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") void check(); });
}
