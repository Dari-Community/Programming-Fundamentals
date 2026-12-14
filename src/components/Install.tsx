import { useEffect, useState } from "react";
import { useT } from "./ui";

interface BeforeInstallPromptEvent extends Event { prompt(): Promise<void> }
let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e as BeforeInstallPromptEvent; listeners.forEach((f) => f()); });
  window.addEventListener("appinstalled", () => { deferred = null; listeners.forEach((f) => f()); });
}

// Shows "Install Barfi" only when the browser offers installation (Android Chrome, desktop Chrome/Edge).
export function InstallButton() {
  const t = useT();
  const [, force] = useState(0);
  useEffect(() => { const f = () => force((n) => n + 1); listeners.add(f); return () => { listeners.delete(f); }; }, []);
  if (!deferred) return null;
  return <button className="btn primary install-btn" onClick={async () => { await deferred?.prompt(); deferred = null; force((n) => n + 1); }}>📲 {t.install}</button>;
}
