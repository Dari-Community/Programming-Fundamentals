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

/** How long one call to the app's storage may take before localStorage is used instead (Supabase waits on it at start). */
export const PREFS_WAIT = 1500;

/** Settles like `p`, or rejects after `ms`: a storage call that never answers must never hold up the app's start. */
function within<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("storage timeout")), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

/** Session storage that writes to both stores and reads the app's own first. Never throws, never hangs. */
export function dualAuthStorage(prefs: () => Promise<KeyValue>, local: () => Local | undefined = () => globalThis.localStorage, wait = PREFS_WAIT): AuthStorage {
  const ls = () => { try { return local(); } catch { return undefined; } };
  const kv = <T>(use: (s: KeyValue) => Promise<T>) => within(Promise.resolve().then(prefs).then(use), wait);
  return {
    async getItem(key) {
      try {
        const { value } = await kv((s) => s.get({ key }));
        if (value != null) return value;
      } catch { /* fall back below */ }
      let value: string | null = null;
      try { value = ls()?.getItem(key) ?? null; } catch { /* none */ }
      // A session saved before 0.11.2 lives only in localStorage: keep a copy in the app's storage from now on.
      if (value != null) { try { await kv((s) => s.set({ key, value: value! })); } catch { /* keep localStorage */ } }
      return value;
    },
    async setItem(key, value) {
      try { ls()?.setItem(key, value); } catch { /* full or unavailable */ }
      try { await kv((s) => s.set({ key, value })); } catch { /* keep localStorage */ }
    },
    async removeItem(key) {
      try { ls()?.removeItem(key); } catch { /* ignore */ }
      try { await kv((s) => s.remove({ key })); } catch { /* ignore */ }
    },
  };
}

/**
 * The plugin, wrapped in a plain object. A Capacitor plugin is a Proxy that answers every property, `then` included,
 * so it must never be what a promise or an async function resolves with: the promise would call `Preferences.then()`
 * on the native side, which never answers, and the app would wait forever on its loading screen.
 */
export function plainKeyValue(plugin: KeyValue): KeyValue {
  return { get: (o) => plugin.get(o), set: (o) => plugin.set(o), remove: (o) => plugin.remove(o) };
}

/** The Android app's session storage: Capacitor Preferences plus localStorage. */
export const nativeAuthStorage = (): AuthStorage =>
  dualAuthStorage(() => import("@capacitor/preferences").then((m) => plainKeyValue(m.Preferences as unknown as KeyValue)));
