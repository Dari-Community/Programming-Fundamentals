// Moods and their animation clips. A character GLB (public/3d/<who>.glb) holds several variations of each mood,
// named <mood>_<n>: cheer_1, cheer_2, cheer_3, sad_1, ... A stage asks for a MOOD; this picks one of its clips at
// random, never the same clip twice in a row for one character, and falls back to a related mood, then to idle.
// Pure (no three.js), so it is cheap to import and easy to test.
import type { LiveState } from "../mascot";

/** Moods a stage can ask for. Any other name works too when the GLB has clips for it. */
export type Mood =
  | "idle" | "cheer" | "dance" | "celebrate" | "wave" | "sad" | "think" | "surprised" | "proud" | "sleepy"
  | "jump" | "laugh" | "talk" | "curious" | "shy" | "nod" | "oops"
  | (string & {});

/** The moods to try, in order, when a character has no clip for the one asked for (idle is always last). */
export const RELATED: Readonly<Record<string, readonly string[]>> = {
  cheer: ["celebrate", "jump", "proud", "laugh", "dance"],
  celebrate: ["dance", "cheer", "jump", "proud", "laugh"],
  dance: ["celebrate", "cheer", "jump"],
  jump: ["cheer", "celebrate", "dance"],
  proud: ["cheer", "celebrate", "nod"],
  laugh: ["cheer", "celebrate"],
  wave: ["talk", "nod", "cheer"],
  talk: ["nod", "wave", "think"],
  nod: ["talk", "proud"],
  sad: ["oops", "shy", "think"],
  oops: ["sad", "surprised", "shy"],
  shy: ["sad", "think"],
  think: ["curious", "talk"],
  curious: ["think", "surprised"],
  surprised: ["curious", "oops", "think"],
  sleepy: ["idle"],
  idle: [],
};

/** The mood a clip belongs to: "cheer_2" -> "cheer", "Dance_10" -> "dance", "wave" -> "wave". */
export function moodOfClip(name: string): string {
  const m = /^(.*?)[_\-. ]?(\d+)$/.exec(name.trim());
  return (m && m[1] ? m[1] : name.trim()).toLowerCase().replace(/[_\-. ]+$/, "");
}

/** Clip names grouped by mood, in the order the GLB lists them. */
export function groupClips(names: readonly string[]): Map<string, string[]> {
  const g = new Map<string, string[]>();
  for (const n of names) {
    const k = moodOfClip(n);
    if (!k) continue;
    const list = g.get(k);
    if (list) list.push(n); else g.set(k, [n]);
  }
  return g;
}

/** The moods to look through for `mood`: itself, its related moods, then idle (no repeats). */
export function moodChain(mood: string): string[] {
  const m = mood.toLowerCase();
  return [...new Set([m, ...(RELATED[m] ?? []), "idle"])];
}

/**
 * Picks a clip for `mood` from `names`. Never returns `last` while any other clip in the chain fits;
 * returns `last` only when it is the one clip there is. Null when the GLB has no clip for the chain at all.
 */
export function pickClip(names: readonly string[], mood: string, last: string | null = null, rand: () => number = Math.random): { clip: string; mood: string } | null {
  const groups = groupClips(names);
  let only: { clip: string; mood: string } | null = null;
  for (const m of moodChain(mood)) {
    const list = groups.get(m);
    if (!list?.length) continue;
    const fresh = list.filter((c) => c !== last);
    if (fresh.length) return { clip: fresh[Math.min(fresh.length - 1, Math.floor(rand() * fresh.length))], mood: m };
    only ??= { clip: list[0], mood: m };
  }
  return only;
}

const lastClip = new Map<string, string>();

/** pickClip with a memory per character, so the same character never plays one clip twice in a row. */
export function nextClip(who: string, names: readonly string[], mood: string, rand: () => number = Math.random) {
  const p = pickClip(names, mood, lastClip.get(who) ?? null, rand);
  if (p) lastClip.set(who, p.clip);
  return p;
}
export const resetClipMemory = () => lastClip.clear();

/** The SVG character's state for a mood, used until the character's GLB exists (or without WebGL). */
export function fallbackState(mood: string): LiveState {
  switch (mood.toLowerCase()) {
    case "dance": case "celebrate": case "laugh": return "complete";
    case "cheer": case "proud": case "nod": return "correct";
    case "jump": return "streak";
    case "wave": return "wave";
    case "sad": case "oops": case "shy": return "wrong";
    case "think": return "think";
    case "curious": case "surprised": return "curious";
    case "sleepy": return "sleepy";
    case "talk": return "talk";
    default: return "idle";
  }
}
