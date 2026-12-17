// Optional cloud save. Without VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY the app stays exactly as before:
// offline and local only. The Supabase library itself is loaded only when cloud save is on.
import { create } from "zustand";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isNative, PUBLIC_SITE } from "./platform";

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

export const cloudEnabled = !!(url && key);

/**
 * In the Android app the session is also kept in the app's own storage (Capacitor Preferences), not only in the
 * WebView's localStorage, which Android may clear. Reads fall back to localStorage, so learners already signed in stay signed in.
 */
const nativeAuthStorage = {
  async getItem(k: string) {
    try {
      const { Preferences } = await import("@capacitor/preferences");
      const { value } = await Preferences.get({ key: k });
      if (value != null) return value;
    } catch { /* fall back below */ }
    return localStorage.getItem(k);
  },
  async setItem(k: string, v: string) {
    try { localStorage.setItem(k, v); } catch { /* full */ }
    try { const { Preferences } = await import("@capacitor/preferences"); await Preferences.set({ key: k, value: v }); } catch { /* keep localStorage */ }
  },
  async removeItem(k: string) {
    try { localStorage.removeItem(k); } catch { /* ignore */ }
    try { const { Preferences } = await import("@capacitor/preferences"); await Preferences.remove({ key: k }); } catch { /* ignore */ }
  },
};

let client: Promise<SupabaseClient | null> | null = null;
export function getSupabase(): Promise<SupabaseClient | null> {
  if (!cloudEnabled) return Promise.resolve(null);
  client ??= import("@supabase/supabase-js").then(({ createClient }) =>
    createClient(url!, key!, {
      // The Android app gets its sign-in back through a link (lib/sync finishNativeSignIn), as a one-time code (PKCE).
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: !isNative(), storageKey: "barfi-auth", ...(isNative() ? { flowType: "pkce" as const, storage: nativeAuthStorage } : {}) },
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
