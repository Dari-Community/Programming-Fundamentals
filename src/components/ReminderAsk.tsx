// Asks once, after the first finished lesson, whether Barfi may send streak reminders (Android app only). On Android
// 13+ a "yes" here opens the system's notification permission dialog. Can be changed later in Profile → Settings.
import { useState } from "react";
import { useStore } from "../store";
import { useX } from "../i18n/extra";
import { mascotImg } from "./ui";
import { isNative } from "../lib/platform";

const ASKED = "barfi-reminders-asked";

export function ReminderAsk() {
  const x = useX();
  const done = useStore((s) => (s.completed?.length ?? 0) > 0 && !!s.streak?.last);
  const on = useStore((s) => s.reminders);
  const [asked, setAsked] = useState(() => { try { return localStorage.getItem(ASKED) === "1"; } catch { return true; } });
  if (!isNative() || asked || on || !done) return null;
  const close = () => { try { localStorage.setItem(ASKED, "1"); } catch { /* private mode */ } setAsked(true); };
  const yes = async () => {
    close();
    const { askNotificationPermission, syncLocalReminders } = await import("../lib/localReminders");
    if ((await askNotificationPermission()) === "granted") { useStore.getState().setReminders(true); void syncLocalReminders(); }
  };
  return (
    <div className="reminder-ask" role="dialog" aria-modal="true" aria-labelledby="reminder-ask-title">
      <div className="card reminder-ask-card">
        <img src={mascotImg("wave")} alt="" />
        <h2 id="reminder-ask-title">{x.remindersAskTitle}</h2>
        <p>{x.remindersAskBody}</p>
        <button className="btn primary wide" onClick={() => void yes()}>{x.remindersAskYes}</button>
        <button className="btn ghost wide" onClick={close}>{x.remindersAskNo}</button>
      </div>
    </div>
  );
}
