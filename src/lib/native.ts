// The native apps' side (Android and iOS): splash, status bar, back button, network, sign-in links. Loaded only inside the app.
// The back button, exiting the app and the status bar colour exist only on Android, so they are guarded with isAndroid().
import { App } from "@capacitor/app";
import { SplashScreen } from "@capacitor/splash-screen";
import { StatusBar, Style } from "@capacitor/status-bar";
import { Network } from "@capacitor/network";
import { handleBack } from "./back";
import { useNet } from "./net";
import { isAndroid, isAuthReturnUrl, PUBLIC_SITE } from "./platform";

/** What the app screen does on a back press with no layer open: go back a screen (true) or nothing to go back to (false). */
let navigateBack: () => boolean = () => false;
export const setNavigateBack = (f: () => boolean) => { navigateBack = f; };

/** Light or dark status bar icons to match the app's theme. */
export async function themeStatusBar(dark: boolean) {
  try {
    await StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light });
    // Android only: on iOS the status bar is always transparent over the page.
    if (isAndroid()) await StatusBar.setBackgroundColor({ color: dark ? "#151b26" : "#ffffff" });
  } catch { /* edge-to-edge Android ignores the colour; the page draws behind the bar */ }
}

/** A sign-in link came back into the app (Google), by its scheme or the verified https App Link: finish signing in. */
async function openUrl(url: string) {
  // A study buddy invite link (https://barfiaf.vercel.app/i/CODE) opened the app: offer the invite.
  const invite = await import("./invite");
  const code = (() => { try { const u = new URL(url); return u.host === new URL(PUBLIC_SITE).host ? invite.inviteCodeFromLocation(u.pathname, u.search) : null; } catch { return null; } })();
  if (code) { invite.savePendingInvite(code); window.dispatchEvent(new Event("barfi:invite")); return; }
  if (!isAuthReturnUrl(url)) return;
  const { finishNativeSignIn } = await import("./sync");
  await finishNativeSignIn(url);
}

export async function startNative() {
  document.documentElement.classList.add("native");
  // Android's back button (iOS has none, and exitApp is Android-only).
  if (isAndroid()) App.addListener("backButton", () => {
    if (handleBack()) return;
    if (navigateBack()) return;
    void App.exitApp();
  });
  App.addListener("appUrlOpen", ({ url }) => void openUrl(url));
  // Opened from a cold start by the sign-in link.
  void App.getLaunchUrl().then((r) => { if (r?.url) void openUrl(r.url); }).catch(() => {});
  // Back in the foreground: save anything waiting (lessons finished offline) and refresh offline lessons.
  App.addListener("resume", () => window.dispatchEvent(new Event("barfi:resume")));
  try {
    const st = await Network.getStatus();
    useNet.setState({ online: st.connected });
    Network.addListener("networkStatusChange", (s) => {
      const was = useNet.getState().online;
      useNet.setState({ online: s.connected });
      if (s.connected && !was) window.dispatchEvent(new Event("online"));
      if (!s.connected && was) window.dispatchEvent(new Event("offline"));
    });
  } catch { /* keep navigator.onLine */ }
}

/** Hide the launch screen once the first screen has drawn (the web splash takes over for its short fade). */
export function hideSplash() {
  void SplashScreen.hide({ fadeOutDuration: 200 }).catch(() => {});
}
