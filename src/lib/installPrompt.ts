// The "get Barfi on your phone" popup on the website (barfiaf.vercel.app in a phone's browser): Android browsers are
// offered the Android app (MyAppKhana, or the APK itself), iPhones and iPads get the steps to add Barfi to the Home
// Screen. Nothing shows on computers, inside the Android app (Capacitor, af.barfi.app), inside the TWA
// (af.barfi.twa), or when Barfi already runs as the installed web app. UI: components/InstallPrompt.tsx.
//
// Everything here is pure (it reads a snapshot of the browser, see readEnv), so tests can feed it real user agents.

/** The Android app's page on MyAppKhana (the language part is swapped for the learner's, see appUpdate.storeUrlFor). */
export const APPKHANA_URL = "https://myappkhana.com/fa/app/barfi";
/**
 * The APK attached to the latest GitHub release (.github/workflows/android-release.yml uploads it as barfi.apk; the
 * sign-in bridge page public/auth/app/index.html links the same file).
 */
export const APK_URL = "https://github.com/Laal-Community/barfi/releases/latest/download/barfi.apk";

/** The popup comes back this long after "Not now". */
export const RESHOW_MS = 14 * 24 * 60 * 60 * 1000;
/** Wait this long after the home screen opens before showing the popup, so it never jumps in on load. */
export const SHOW_DELAY_MS = 6000;

export const DISMISSED_KEY = "barfi-install-prompt-dismissed";
/** Set once the web app has been installed (or opened as the installed app); shared with components/Install.tsx. */
export const INSTALLED_KEY = "barfi-installed";
/** Remembers, for this tab, that Barfi was opened by the TWA (its start URL carries ?twa=1 / ?source=twa). */
export const TWA_SESSION_KEY = "barfi-twa";
/** The TWA's package name: its launches arrive with document.referrer "android-app://af.barfi.twa". */
export const TWA_PACKAGE = "af.barfi.twa";

/** A snapshot of what the browser says about itself. */
export interface DeviceEnv {
  userAgent: string;
  /** navigator.platform ("MacIntel", "iPhone", "Linux armv8l", "Win32"). */
  platform?: string;
  /** navigator.maxTouchPoints: iPadOS 13+ reports a Mac ("MacIntel") but has touch points; real Macs have 0. */
  maxTouchPoints?: number;
  /** navigator.userAgentData (Chromium browsers only): platform "Android", "Windows", "macOS", …; mobile true/false. */
  userAgentData?: { platform?: string; mobile?: boolean } | null;
  /** window.Capacitor?.isNativePlatform(): true inside the Android app. */
  capacitorNative?: boolean;
  /** display-mode: standalone / fullscreen / minimal-ui, or navigator.standalone (iOS Home Screen web app). */
  standalone?: boolean;
  /** document.referrer: "android-app://af.barfi.twa" when the TWA opened the page. */
  referrer?: string;
  /** location.search, for the TWA's ?twa=1 / ?source=twa flag. */
  search?: string;
  /** The TWA flag remembered for this tab (sessionStorage), since the query is gone after the first navigation. */
  twaSession?: boolean;
}

export type OS = "android" | "ios" | "other";
export type InApp = "instagram" | "facebook" | "messenger" | "telegram" | "tiktok" | "snapchat" | "line" | "twitter" | "linkedin" | "webview";

export interface Device {
  os: OS;
  /** iOS version (major, minor) when the user agent says it. */
  iosVersion: [number, number] | null;
  /** iOS browser: Safari itself, another browser app (Chrome, Firefox, Edge, …), or an app's built-in browser. */
  iosBrowser: "safari" | "chrome" | "firefox" | "edge" | "opera" | "google" | "other" | null;
  /** An app's built-in browser (Instagram, Facebook, Telegram, …), on Android or iOS. */
  inApp: InApp | null;
}

