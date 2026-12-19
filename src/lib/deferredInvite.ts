// Deferred invites: a friend opens an invite link (https://barfiaf.vercel.app/i/CODE), installs the Android app from it,
// and the app picks the invite up on its first launch with nothing to type. Android direct-APK installs carry no install
// referrer, so two free signals are used (supabase/migrations/0011_referral_links.sql):
//   1. the clipboard: tapping Download on the invite page copies a line with the invite link and a one-time token;
//   2. a pending claim: the invite page records the code with a hash of its IP address and a small device hint; the app,
//      from the same network within 72 hours, asks for claims from its IP and picks the one whose device hint matches.
// Either way the code becomes a pending invite (lib/invite.ts), accepted after sign-in with the usual server checks.
// The matching rules are pure functions here so they can be tested; the app wiring is runDeferredInvite().
import { parseInviteCode, isInviteCode } from "./invite";

/** How long a claim made by the invite page stays usable (the server uses the same window). */
export const CLAIM_TTL_MS = 72 * 3600 * 1000;
const TOKEN_RE = /^[0-9a-f]{32}$/;
export const isClaimToken = (s: unknown): s is string => typeof s === "string" && TOKEN_RE.test(s);

/** A small, non-identifying picture of the phone, compared between the invite page (browser) and the app (WebView). */
export interface DeviceHint { model?: string; os?: string; screen?: string; lang?: string; tz?: string }
export interface Claim { token: string; code: string; hint: DeviceHint; createdAt: string }

// ---------- the clipboard line ----------
/** What the invite page copies: readable to a person who pastes it, and carries the link and the token for the app. */
export const clipboardLine = (origin: string, code: string, token: string) => `Barfi · برفی ${code} ${origin}/i/${code}?t=${token}`;

/** The invite (and its token, when there) in a clipboard text: an invite link, ideally the line the invite page copied. */
export function inviteFromClipboard(text: string | null | undefined): { code: string; token: string | null } | null {
  if (!text || text.length > 2000) return null;
  const m = String(text).match(/https?:\/\/[^\s]+\/i\/[A-Za-z0-9-]{4,12}\/?(?:\?[^\s]*)?/);
  if (!m) return null;
  let code: string | null = null, token: string | null = null;
  try {
    const u = new URL(m[0]);
    code = parseInviteCode(u.pathname);
    const t = u.searchParams.get("t");
    token = isClaimToken(t) ? t : null;
  } catch { return null; }
  return code ? { code, token } : null;
}

// ---------- the device hint ----------
/** "Android 14; Pixel 8 Build/…" → model and major version. Reduced user agents ("Android 10; K") tell neither. */
export function parseAndroidUA(ua: string): { model?: string; os?: string } {
  const inside = ua.match(/\(([^)]*)\)/)?.[1];
  if (!inside) return {};
  const parts = inside.split(";").map((p) => p.trim());
  const i = parts.findIndex((p) => /^Android\s+\d+/i.test(p));
  if (i < 0) return {};
  const os = parts[i].match(/^Android\s+(\d+)/i)![1];
  const model = (parts[i + 1] ?? "").replace(/\s*Build\/.*$/i, "").trim();
  // Reduced user agents ("Android 10; K") freeze the version and hide the model; a locale ("en-us") is not a model.
  if (!model || model === "K" || /^wv$/i.test(model) || /^[a-z]{2}[-_][a-z]{2}$/i.test(model)) return {};
  return { model: normModel(model), os };
}
const normModel = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().slice(0, 64);

/** Screen as "short x long @ ratio": the same phone reads the same in its browser and in the app. */
export function screenKey(w: number, h: number, dpr: number): string | undefined {
  if (!(w > 0 && h > 0 && dpr > 0)) return undefined;
  const [a, b] = w < h ? [w, h] : [h, w];
  return `${Math.round(a)}x${Math.round(b)}@${Math.round(dpr * 100) / 100}`;
}

type UAData = { getHighEntropyValues?(hints: string[]): Promise<{ model?: string; platformVersion?: string }> };

/** This phone's hint: client hints where the browser gives them (model, Android version), else the user agent. */
export async function deviceHint(nav: Navigator = navigator, scr: Pick<Screen, "width" | "height"> = screen, dpr = globalThis.devicePixelRatio ?? 1): Promise<DeviceHint> {
  const h: DeviceHint = { ...parseAndroidUA(nav.userAgent ?? "") };
  try {
    const ch = await (nav as Navigator & { userAgentData?: UAData }).userAgentData?.getHighEntropyValues?.(["model", "platformVersion"]);
    if (ch?.model) h.model = normModel(ch.model);
    const major = ch?.platformVersion?.split(".")[0];
    if (major && /^\d+$/.test(major) && major !== "0") h.os = major;
  } catch { /* no client hints */ }
  const s = screenKey(scr.width, scr.height, dpr);
  if (s) h.screen = s;
  if (nav.language) h.lang = nav.language.slice(0, 16);
  try { const tz = Intl.DateTimeFormat().resolvedOptions().timeZone; if (tz) h.tz = tz.slice(0, 64); } catch { /* ignore */ }
  return h;
}

