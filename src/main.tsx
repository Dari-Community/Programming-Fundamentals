import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import "@fontsource/vazirmatn/400.css";
import "@fontsource/vazirmatn/600.css";
import "@fontsource/vazirmatn/700.css";
import "@fontsource/vazirmatn/800.css";
import "@fontsource/vazirmatn/900.css";
import "./styles.css";
import "./interactive.css";
import App from "./App";
import { useT } from "./components/ui";

// Cache the app for offline use; new versions install themselves on the next visit.
let notifyOffline: (() => void) | null = null;
registerSW({ immediate: true, onOfflineReady: () => notifyOffline?.() });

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
  </StrictMode>,
);
