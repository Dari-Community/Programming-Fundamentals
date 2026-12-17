// Where the Android app keeps its Supabase session. The WebView's localStorage alone is not enough: Android (and
// cleaner apps, common on Xiaomi phones) can clear WebView data, and the learner is then asked to sign in again on
// every start. So the session is also kept in the app's own storage (Capacitor Preferences, Android
// SharedPreferences). Reads fall back to localStorage, so learners already signed in stay signed in, and such a
// session is copied over on its first read.

/** The small async key-value store Supabase accepts as `auth.storage`. */
export interface AuthStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

/** The app's own storage, as far as this file needs it (Capacitor Preferences). */
export interface KeyValue {
  get(o: { key: string }): Promise<{ value: string | null }>;
  set(o: { key: string; value: string }): Promise<void>;
  remove(o: { key: string }): Promise<void>;
}

type Local = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** Session storage that writes to both stores and reads the app's own first. Never throws. */
export function dualAuthStorage(prefs: () => Promise<KeyValue>, local: () => Local | undefined = () => globalThis.localStorage): AuthStorage {
  const ls = () => { try { return local(); } catch { return undefined; } };
  return {
    async getItem(key) {
      try {
        const { value } = await (await prefs()).get({ key });
        if (value != null) return value;
      } catch { /* fall back below */ }
      let value: string | null = null;
      try { value = ls()?.getItem(key) ?? null; } catch { /* none */ }
      // A session saved before 0.11.2 lives only in localStorage: keep a copy in the app's storage from now on.
      if (value != null) { try { await (await prefs()).set({ key, value }); } catch { /* keep localStorage */ } }
      return value;
    },
    async setItem(key, value) {
      try { ls()?.setItem(key, value); } catch { /* full or unavailable */ }
      try { await (await prefs()).set({ key, value }); } catch { /* keep localStorage */ }
    },
    async removeItem(key) {
      try { ls()?.removeItem(key); } catch { /* ignore */ }
      try { await (await prefs()).remove({ key }); } catch { /* ignore */ }
    },
  };
}

/** The Android app's session storage: Capacitor Preferences plus localStorage. */
export const nativeAuthStorage = (): AuthStorage =>
  dualAuthStorage(() => import("@capacitor/preferences").then((m) => m.Preferences as unknown as KeyValue));
