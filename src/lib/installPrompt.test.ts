// Who gets the website's install popup: Android browsers get the Android app, iPhones/iPads get "Add to Home Screen"
// steps, computers and Barfi's own apps (Capacitor, TWA, installed web app) get nothing. Real user agents throughout.
import { describe, expect, it, beforeEach } from "vitest";
import {
  DISMISSED_KEY, INSTALLED_KEY, RESHOW_MS, dismissalAllows, detectDevice, hasTwaFlag, installPromptFor, readDismissedAt,
  rememberDismissed, knownInstalled, type DeviceEnv, type PromptKind,
} from "./installPrompt";

const UA = {
  androidChrome: "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  samsung: "Mozilla/5.0 (Linux; Android 14; SAMSUNG SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36",
  miBrowser: "Mozilla/5.0 (Linux; U; Android 12; en-us; M2101K6G Build/SKQ1.210908.001) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/112.0.5615.136 Mobile Safari/537.36 XiaoMi/MiuiBrowser/14.4.0-g",
  androidTablet: "Mozilla/5.0 (Linux; Android 13; SM-X700) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  firefoxAndroid: "Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0",
  linuxDesktopChrome: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  capacitor: "Mozilla/5.0 (Linux; Android 13; Pixel 7 Build/TQ3A.230805.001; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.39 Mobile Safari/537.36",
  instagramAndroid: "Mozilla/5.0 (Linux; Android 14; SM-S911B Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/122.0.6261.105 Mobile Safari/537.36 Instagram 321.0.0.39.106 Android (34/14; 480dpi; 1080x2340; samsung; SM-S911B; dm1q; qcom; en_US; 577210397)",
  facebookAndroid: "Mozilla/5.0 (Linux; Android 13; SM-A515F Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/122.0.6261.105 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/450.0.0.42.107;]",
  telegramAndroid: "Mozilla/5.0 (Linux; Android 13; SM-A515F Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/122.0.6261.105 Mobile Safari/537.36 Telegram-Android/10.8.1 (Samsung SM-A515F; Android 13; SDK 33; AVERAGE)",
  iphoneSafari: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  iphoneSafari15: "Mozilla/5.0 (iPhone; CPU iPhone OS 15_8 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.6.6 Mobile/15E148 Safari/604.1",
  iphoneChrome: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.54 Mobile/15E148 Safari/604.1",
  iphoneChrome15: "Mozilla/5.0 (iPhone; CPU iPhone OS 15_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/114.0.5735.124 Mobile/15E148 Safari/604.1",
  iphoneChrome163: "Mozilla/5.0 (iPhone; CPU iPhone OS 16_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/112.0.5615.46 Mobile/15E148 Safari/604.1",
  iphoneChrome164: "Mozilla/5.0 (iPhone; CPU iPhone OS 16_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/112.0.5615.46 Mobile/15E148 Safari/604.1",
  iphoneFirefox: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/127.0 Mobile/15E148 Safari/605.1.15",
  iphoneEdge: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 EdgiOS/126.2592.56 Mobile/15E148 Safari/605.1.15",
  ipadMobile: "Mozilla/5.0 (iPad; CPU OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1",
  // iPadOS 13+ Safari asks for desktop sites by default: a Mac user agent, told apart only by its touch points.
  macSafari: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15",
  macChrome: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  windowsChrome: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  windowsFirefox: "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0",
  linuxFirefox: "Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0",
  chromebook: "Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  windowsPhone: "Mozilla/5.0 (Windows Phone 10.0; Android 6.0.1; Microsoft; Lumia 950) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/52.0.2743.116 Mobile Safari/537.36 Edge/15.15063",
  instagramIos: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 330.0.3.30.89 (iPhone15,2; iOS 17_4; en_US; en; scale=3.00; 1179x2556; 602380364)",
  facebookIos: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_3_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/450.0.0.38.108;FBBV/564431005;FBDV/iPhone14,7;FBMD/iPhone;FBSN/iOS;FBSV/17.3.1;FBSS/3;FBID/phone;FBLC/en_US;FBOP/5]",
  // Telegram's in-app browser on iOS is a bare WKWebView: no "Safari/" token and no app name.
  telegramIos: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148",
};

const ANDROID_HINTS = { platform: "Android", mobile: true };
const IPHONE = { platform: "iPhone", maxTouchPoints: 5 };
const env = (userAgent: string, extra: Partial<DeviceEnv> = {}): DeviceEnv => ({ userAgent, ...extra });

const ANDROID: PromptKind = { kind: "android" };
const ios = (guide: "safari" | "browser" | "open-safari" | "in-app"): PromptKind => ({ kind: "ios", guide });

