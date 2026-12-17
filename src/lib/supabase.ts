// Optional cloud save. Without VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY the app stays exactly as before:
// offline and local only. The Supabase library itself is loaded only when cloud save is on.
import { create } from "zustand";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isNative, PUBLIC_SITE } from "./platform";
import { nativeAuthStorage } from "./authStorage";

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

export const cloudEnabled = !!(url && key);

let client: Promise<SupabaseClient | null> | null = null;
export function getSupabase(): Promise<SupabaseClient | null> {
  if (!cloudEnabled) return Promise.resolve(null);
  client ??= import("@supabase/supabase-js").then(({ createClient }) =>
    createClient(url!, key!, {
      // The Android app gets its sign-in back through a link (lib/sync finishNativeSignIn), as a one-time code (PKCE),
      // and keeps its session in the app's own storage as well as the WebView's (lib/authStorage).
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: !isNative(), storageKey: "barfi-auth", ...(isNative() ? { flowType: "pkce" as const, storage: nativeAuthStorage() } : {}) },
    }));
  return client;
}

/**
 * Where confirmation and password-reset emails send the learner back to (works on Vercel and GitHub Pages).
 * Inside the Android app the page address is the app's own (https://localhost), so the public website is used.
 */
export const authRedirect = () => (isNative() ? PUBLIC_SITE : `${window.location.origin}${import.meta.env.BASE_URL}`);

export type SyncStatus = "idle" | "saving" | "saved" | "offline" | "error";
export interface CloudState {
  /** The signed-in learner, or null. */
  user: { id: string; email: string } | null;
  status: SyncStatus;
  /** True after opening a password-reset link: ask for a new password. */
  recovery: boolean;
  /** True once the saved session (or its absence) is known, so the sign-in gate never flashes. */
  checked: boolean;
}
export const useCloud = create<CloudState>(() => ({ user: null, status: "idle", recovery: false, checked: false }));

/** The longest the app waits at start for the saved session before it opens anyway (offline first). */
export const AUTH_CHECK_WAIT = 5000;
/** Opens the app after `ms` even if the saved session was not read by then; a session found later still signs in. */
export function checkAuthWithin(ms = AUTH_CHECK_WAIT): () => void {
  const t = setTimeout(() => { if (!useCloud.getState().checked) useCloud.setState({ checked: true }); }, ms);
  return () => clearTimeout(t);
}
