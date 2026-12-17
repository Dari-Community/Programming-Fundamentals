import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
// One variable font file per script (woff2 only) covers every weight from 100 to 900.
import "@fontsource-variable/vazirmatn/wght.css";
import "./styles.css";
import "./interactive.css";
import "./game.css";
import "./energy.css";
import "./social.css";
import "./art.css";
import "./polish.css";
import App from "./App";
import { Toasts } from "./components/Celebrate";
import { UpdatePrompt } from "./components/UpdatePrompt";
import { useT, Art } from "./components/ui";
import { checkAuthWithin, cloudEnabled, useCloud } from "./lib/supabase";
import { isNative } from "./lib/platform";

// Cache the app for offline use; new versions install themselves on the next visit.
// The Android app ships every file inside the APK, so it needs no service worker.
let notifyOffline: (() => void) | null = null;
if (!isNative()) registerSW({ immediate: true, onOfflineReady: () => notifyOffline?.() });
else void import("./lib/native").then((m) => m.startNative());

/** The launch screen in index.html stays a moment (at least SPLASH_MS from page start), then fades out. */
const SPLASH_MS = 700;
function hideSplash() {
  const el = document.getElementById("splash");
  const wait = Math.max(0, SPLASH_MS - performance.now());
  setTimeout(() => {
    if (isNative()) void import("./lib/native").then((m) => m.hideSplash());
    if (!el) return;
    el.classList.add("sp-hide");
    setTimeout(() => el.remove(), 320);
  }, wait);
}

// Accounts: when Supabase is configured, learners sign in before using the app (see SignInGate in App.tsx).
// Never wait forever for the saved session: the app opens after AUTH_CHECK_WAIT whatever happens.
if (cloudEnabled) {
  checkAuthWithin();
  void import("./lib/sync").then((m) => m.startSync()).catch(() => useCloud.setState({ checked: true }));
}

function OfflineToast() {
  const t = useT();
  const [show, setShow] = useState(false);
  useEffect(() => { notifyOffline = () => { setShow(true); setTimeout(() => setShow(false), 4000); }; }, []);
  return show ? <div className="toast" role="status"><Art name="wifi" className="art-lead" />{t.offlineReady}</div> : null;
}

createRoot(document.getElementById("app")!).render(
  <StrictMode>
    <App />
    <OfflineToast />
    <Toasts />
    <UpdatePrompt />
  </StrictMode>,
);
requestAnimationFrame(() => requestAnimationFrame(hideSplash));
