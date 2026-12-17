import { useEffect, useState } from "react";
import { useT, Art } from "./ui";
import { isNative } from "../lib/platform";
import { useBack } from "../lib/back";
import { INSTALLED_KEY } from "../lib/installPrompt";

interface BeforeInstallPromptEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }
let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const standalone = () => typeof window !== "undefined" && (window.matchMedia?.("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true);
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e as BeforeInstallPromptEvent; listeners.forEach((f) => f()); });
  window.addEventListener("appinstalled", () => { deferred = null; markInstalled(); listeners.forEach((f) => f()); });
  if (standalone()) markInstalled();
}
// Remembered once the app was installed (or opened as the installed app), so the browser tab stops offering it.
// The same flag hides the website's install popup (lib/installPrompt.ts).
function markInstalled() { try { localStorage.setItem(INSTALLED_KEY, "1"); } catch { /* storage off */ } }
const knownInstalled = () => { try { return localStorage.getItem(INSTALLED_KEY) === "1"; } catch { return false; } };
function useInstallState() {
  const [, force] = useState(0);
  useEffect(() => { const f = () => force((n) => n + 1); listeners.add(f); return () => { listeners.delete(f); }; }, []);
  return { canPrompt: !!deferred, installed: standalone() || (!deferred && knownInstalled()) };
}

// Always offers installation: the browser's own prompt when it has one, otherwise short steps for each phone.
export function InstallButton({ compact = false }: { compact?: boolean }) {
  const t = useT();
  const { installed, canPrompt } = useInstallState();
  const [help, setHelp] = useState(false);
  useBack(help, () => setHelp(false));
  // The Android app is already installed: nothing to offer.
  if (isNative()) return null;
  if (installed) return compact ? null : <p className="installed-note">{t.installed}</p>;
  const go = async () => {
    if (deferred) { await deferred.prompt(); await deferred.userChoice.catch(() => null); deferred = null; listeners.forEach((f) => f()); return; }
    setHelp(true);
  };
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  // In the header, offer it only where installing can actually happen now: the browser's prompt is ready
  // (Chrome and Edge stop firing it once the app is installed), or iPhone/iPad, which never fire it.
  if (compact && !canPrompt && !ios) return null;
  return (
    <>
      {compact
        ? <button className="stat install-chip" onClick={go} title={t.install} aria-label={t.install}><Art name="install" /></button>
        : <button className="btn primary install-btn" onClick={go}><Art name="install" className="art-lead" />{t.install}</button>}
      {help && (
        <div className="modal" onClick={() => setHelp(false)}>
          <div className="modal-card install-help" onClick={(e) => e.stopPropagation()}>
            <span className="install-big"><Art name="install" /></span>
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
