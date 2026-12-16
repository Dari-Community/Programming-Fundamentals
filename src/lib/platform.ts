// Where Barfi runs: the website / installed PWA, or the Android app (Capacitor).
import { Capacitor } from "@capacitor/core";

/** True inside the Android app. */
export const isNative = (): boolean => {
  try { return Capacitor.isNativePlatform(); } catch { return false; }
};

/** The custom scheme the Android app opens for sign-in links (see android/app/src/main/AndroidManifest.xml). */
export const APP_SCHEME = "af.barfi.app";
/** Where Google sign-in returns inside the Android app. Add it to Supabase → Authentication → URL Configuration → Redirect URLs. */
export const NATIVE_AUTH_CALLBACK = `${APP_SCHEME}://login-callback`;
/** The public website, for links the Android app cannot answer itself (email confirmation, password reset). */
export const PUBLIC_SITE = "https://barfiaf.vercel.app/";
