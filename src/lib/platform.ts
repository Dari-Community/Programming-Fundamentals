// Where Barfi runs: the website / installed PWA, or the Android app (Capacitor).
import { Capacitor } from "@capacitor/core";

/** True inside the Android app. */
export const isNative = (): boolean => {
  try { return Capacitor.isNativePlatform(); } catch { return false; }
};

/** The custom scheme the Android app opens for sign-in links (see android/app/src/main/AndroidManifest.xml). */
export const APP_SCHEME = "af.barfi.app";
/** The link that opens the app with the sign-in result: af.barfi.app://login-callback?code=… */
export const NATIVE_AUTH_CALLBACK = `${APP_SCHEME}://login-callback`;
/** The public website, for links the Android app cannot answer itself (email confirmation, password reset). */
export const PUBLIC_SITE = "https://barfiaf.vercel.app/";
/**
 * Where Google sign-in returns in the app: an https page (public/auth/app/index.html). On Android it is a verified App
 * Link (AndroidManifest.xml + public/.well-known/assetlinks.json), so the phone hands it straight to the app; where it
 * is not, the page itself hands the result to the app through NATIVE_AUTH_CALLBACK (browser tabs refuse a server
 * redirect straight to the app's scheme). The trailing slash matters: website service workers installed before
 * 0.11.2 answer "/auth/app?code=…" with the website itself, but leave "/auth/app/…" to the network. Supabase allows
 * it through the "https://barfiaf.vercel.app/**" Redirect URL.
 */
export const NATIVE_AUTH_BRIDGE = `${PUBLIC_SITE}auth/app/`;

/** True for a link that carries a Google sign-in result back into the app: the app's scheme or the https bridge page. */
export function isAuthReturnUrl(link: string): boolean {
  if (link.startsWith(NATIVE_AUTH_CALLBACK)) return true;
  return /^https:\/\/barfiaf\.vercel\.app\/auth\/app\/?(?:[?#]|$)/i.test(link);
}

/** The sign-in result in such a link: query and fragment parameters together (the query wins). */
export function authParams(link: string): URLSearchParams {
  const q = link.indexOf("?"), h = link.indexOf("#");
  const query = q < 0 ? "" : link.slice(q + 1, h > q ? h : undefined);
  const params = new URLSearchParams(h < 0 ? "" : link.slice(h + 1));
  new URLSearchParams(query).forEach((v, k) => params.set(k, v));
  return params;
}