// [name, environment, expected popup]
const MATRIX: [string, DeviceEnv, PromptKind][] = [
  // Android browsers: offer the Android app.
  ["Android Chrome (client hints)", env(UA.androidChrome, { platform: "Linux armv81", userAgentData: ANDROID_HINTS }), ANDROID],
  ["Android Chrome (no client hints)", env(UA.androidChrome, { platform: "Linux armv81" }), ANDROID],
  ["Android Chrome, desktop-site mode", env(UA.linuxDesktopChrome, { platform: "Linux armv81", userAgentData: { platform: "Android", mobile: false } }), ANDROID],
  ["Samsung Internet", env(UA.samsung, { platform: "Linux armv81", userAgentData: ANDROID_HINTS }), ANDROID],
  ["Mi Browser", env(UA.miBrowser, { platform: "Linux armv8l" }), ANDROID],
  ["Android tablet Chrome", env(UA.androidTablet, { platform: "Linux armv81", userAgentData: { platform: "Android", mobile: false } }), ANDROID],
  ["Firefox for Android", env(UA.firefoxAndroid, { platform: "Linux armv81" }), ANDROID],
  ["Instagram in-app (Android)", env(UA.instagramAndroid, { platform: "Linux armv81" }), ANDROID],
  ["Facebook in-app (Android)", env(UA.facebookAndroid, { platform: "Linux armv81" }), ANDROID],
  ["Telegram in-app (Android)", env(UA.telegramAndroid, { platform: "Linux armv81" }), ANDROID],
  // iPhone and iPad: Add to Home Screen steps.
  ["iPhone Safari 17", env(UA.iphoneSafari, IPHONE), ios("safari")],
  ["iPhone Safari 15", env(UA.iphoneSafari15, IPHONE), ios("safari")],
  ["iPhone Chrome (CriOS) on iOS 17", env(UA.iphoneChrome, IPHONE), ios("browser")],
  ["iPhone Chrome on iOS 16.4", env(UA.iphoneChrome164, IPHONE), ios("browser")],
  ["iPhone Chrome on iOS 16.3 (Safari only)", env(UA.iphoneChrome163, IPHONE), ios("open-safari")],
  ["iPhone Chrome on iOS 15 (Safari only)", env(UA.iphoneChrome15, IPHONE), ios("open-safari")],
  ["iPhone Firefox (FxiOS)", env(UA.iphoneFirefox, IPHONE), ios("browser")],
  ["iPhone Edge (EdgiOS)", env(UA.iphoneEdge, IPHONE), ios("browser")],
  ["iPad Safari, mobile user agent", env(UA.ipadMobile, { platform: "iPad", maxTouchPoints: 5 }), ios("safari")],
  ["iPad Safari, desktop-mode user agent (MacIntel + touch)", env(UA.macSafari, { platform: "MacIntel", maxTouchPoints: 5 }), ios("safari")],
  ["Instagram in-app (iOS)", env(UA.instagramIos, IPHONE), ios("in-app")],
  ["Facebook in-app (iOS)", env(UA.facebookIos, IPHONE), ios("in-app")],
  ["Telegram / bare WKWebView (iOS)", env(UA.telegramIos, IPHONE), ios("in-app")],
  // Computers and everything else: nothing.
  ["macOS Safari", env(UA.macSafari, { platform: "MacIntel", maxTouchPoints: 0 }), null],
  ["macOS Chrome", env(UA.macChrome, { platform: "MacIntel", maxTouchPoints: 0, userAgentData: { platform: "macOS", mobile: false } }), null],
  ["Windows Chrome", env(UA.windowsChrome, { platform: "Win32", maxTouchPoints: 0, userAgentData: { platform: "Windows", mobile: false } }), null],
  ["Windows Chrome on a touch laptop", env(UA.windowsChrome, { platform: "Win32", maxTouchPoints: 10, userAgentData: { platform: "Windows", mobile: false } }), null],
  ["Windows Firefox", env(UA.windowsFirefox, { platform: "Win32" }), null],
  ["Linux Firefox", env(UA.linuxFirefox, { platform: "Linux x86_64" }), null],
  ["Chromebook", env(UA.chromebook, { platform: "Linux x86_64", userAgentData: { platform: "Chrome OS", mobile: false } }), null],
  ["Windows Phone (says Android too)", env(UA.windowsPhone, { platform: "ARM" }), null],
  ["empty user agent", env(""), null],
  // Barfi's own apps and the installed web app: nothing.
  ["Capacitor WebView (Android app)", env(UA.capacitor, { platform: "Linux armv81", capacitorNative: true }), null],
  ["TWA launch (android-app:// referrer)", env(UA.androidChrome, { userAgentData: ANDROID_HINTS, referrer: "android-app://af.barfi.twa/" }), null],
  ["TWA launch (?twa=1)", env(UA.androidChrome, { userAgentData: ANDROID_HINTS, search: "?twa=1" }), null],
  ["TWA, later page in the same tab", env(UA.androidChrome, { userAgentData: ANDROID_HINTS, twaSession: true }), null],
  ["installed web app on Android (standalone)", env(UA.androidChrome, { userAgentData: ANDROID_HINTS, standalone: true }), null],
  ["Home Screen web app on iPhone (navigator.standalone)", env(UA.iphoneSafari, { ...IPHONE, standalone: true }), null],
];

