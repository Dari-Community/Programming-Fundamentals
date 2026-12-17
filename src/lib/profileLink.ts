// A learner's public profile link: the public site with ?u=<id>. Opening it shows that learner's profile
// (App.tsx reads the parameter), so a shared profile works the same in a browser, the installed app and the Android app.
import { isNative, PUBLIC_SITE } from "./platform";

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function profileLink(id: string, native = isNative()): string {
  const base = native || typeof window === "undefined" ? PUBLIC_SITE : `${window.location.origin}${import.meta.env.BASE_URL}`;
  return `${base}?u=${encodeURIComponent(id)}`;
}

/** The learner id in a shared profile link, or null. */
export function sharedProfileId(search: string): string | null {
  const u = new URLSearchParams(search).get("u");
  return u && ID.test(u) ? u : null;
}
