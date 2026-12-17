// "A new Barfi is here": the Android app compares its own versionCode with public.app_release
// (supabase/migrations/0007_app_release.sql) on start and on resume, at most every 6 hours, and asks the learner to
// update. Below min_code the question cannot be dismissed. Fails silently offline; the website is always current.
import { create } from "zustand";

export const CHECK_EVERY_MS = 6 * 60 * 60 * 1000;
/** After "Later", the same version is not asked about again for this long. */
export const LATER_MS = 24 * 60 * 60 * 1000;

export interface AppRelease { latest_version: string; latest_code: number; min_code: number; store_url: string; notes_fa: string; notes_ps: string; notes_en: string }
export type UpdateNeed = "none" | "optional" | "required";

/** What the installed build needs: nothing, a dismissible prompt, or a forced update. */
export function updateNeed(installedCode: number, r: Pick<AppRelease, "latest_code" | "min_code"> | null): UpdateNeed {
  if (!r || !Number.isFinite(installedCode) || installedCode <= 0) return "none";
  if (installedCode < (r.min_code ?? 0)) return "required";
  if (installedCode < r.latest_code) return "optional";
  return "none";
}

/** Should the optional prompt show now, given when "Later" was last pressed for which version? */
export const laterAllows = (later: { code: number; at: number } | null, latestCode: number, now = Date.now()) =>
  !later || later.code !== latestCode || now - later.at >= LATER_MS;

/** The store page in the learner's language (MyAppKhana uses /fa/, /ps/ and /en/ in its paths). */
export function storeUrlFor(url: string, lang: string): string {
  const l = lang === "ps" ? "ps" : lang === "en" ? "en" : "fa";
  return url.replace(/^(https:\/\/myappkhana\.com)\/(fa|ps|en)\//, `$1/${l}/`);
}

export const useUpdate = create<{ need: UpdateNeed; release: AppRelease | null }>(() => ({ need: "none", release: null }));

const CHECKED = "barfi-update-checked";
const LATER = "barfi-update-later";
const readJSON = <T,>(k: string): T | null => { try { return JSON.parse(localStorage.getItem(k) ?? "null") as T; } catch { return null; } };

/** Check now unless checked in the last 6 hours (a forced update is re-checked every time). */
export async function checkForUpdate(force = false): Promise<void> {
  try {
    const { isNative } = await import("./platform");
    if (!isNative()) return;
    const now = Date.now();
    const last = Number(localStorage.getItem(CHECKED) ?? 0);
    if (!force && useUpdate.getState().need !== "required" && now - last < CHECK_EVERY_MS) return;
    const [{ App }, { getSupabase }] = await Promise.all([import("@capacitor/app"), import("./supabase")]);
    const sb = await getSupabase();
    if (!sb) return;
    const [info, res] = await Promise.all([App.getInfo(), sb.from("app_release").select("latest_version,latest_code,min_code,store_url,notes_fa,notes_ps,notes_en").eq("platform", "android").maybeSingle()]);
    if (res.error || !res.data) return;
    localStorage.setItem(CHECKED, String(now));
    const release = res.data as AppRelease;
    const need = updateNeed(Number(info.build), release);
    if (need === "optional" && !laterAllows(readJSON(LATER), release.latest_code, now)) return useUpdate.setState({ need: "none", release });
    useUpdate.setState({ need, release });
  } catch { /* offline or no table: try again later */ }
}

export function updateLater() {
  const r = useUpdate.getState().release;
  if (useUpdate.getState().need === "required") return;
  if (r) try { localStorage.setItem(LATER, JSON.stringify({ code: r.latest_code, at: Date.now() })); } catch { /* private mode */ }
  useUpdate.setState({ need: "none" });
}
