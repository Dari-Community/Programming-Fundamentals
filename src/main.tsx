import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
// One variable font file per script (woff2 only) covers every weight from 100 to 900.
import "@fontsource-variable/vazirmatn/wght.css";
import "./styles.css";
import "./interactive.css";
import "./game.css";
import App from "./App";
import { Toasts } from "./components/Celebrate";
import { useT } from "./components/ui";
import { cloudEnabled } from "./lib/supabase";

// Cache the app for offline use; new versions install themselves on the next visit.
let notifyOffline: (() => void) | null = null;
registerSW({ immediate: true, onOfflineReady: () => notifyOffline?.() });

// Optional cloud save: loads Supabase in the background only when it is configured; learning never waits for it.
if (cloudEnabled) void import("./lib/sync").then((m) => m.startSync()).catch(() => { /* offline or blocked: stay local */ });

function OfflineToast() {
  const t = useT();
  const [show, setShow] = useState(false);
  useEffect(() => { notifyOffline = () => { setShow(true); setTimeout(() => setShow(false), 4000); }; }, []);
  return show ? <div className="toast" role="status">📶 {t.offlineReady}</div> : null;
}

createRoot(document.getElementById("app")!).render(
  <StrictMode>
    <App />
    <OfflineToast />
    <Toasts />
  </StrictMode>,
);