// ---------- matching a claim ----------
/**
 * How well a claim's hint fits this phone, or -1 when it cannot be this phone. A known field that differs rules it out;
 * a field one side does not know neither helps nor hurts. It needs at least the model or the screen to agree, so a
 * claim from someone else on the same network (shared mobile IP addresses are common) is not taken on the IP alone.
 */
export function scoreClaim(mine: DeviceHint, theirs: DeviceHint): number {
  let score = 0, strong = false;
  const cmp = (k: keyof DeviceHint, w: number, isStrong = false) => {
    const a = mine[k], b = theirs[k];
    if (!a || !b) return true;
    if (a !== b) return false;
    score += w; if (isStrong) strong = true;
    return true;
  };
  if (!cmp("model", 4, true) || !cmp("screen", 3, true) || !cmp("os", 1) || !cmp("tz", 1)) return -1;
  if (mine.lang && theirs.lang && mine.lang.slice(0, 2).toLowerCase() === theirs.lang.slice(0, 2).toLowerCase()) score += 1;
  return strong ? score : -1;
}

/**
 * The claim this phone most likely made: valid, unexpired, best score. None when nothing fits, or when two different
 * invite codes fit equally well (better no invite than the wrong friend's).
 */
export function pickClaim(mine: DeviceHint, claims: Claim[], now = Date.now()): Claim | null {
  let best: Claim | null = null, bestScore = -1, tie = false;
  const sorted = [...claims].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  for (const c of sorted) {
    const at = Date.parse(c.createdAt);
    if (!isClaimToken(c.token) || !isInviteCode(c.code) || !Number.isFinite(at) || now - at > CLAIM_TTL_MS || at - now > 5 * 60_000) continue;
    const s = scoreClaim(mine, c.hint ?? {});
    if (s < 0) continue;
    if (s > bestScore) { best = c; bestScore = s; tie = false; }
    else if (s === bestScore && best && best.code !== c.code) tie = true;
  }
  return tie ? null : best;
}

// ---------- first launch ----------
const CHECKED = "barfi-deferred-invite-checked";
export const deferredChecked = () => { try { return localStorage.getItem(CHECKED) === "1"; } catch { return true; } };
export const markDeferredChecked = () => { try { localStorage.setItem(CHECKED, "1"); } catch { /* ignore */ } };

export interface DeferredDeps {
  readClipboard(): Promise<string | null>;
  hint(): Promise<DeviceHint>;
  candidates(): Promise<Claim[]>;
  consume(token: string): Promise<string | null>;
  now?: number;
}

/**
 * Find the invite this install came from: the clipboard first, then a matching claim. Returns the code (and how it was
 * found) or null. Never throws. A claim is marked used so it cannot be picked up by another phone on the network.
 */
export async function findDeferredInvite(d: DeferredDeps): Promise<{ code: string; via: "clipboard" | "claim" } | null> {
  try {
    const clip = inviteFromClipboard(await d.readClipboard().catch(() => null));
    if (clip) {
      if (clip.token) await d.consume(clip.token).catch(() => null);
      return { code: clip.code, via: "clipboard" };
    }
    const claims = await d.candidates().catch(() => [] as Claim[]);
    if (!claims.length) return null;
    const pick = pickClaim(await d.hint(), claims, d.now ?? Date.now());
    if (!pick) return null;
    const code = await d.consume(pick.token).catch(() => null);
    // Used by another phone in the meantime: leave it.
    return code && isInviteCode(code) ? { code, via: "claim" } : null;
  } catch { return null; }
}

/**
 * Once per install, in the Android app: look for the invite and keep it as a pending invite (accepted after sign-in).
 * Skipped when the app already has progress (an update, not a new install) or an invite already arrived by link.
 */
export async function runDeferredInvite(): Promise<string | null> {
  if (deferredChecked()) return null;
  const invite = await import("./invite");
  const { useStore } = await import("../store");
  const s = useStore.getState();
  if (invite.pendingInvite() || s.completed.length > 0 || s.xp > 0) { markDeferredChecked(); return null; }
  const { getSupabase } = await import("./supabase");
  const sb = await getSupabase();
  let offline = false;
  const found = await findDeferredInvite({
    readClipboard: async () => {
      const { Clipboard } = await import("@capacitor/clipboard");
      const r = await Clipboard.read();
      return typeof r?.value === "string" ? r.value : null;
    },
    hint: () => deviceHint(),
    candidates: async () => {
      if (!sb) return [];
      const { data, error } = await sb.rpc("referral_link_candidates");
      if (error) { offline = true; return []; }
      if (!Array.isArray(data)) return [];
      return (data as { token: string; code: string; hint: DeviceHint | null; created_at: string }[])
        .map((r) => ({ token: r.token, code: r.code, hint: r.hint ?? {}, createdAt: r.created_at }));
    },
    consume: async (token) => {
      if (!sb) return null;
      const { data, error } = await sb.rpc("referral_link_consume", { p_token: token });
      return error || typeof data !== "string" ? null : data;
    },
  });
  // Could not reach the server (offline first launch): try again on the next launch.
  if (found || !offline) markDeferredChecked();
  if (!found) return null;
  invite.savePendingInvite(found.code);
  window.dispatchEvent(new Event("barfi:invite"));
  return found.code;
}
