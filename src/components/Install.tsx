import { useEffect, useState } from "react";
import { useT } from "./ui";

interface BeforeInstallPromptEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }
let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const standalone = () => typeof window !== "undefined" && (window.matchMedia?.("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true);
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e as BeforeInstallPromptEvent; listeners.forEach((f) => f()); });
  window.addEventListener("appinstalled", () => { deferred = null; listeners.forEach((f) => f()); });
}
function useInstallState() {
  const [, force] = useState(0);
  useEffect(() => { const f = () => force((n) => n + 1); listeners.add(f); return () => { listeners.delete(f); }; }, []);
  return { canPrompt: !!deferred, installed: standalone() };
}

// Always offers installation: the browser's own prompt when it has one, otherwise short steps for each phone.
export function InstallButton({ compact = false }: { compact?: boolean }) {
  const t = useT();
  const { installed } = useInstallState();
  const [help, setHelp] = useState(false);
  if (installed) return compact ? null : <p className="installed-note">{t.installed}</p>;
  const go = async () => {
    if (deferred) { await deferred.prompt(); await deferred.userChoice.catch(() => null); deferred = null; listeners.forEach((f) => f()); return; }
    setHelp(true);
  };
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  return (
    <>
      {compact
        ? <button className="stat install-chip" onClick={go} title={t.install} aria-label={t.install}>📲</button>
        : <button className="btn primary install-btn" onClick={go}>📲 {t.install}</button>}
      {help && (
        <div className="modal" onClick={() => setHelp(false)}>
          <div className="modal-card install-help" onClick={(e) => e.stopPropagation()}>
            <span className="install-big">📲</span>
            <h3>{t.installTitle}</h3><p>{t.installSub}</p>
            <ol>
              {ios ? <li>{t.installIos}</li> : <li>{t.installAndroid}</li>}
              {ios ? <li>{t.installAndroid}</li> : <li>{t.installIos}</li>}
              <li>{t.installDesktop}</li>
            </ol>
            <button className="btn primary" autoFocus onClick={() => setHelp(false)}>{t.close}</button>
          </div>
        </div>
      )}
    </>
  );
}
