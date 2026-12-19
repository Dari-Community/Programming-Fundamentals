// Cloud save: merge local and cloud progress on sign-in, then save every change (debounced) while online.
// Offline, progress keeps going on the device (lessons, streak, XP, quests, energy). When the connection comes back
// the cloud copy is merged in first (never blindly overwritten), runs finished offline are checked in again
// (lib/offlineQueue), and the result is saved.
import type { AuthError } from "@supabase/supabase-js";
import { useStore, syncedOf, SYNCED_KEYS, weekXp, noPaid, streakNow } from "../store";
import { pushGameData } from "./leaderboard";
import { authRedirect, getSupabase, useCloud } from "./supabase";
import { mergeProgress, parseProgress } from "./progress";
import { reconcile } from "./offlineQueue";
import { authParams, isNative, NATIVE_AUTH_BRIDGE } from "./platform";
import { isOnline } from "./net";

const SAVE_DELAY = 3000;
const RETRY_DELAY = 30000;
let started = false, userId: string | null = null, dirty = false, applying = false;
let timer: ReturnType<typeof setTimeout> | undefined;

const setStatus = (status: ReturnType<typeof useCloud.getState>["status"]) => useCloud.setState({ status });
const online = () => isOnline() && (typeof navigator === "undefined" || navigator.onLine !== false);
/** Back online or back in the foreground: merge with the cloud, then save (at most every RESYNC_GAP). */
const RESYNC_GAP = 20000;
let lastResync = 0;
function resync() {
  if (!userId || !online() || Date.now() - lastResync < RESYNC_GAP) return;
  lastResync = Date.now();
  void pullAndMerge();
}

/** Merges with the cloud now (pull to refresh on the home screen). Does nothing when signed out or offline. */
export async function syncNow() {
  if (!userId || !online()) return;
  lastResync = Date.now();
  await pullAndMerge();
}

export async function startSync() {
  if (started) return;
  started = true;
  const sb = await getSupabase();
  if (!sb) return useCloud.setState({ checked: true });
  sb.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY") useCloud.setState({ recovery: true });
    const u = session?.user ?? null;
    useCloud.setState({ user: u ? { id: u.id, email: u.email ?? "" } : null, checked: true });
    if (u && u.id !== userId) {
      userId = u.id;
      // Supabase asks not to await its own calls inside this callback.
      setTimeout(() => { void pullAndMerge(); void import("./pay").then((m) => m.refreshEntitlements()); }, 0);
    } else if (!u) {
      userId = null; dirty = false; clearTimeout(timer); setStatus("idle");
      useStore.getState().setPaid(noPaid()); // bought gems and Plus belong to the account, not the device
    }
  });
  useStore.subscribe((s, prev) => {
    if (applying || !userId) return;
    if (SYNCED_KEYS.some((k) => s[k] !== prev[k])) schedule();
  });
  // Never push straight away when the connection returns: another device may have saved meanwhile.
  window.addEventListener("online", () => { lastResync = 0; resync(); });
  window.addEventListener("barfi:resume", resync);
  window.addEventListener("offline", () => { if (userId) setStatus("offline"); });
}

function schedule(delay = SAVE_DELAY) {
  dirty = true;
  clearTimeout(timer);
  timer = setTimeout(() => void push(), delay);
}

/** Merge the cloud copy into this device, then save the result back. */
async function pullAndMerge() {
  const sb = await getSupabase(), id = userId;
  if (!sb || !id) return;
  if (!online()) { dirty = true; return setStatus("offline"); }
  setStatus("saving");
  const { data, error } = await sb.from("progress").select("data").eq("user_id", id).maybeSingle();
  if (error) { console.warn("Barfi cloud: could not read progress", error.message); setStatus("error"); return schedule(RETRY_DELAY); }
  if (id !== userId) return;
  const local = syncedOf(useStore.getState());
  let merged = local;
  if (data?.data) {
    try { merged = mergeProgress(local, parseProgress(data.data)); }
    catch { console.warn("Barfi cloud: ignoring a cloud copy that is not valid progress"); }
  }
  // Runs finished on this device that the cloud has not seen yet must survive the merge.
  merged = reconcile(merged, useStore.getState().pendingRuns ?? []);
  applying = true;
  try { useStore.getState().applyProgress(merged); } finally { applying = false; }
  await push();
}

async function push() {
  clearTimeout(timer);
  const sb = await getSupabase(), id = userId;
  if (!sb || !id) return;
  if (!online()) { dirty = true; return setStatus("offline"); }
  dirty = false;
  setStatus("saving");
  const savedAt = Date.now();
  const { error } = await sb.from("progress").upsert({ user_id: id, data: syncedOf(useStore.getState()), updated_at: new Date(savedAt).toISOString() });
  if (error) { console.warn("Barfi cloud: could not save progress", error.message); setStatus(online() ? "error" : "offline"); return schedule(RETRY_DELAY); }
  useStore.getState().markSynced(savedAt);
  if (!dirty) setStatus("saved");
  // The public profile first, then feed posts waiting on this device (both optional).
  void pushLeague().finally(() => import("./social").then((m) => m.flushFeed()).catch(() => {}));
}

// Public profile and weekly XP for leagues: sent with the progress save, only when something they show changed.
let leagueSig = "";
async function pushLeague() {
  const s = useStore.getState();
  const sig = JSON.stringify([weekXp(s), s.xp, s.profile?.name, s.profile?.avatar, streakNow(s)]);
  if (sig === leagueSig) return;
  try {
    const r = await pushGameData();
    if (r.ok) leagueSig = sig;
    else if (r.notReady) leagueSig = sig; // tables not created yet: do not retry on every save
  } catch { /* leagues are optional; progress is already saved */ }
}

