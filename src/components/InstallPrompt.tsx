// The website's "get Barfi on your phone" popup: on an Android browser it offers the Android app (MyAppKhana, or the
// APK file), on an iPhone or iPad it shows how to add Barfi to the Home Screen. It waits a few seconds after the home
// screen opens, never shows during a lesson (App mounts it only next to the home screen), and after "Not now" stays
// away for 14 days. Who gets which popup: lib/installPrompt.ts.
import { useEffect, useState, type ReactNode } from "react";
import { useStore } from "../store";
import { useX } from "../i18n/extra";
import { Art, mascotImg } from "./ui";
import { useBack } from "../lib/back";
import { fd } from "../lib/text";
import { storeUrlFor } from "../lib/appUpdate";
import {
  APK_URL, APPKHANA_URL, SHOW_DELAY_MS, currentInstallPrompt, detectDevice, readEnv, rememberDismissed,
  type InApp, type IosGuide, type PromptKind,
} from "../lib/installPrompt";

const APP_NAMES: Record<Exclude<InApp, "webview">, string> = {
  instagram: "Instagram", facebook: "Facebook", messenger: "Messenger", telegram: "Telegram", tiktok: "TikTok",
  snapchat: "Snapchat", line: "LINE", twitter: "X", linkedin: "LinkedIn",
};

export function InstallPrompt() {
  const [prompt, setPrompt] = useState<PromptKind>(null);
  useEffect(() => {
    const id = setTimeout(() => setPrompt(currentInstallPrompt()), SHOW_DELAY_MS);
    return () => clearTimeout(id);
  }, []);
  const close = () => { rememberDismissed(); setPrompt(null); };
  useBack(!!prompt, close);
  useEffect(() => {
    if (!prompt) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [prompt]);
  if (!prompt) return null;
  return <InstallPromptView prompt={prompt} onClose={close} />;
}

/** The popup itself (also rendered on its own for screenshots and tests). */
export function InstallPromptView({ prompt, onClose, inAppName }: { prompt: NonNullable<PromptKind>; onClose(): void; inAppName?: string }) {
  const x = useX().installPrompt;
  const lang = useStore((s) => s.language) ?? "fa";
  const ios = prompt.kind === "ios";
  return (
    <div className="reminder-ask install-prompt" role="dialog" aria-modal="true" aria-labelledby="install-prompt-title" onClick={onClose}>
      <div className="card reminder-ask-card install-prompt-card" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="install-prompt-x" aria-label={x.close} onClick={onClose}><CloseIcon /></button>
        {ios
          ? <span className="install-prompt-hero" aria-hidden="true"><img src={mascotImg("wave")} alt="" /><span className="install-prompt-badge"><PlusSquareIcon /></span></span>
          : <span className="install-prompt-hero" aria-hidden="true"><img src={mascotImg("celebrate")} alt="" /><span className="install-prompt-badge"><Art name="install" /></span></span>}
        <h2 id="install-prompt-title">{ios ? x.iosTitle : x.androidTitle}</h2>
        <p>{ios ? x.iosBody : x.androidBody}</p>
        {prompt.kind === "android"
          ? <>
              <a className="btn primary wide" href={storeUrlFor(APPKHANA_URL, lang)} target="_blank" rel="noopener" onClick={onClose}>{x.androidStore}</a>
              <a className="install-prompt-apk" href={APK_URL} download onClick={onClose}><DownloadIcon />{x.androidApk}</a>
              <small className="install-prompt-hint">{x.androidApkHint}</small>
              <button type="button" className="btn ghost wide" onClick={onClose}>{x.later}</button>
            </>
          : <>
              <IosSteps guide={prompt.guide} inAppName={inAppName} />
              <button type="button" className="btn primary wide" onClick={onClose}>{x.gotIt}</button>
            </>}
      </div>
    </div>
  );
}

function IosSteps({ guide, inAppName }: { guide: IosGuide; inAppName?: string }) {
  const x = useX().installPrompt;
  const [copied, setCopied] = useState(false);
  const app = inAppName ?? appName(x.thisApp);
  const lead = guide === "in-app" ? x.inApp(app) : guide === "open-safari" ? x.openSafariOld : null;
  const copy = async () => {
    const url = `${location.origin}${import.meta.env.BASE_URL}`;
    try { await navigator.clipboard.writeText(url); setCopied(true); } catch { window.prompt("", url); }
  };
  const steps: [ReactNode, string][] = [
    [<ShareIcon key="s" />, guide === "browser" ? x.stepShareBrowser : x.stepShare],
    [<PlusSquareIcon key="p" />, x.stepAdd],
    [<span key="a" className="install-prompt-add">Add</span>, x.stepConfirm],
  ];
  return (
    <>
      {lead && (
        <div className="install-prompt-lead">
          <SafariIcon />
          <p>{terms(lead)}</p>
          <button type="button" className="btn small" onClick={() => void copy()}>{copied ? x.copied : x.copyLink}</button>
        </div>
      )}
      <ol className="install-prompt-steps">
        {steps.map(([icon, text], i) => (
          <li key={i}><span className="install-prompt-num">{fd(i + 1)}</span><span className="install-prompt-icon" aria-hidden="true">{icon}</span><span>{terms(text)}</span></li>
        ))}
      </ol>
    </>
  );
}

/** Wraps the «…» / “…” button names in an isolated span so a line break never splits them inside right-to-left text. */
function terms(text: string): ReactNode[] {
  return text.split(/([«“][^»”]+[»”])/).map((part, i) =>
    i % 2 ? <span key={i}>{part[0]}<span className="install-prompt-term" dir="ltr">{part.slice(1, -1)}</span>{part[part.length - 1]}</span> : part);
}

function appName(fallback: string): string {
  try {
    const d = detectDevice(readEnv());
    return d.inApp && d.inApp !== "webview" ? APP_NAMES[d.inApp] : fallback;
  } catch { return fallback; }
}

// Small line icons drawn like the iOS ones, so learners recognise the buttons they need to find.
const svg = { width: 24, height: 24, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const ShareIcon = () => <svg {...svg}><path d="M12 3v12" /><path d="M8 7l4-4 4 4" /><path d="M8 11H6a1 1 0 00-1 1v8a1 1 0 001 1h12a1 1 0 001-1v-8a1 1 0 00-1-1h-2" /></svg>;
const PlusSquareIcon = () => <svg {...svg}><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M12 8v8M8 12h8" /></svg>;
const SafariIcon = () => <svg {...svg} aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M15.5 8.5l-2 5-5 2 2-5z" /></svg>;
const DownloadIcon = () => <svg {...svg} aria-hidden="true"><path d="M12 4v11" /><path d="M7 11l5 5 5-5" /><path d="M5 20h14" /></svg>;
const CloseIcon = () => <svg {...svg} aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>;