const IN_APP: [RegExp, InApp][] = [
  [/Instagram/i, "instagram"],
  [/FBAN|FBAV|FB_IAB|FBIOS|FB4A/i, "facebook"],
  [/Messenger|MESSENGER/, "messenger"],
  [/Telegram/i, "telegram"],
  [/musical_ly|BytedanceWebview|TikTok|trill_/i, "tiktok"],
  [/Snapchat/i, "snapchat"],
  [/\bLine\//i, "line"],
  [/Twitter|TwitterAndroid/i, "twitter"],
  [/LinkedInApp/i, "linkedin"],
];

const isIpadAsMac = (env: DeviceEnv) =>
  (env.maxTouchPoints ?? 0) > 1 && (env.platform === "MacIntel" || (!env.platform && /Macintosh/.test(env.userAgent)));

/** Which phone or tablet the page runs on, and in which browser. */
export function detectDevice(env: DeviceEnv): Device {
  const ua = env.userAgent || "";
  const hints = env.userAgentData;
  let os: OS = "other";
  // Client hints are the most reliable where they exist (Chromium): they say Android even in "desktop site" mode.
  if (hints?.platform) os = /^android$/i.test(hints.platform) ? "android" : /^i(os|pados|phone os)$/i.test(hints.platform) ? "ios" : "other";
  // Otherwise (Safari, Firefox, every iOS browser, old Chromium): the user agent string.
  else if (/iPhone|iPad|iPod/.test(ua) || (env.platform && /^(iPhone|iPad|iPod)/.test(env.platform)) || isIpadAsMac(env)) os = "ios";
  else if (/Android/i.test(ua) && !/Windows Phone|Windows NT/i.test(ua)) os = "android";

  const inAppMatch = IN_APP.find(([re]) => re.test(ua));
  let inApp: InApp | null = inAppMatch ? inAppMatch[1] : null;

  let iosVersion: [number, number] | null = null;
  let iosBrowser: Device["iosBrowser"] = null;
  if (os === "ios") {
    const v = /OS (\d+)[_.](\d+)/.exec(ua) ?? /Version\/(\d+)\.(\d+)/.exec(ua);
    iosVersion = v ? [Number(v[1]), Number(v[2])] : null;
    iosBrowser = /CriOS/.test(ua) ? "chrome" : /FxiOS/.test(ua) ? "firefox" : /EdgiOS/.test(ua) ? "edge"
      : /OPiOS|OPT\//.test(ua) ? "opera" : /GSA\//.test(ua) ? "google"
      : !inApp && /Safari\//.test(ua) && /Version\//.test(ua) ? "safari" : "other";
    // An iOS page without "Safari/" in its user agent is an app's own web view (WKWebView).
    if (!inApp && !/Safari\//.test(ua)) inApp = "webview";
  }
  return { os, iosVersion, iosBrowser, inApp };
}

/** True inside the Android app (Capacitor) or the TWA, or when Barfi is already the installed web app. */
export function isAppContext(env: DeviceEnv): boolean {
  if (env.capacitorNative) return true;
  if (env.standalone) return true;
  if ((env.referrer ?? "").startsWith("android-app://")) return true;
  if (env.twaSession) return true;
  return hasTwaFlag(env.search);
}

/** The TWA's start URL flag: ?twa=1, ?twa, or ?source=twa / ?utm_source=twa. */
export function hasTwaFlag(search: string | undefined): boolean {
  if (!search) return false;
  const q = new URLSearchParams(search);
  const twa = q.get("twa");
  return (twa !== null && twa !== "0" && twa !== "false") || q.get("source") === "twa" || q.get("utm_source") === "twa";
}

/** What the iPhone/iPad popup should say. */
export type IosGuide =
  | "safari"          // Share → Add to Home Screen
  | "browser"         // Chrome/Firefox/Edge on iOS 16.4+: the Share icon sits elsewhere, then the same steps
  | "open-safari"     // an older iOS outside Safari: only Safari can add to the Home Screen
  | "in-app";         // an app's built-in browser (Instagram, Facebook, …): open the page in Safari first

export type PromptKind = { kind: "android" } | { kind: "ios"; guide: IosGuide } | null;

/** Which popup (if any) this browser should get. */
export function installPromptFor(env: DeviceEnv): PromptKind {
  if (isAppContext(env)) return null;
  const d = detectDevice(env);
  if (d.os === "android") return { kind: "android" };
  if (d.os !== "ios") return null;
  if (d.inApp) return { kind: "ios", guide: "in-app" };
  if (d.iosBrowser === "safari") return { kind: "ios", guide: "safari" };
  // Since iOS 16.4 every browser can add a page to the Home Screen; before that only Safari could.
  const v = d.iosVersion;
  const modern = !!v && (v[0] > 16 || (v[0] === 16 && v[1] >= 4));
  return { kind: "ios", guide: modern ? "browser" : "open-safari" };
}

/** May the popup show now, given when it was last dismissed (ms) and whether the web app is known to be installed? */
export function dismissalAllows(dismissedAt: number | null, now = Date.now()): boolean {
  return dismissedAt === null || !Number.isFinite(dismissedAt) || now - dismissedAt >= RESHOW_MS;
}

const read = (k: string, s: () => Storage | undefined) => { try { return s()?.getItem(k) ?? null; } catch { return null; } };

export function readDismissedAt(): number | null {
  const v = read(DISMISSED_KEY, () => localStorage);
  const n = v === null ? NaN : Number(v);
  return Number.isFinite(n) ? n : null;
}
export function rememberDismissed(now = Date.now()): void {
  try { localStorage.setItem(DISMISSED_KEY, String(now)); } catch { /* storage off */ }
}
export const knownInstalled = (): boolean => read(INSTALLED_KEY, () => localStorage) === "1";

/** The current browser, as a DeviceEnv. Also remembers the TWA flag for the rest of this tab. */
export function readEnv(): DeviceEnv {
  const nav = navigator as Navigator & { userAgentData?: { platform?: string; mobile?: boolean }; standalone?: boolean };
  const w = window as Window & { Capacitor?: { isNativePlatform?: () => boolean } };
  let capacitorNative = false;
  try { capacitorNative = !!w.Capacitor?.isNativePlatform?.(); } catch { /* not Capacitor */ }
  const mq = (q: string) => { try { return !!window.matchMedia?.(q).matches; } catch { return false; } };
  const standalone = nav.standalone === true || mq("(display-mode: standalone)") || mq("(display-mode: fullscreen)") || mq("(display-mode: minimal-ui)");
  const referrer = document.referrer || "";
  const search = location.search;
  if (hasTwaFlag(search) || referrer.startsWith(`android-app://${TWA_PACKAGE}`)) {
    try { sessionStorage.setItem(TWA_SESSION_KEY, "1"); } catch { /* storage off */ }
  }
  return {
    userAgent: nav.userAgent, platform: nav.platform, maxTouchPoints: nav.maxTouchPoints,
    userAgentData: nav.userAgentData ? { platform: nav.userAgentData.platform, mobile: nav.userAgentData.mobile } : null,
    capacitorNative, standalone, referrer, search,
    twaSession: read(TWA_SESSION_KEY, () => sessionStorage) === "1",
  };
}

/** The popup for this browser right now, or null (also null after a recent "Not now" or once installed). */
export function currentInstallPrompt(now = Date.now()): PromptKind {
  if (typeof window === "undefined" || typeof navigator === "undefined") return null;
  const p = installPromptFor(readEnv());
  if (!p || knownInstalled() || !dismissalAllows(readDismissedAt(), now)) return null;
  return p;
}
