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
 * Where Google sign-in returns in the app: an https page (public/auth/app/index.html) that hands the result to the app
 * through NATIVE_AUTH_CALLBACK. Browser tabs refuse a server redirect straight to the app's scheme. Allow this URL in
 * Supabase → Authentication → URL Configuration → Redirect URLs.
 */
export const NATIVE_AUTH_BRIDGE = `${PUBLIC_SITE}auth/app`;