export type AuthProblem = "invalid" | "unconfirmed" | "weak" | "exists" | "rate" | "network" | "other";
function problem(e: AuthError | Error): AuthProblem {
  const code = (e as AuthError).code ?? "", msg = e.message.toLowerCase();
  if (code === "invalid_credentials" || msg.includes("invalid login")) return "invalid";
  if (code === "email_not_confirmed") return "unconfirmed";
  if (code === "weak_password" || msg.includes("password should")) return "weak";
  if (code === "user_already_exists" || code === "email_exists") return "exists";
  if (code.startsWith("over_") || (e as AuthError).status === 429) return "rate";
  if (!online() || msg.includes("fetch") || msg.includes("network")) return "network";
  return "other";
}
type Result<T = object> = ({ ok: true } & T) | { ok: false; problem: AuthProblem };
const fail = (e: AuthError | Error): { ok: false; problem: AuthProblem } => ({ ok: false, problem: problem(e) });

async function client() {
  const sb = await getSupabase();
  if (!sb) throw new Error("cloud disabled");
  return sb;
}

export async function signIn(email: string, password: string): Promise<Result> {
  try {
    const { error } = await (await client()).auth.signInWithPassword({ email, password });
    return error ? fail(error) : { ok: true };
  } catch (e) { return fail(e as Error); }
}

/** Create an account. When the project asks for email confirmation there is no session yet: `confirm` is true. */
export async function signUp(email: string, password: string): Promise<Result<{ confirm: boolean }>> {
  try {
    const { data, error } = await (await client()).auth.signUp({ email, password, options: { emailRedirectTo: authRedirect() } });
    if (error) return fail(error);
    // An existing, confirmed address comes back with no identities (Supabase hides that the account exists).
    if (data.user && data.user.identities?.length === 0) return { ok: false, problem: "exists" };
    return { ok: true, confirm: !data.session };
  } catch (e) { return fail(e as Error); }
}

/**
 * Sign in (or sign up) with Google. On the website the browser leaves for Google and comes back to the app, already
 * signed in. In the app Google opens in a browser tab and returns to https://barfiaf.vercel.app/auth/app, which opens
 * af.barfi.app://login-callback (the tab cannot be sent to the app's scheme directly).
 */
export async function signInWithGoogle(): Promise<Result> {
  try {
    if (isNative()) {
      const { data, error } = await (await client()).auth.signInWithOAuth({ provider: "google", options: { redirectTo: NATIVE_AUTH_BRIDGE, skipBrowserRedirect: true } });
      if (error) return fail(error);
      if (!data?.url) return { ok: false, problem: "other" };
      // A Custom Tab of a browser that has them (Chrome on most phones), so a default browser without Custom Tabs
      // (Mi Browser on Xiaomi) does not take the sign-in out of the app into a full browser.
      const { openAuthTab } = await import("./authTab");
      if (await openAuthTab(data.url, "#3b78c2")) return { ok: true };
      const { Browser } = await import("@capacitor/browser");
      await Browser.open({ url: data.url, presentationStyle: "popover", toolbarColor: "#3b78c2" });
      return { ok: true };
    }
    const { error } = await (await client()).auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin + import.meta.env.BASE_URL } });
    return error ? fail(error) : { ok: true };
  } catch (e) { return fail(e as Error); }
}

/** Codes already traded: the same result can arrive twice (App Link and the bridge page, or launch URL and resume). */
const usedCodes = new Set<string>();

/**
 * The Android app was opened by the sign-in result, either af.barfi.app://login-callback?… or the verified App Link
 * https://barfiaf.vercel.app/auth/app/?…: trade its code (or tokens) for a session and close the browser tab.
 */
export async function finishNativeSignIn(link: string): Promise<boolean> {
  // The result is in hand: close the sign-in tab right away (also when it carries an error).
  void import("@capacitor/browser").then(({ Browser }) => Browser.close()).catch(() => {});
  const params = authParams(link);
  const code = params.get("code"), access = params.get("access_token"), refresh = params.get("refresh_token");
  if (code && usedCodes.has(code)) return true;
  const sb = await getSupabase();
  if (!sb) return false;
  try {
    if (code) { usedCodes.add(code); const { error } = await sb.auth.exchangeCodeForSession(code); if (error) { usedCodes.delete(code); throw error; } }
    else if (access && refresh) { const { error } = await sb.auth.setSession({ access_token: access, refresh_token: refresh }); if (error) throw error; }
    else return false;
    return true;
  } catch (e) {
    console.warn("Barfi cloud: Google sign-in did not finish", (e as Error).message);
    return false;
  }
}

export async function sendPasswordReset(email: string): Promise<Result> {
  try {
    const { error } = await (await client()).auth.resetPasswordForEmail(email, { redirectTo: authRedirect() });
    return error ? fail(error) : { ok: true };
  } catch (e) { return fail(e as Error); }
}

export async function setNewPassword(password: string): Promise<Result> {
  try {
    const { error } = await (await client()).auth.updateUser({ password });
    if (error) return fail(error);
    useCloud.setState({ recovery: false });
    return { ok: true };
  } catch (e) { return fail(e as Error); }
}

/** Sign out after saving anything still waiting; progress stays on this device. */
export async function signOut() {
  if (dirty && userId) await push();
  await (await client()).auth.signOut();
}