describe("install popup: user-agent matrix", () => {
  it.each(MATRIX)("%s", (_name, e, expected) => {
    expect(installPromptFor(e)).toEqual(expected);
  });

  it("the same WebView user agent outside the Android app is an ordinary Android browser", () => {
    expect(installPromptFor(env(UA.capacitor, { platform: "Linux armv81" }))).toEqual(ANDROID);
  });
});

describe("detectDevice", () => {
  it("names the app whose built-in browser this is", () => {
    expect(detectDevice(env(UA.instagramIos, IPHONE)).inApp).toBe("instagram");
    expect(detectDevice(env(UA.instagramAndroid)).inApp).toBe("instagram");
    expect(detectDevice(env(UA.facebookIos, IPHONE)).inApp).toBe("facebook");
    expect(detectDevice(env(UA.facebookAndroid)).inApp).toBe("facebook");
    expect(detectDevice(env(UA.telegramAndroid)).inApp).toBe("telegram");
    expect(detectDevice(env(UA.telegramIos, IPHONE)).inApp).toBe("webview");
    expect(detectDevice(env(UA.iphoneSafari, IPHONE)).inApp).toBeNull();
    expect(detectDevice(env(UA.androidChrome)).inApp).toBeNull();
  });

  it("reads the iOS version and browser", () => {
    expect(detectDevice(env(UA.iphoneSafari, IPHONE))).toMatchObject({ os: "ios", iosVersion: [17, 5], iosBrowser: "safari" });
    expect(detectDevice(env(UA.iphoneChrome15, IPHONE))).toMatchObject({ iosVersion: [15, 6], iosBrowser: "chrome" });
    expect(detectDevice(env(UA.iphoneFirefox, IPHONE)).iosBrowser).toBe("firefox");
    expect(detectDevice(env(UA.iphoneEdge, IPHONE)).iosBrowser).toBe("edge");
    // A desktop-mode iPad says no iOS version; Safari's own version stands in.
    expect(detectDevice(env(UA.macSafari, { platform: "MacIntel", maxTouchPoints: 5 }))).toMatchObject({ os: "ios", iosVersion: [17, 4], iosBrowser: "safari" });
  });

  it("trusts client hints over the user agent string", () => {
    expect(detectDevice(env(UA.androidChrome, { userAgentData: { platform: "Windows", mobile: false } })).os).toBe("other");
    expect(detectDevice(env(UA.linuxDesktopChrome, { userAgentData: { platform: "Android", mobile: false } })).os).toBe("android");
    // Empty hints (some embedded Chromium builds) fall back to the user agent.
    expect(detectDevice(env(UA.androidChrome, { userAgentData: { platform: "", mobile: true } })).os).toBe("android");
  });
});

describe("TWA flag", () => {
  it("accepts ?twa, ?twa=1, ?source=twa and ?utm_source=twa", () => {
    for (const q of ["?twa", "?twa=1", "?view=learn&twa=1", "?source=twa", "?utm_source=twa"]) expect(hasTwaFlag(q)).toBe(true);
    for (const q of ["", "?twa=0", "?twa=false", "?view=learn", "?source=web", undefined]) expect(hasTwaFlag(q)).toBe(false);
  });
});

describe("dismissal", () => {
  beforeEach(() => { localStorage.removeItem(DISMISSED_KEY); localStorage.removeItem(INSTALLED_KEY); });

  it("comes back 14 days after Not now", () => {
    const now = Date.UTC(2026, 11, 18);
    expect(dismissalAllows(null, now)).toBe(true);
    expect(dismissalAllows(now - 1000, now)).toBe(false);
    expect(dismissalAllows(now - RESHOW_MS + 60_000, now)).toBe(false);
    expect(dismissalAllows(now - RESHOW_MS, now)).toBe(true);
    expect(RESHOW_MS).toBe(14 * 24 * 60 * 60 * 1000);
  });

  it("remembers the dismissal in localStorage", () => {
    expect(readDismissedAt()).toBeNull();
    rememberDismissed(1234);
    expect(localStorage.getItem(DISMISSED_KEY)).toBe("1234");
    expect(readDismissedAt()).toBe(1234);
    localStorage.setItem(DISMISSED_KEY, "garbage");
    expect(readDismissedAt()).toBeNull();
  });

  it("knows when the web app was installed", () => {
    expect(knownInstalled()).toBe(false);
    localStorage.setItem(INSTALLED_KEY, "1");
    expect(knownInstalled()).toBe(true);
  });
});
