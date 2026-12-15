// Daily streak reminder with the Notifications API. Barfi has no push server, so the reminder can only be
// shown while the app is open, in a background tab or installed and running: honest about that in the UI.
import { useStore, xpToday, streakNow } from "../store";
import { UI } from "../i18n/ui";
import { today } from "./text";

const SENT = "barfi-reminder-sent";
const HOUR = 18;
let timer: ReturnType<typeof setInterval> | undefined;

export const notificationsSupported = () => typeof window !== "undefined" && "Notification" in window;

/** Ask for permission; resolves to whether reminders can be shown. */
export async function enableReminders(): Promise<"granted" | "denied" | "unsupported"> {
  if (!notificationsSupported()) return "unsupported";
  const p = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
  return p === "granted" ? "granted" : "denied";
}

async function check() {
  const s = useStore.getState();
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
  if (timer || typeof window === "undefined") return;
  void check();
  timer = setInterval(() => void check(), 10 * 60 * 1000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") void check(); });
}
