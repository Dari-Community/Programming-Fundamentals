// Expressive faces for the 3D characters: each clip has a face timeline (open-mouth grins, laughs, smiles, blinks,
// a sad face, surprise) and confetti events, shared by every character (faceTimelines.json, made by
// art3d/pipeline/face/timelines.py). A face is a full copy of the body's base-colour texture with only the face
// texels changed, so a swap is just `material.map = texture`: same shader, no recompile.
// Pure (no three.js): cheap to import and test. faceController.ts does the texture swaps inside the 3D chunk.
import timelines from "./faceTimelines.json";
import { modelName } from "./support";

export type FaceName = "neutral" | "smile" | "smile_blink" | "grin" | "grin_blink" | "laugh" | "blink" | "sad" | "sad_blink" | "surprised";
export interface FaceKey { t: number; face: string }
export interface ClipEvent { t: number; type: string; once?: boolean }
export interface Timelines { base: string; faces_list: string[]; faces: Record<string, FaceKey[]>; events: Record<string, ClipEvent[]> }
export const TIMELINES = timelines as Timelines;

/** One character's faces (public/3d/faces/<model>-face-<face>.jpg) and, optionally, its own timelines and a
 *  flattened normal map (the GLB's normal map with the original face relief smoothed out, so the old eyes and lip
 *  line don't ghost under the other expressions; set once as material.normalMap). */
export interface FaceSet { files?: Record<string, string>; faces?: Record<string, FaceKey[]>; events?: Record<string, ClipEvent[]>; normalMap?: string }

// faceSets/<model>.json: copied from art3d/faces/<model>-faces.json when a character's faces land. A character with
// no file here still plays its clips and confetti; it keeps the face its GLB was made with.
const files = import.meta.glob<FaceSet>("./faceSets/*.json", { eager: true, import: "default" });
export const FACE_SETS: ReadonlyMap<string, FaceSet> = new Map(Object.entries(files).map(([k, v]) => [k.replace(/^.*\/|\.json$/g, ""), v]));
export const faceSetFor = (who: string) => FACE_SETS.get(modelName(who)) ?? null;
export const hasFaces = (who: string) => FACE_SETS.has(modelName(who));

/** The timelines a character plays: its own when its face set has them, else the shared ones. */
export function timelinesFor(who: string): Timelines {
  const s = faceSetFor(who);
  return s?.faces ? { ...TIMELINES, faces: { ...TIMELINES.faces, ...s.faces }, events: { ...TIMELINES.events, ...(s.events ?? {}) } } : TIMELINES;
}

/** The face a clip's timeline holds at clip time t (null when the clip has no timeline). */
export function faceAt(clip: string, t: number, tl: Timelines = TIMELINES): string | null {
  const keys = tl.faces[clip];
  if (!keys?.length) return null;
  let f = keys[0].face;
  for (const k of keys) { if (k.t <= t + 1e-4) f = k.face; else break; }
  return f;
}

/**
 * Events (confetti) a clip crosses between two times of one play-through. `prev` < 0 means the clip just started.
 * When the clip loops (t < prev) events fire again, except `once` events, which `firedOnce` remembers per play().
 */
export function eventsBetween(clip: string, prev: number, t: number, firedOnce: Set<number>, tl: Timelines = TIMELINES): ClipEvent[] {
  const evs = tl.events[clip];
  if (!evs?.length) return [];
  const out: ClipEvent[] = [];
  const looped = prev >= 0 && t < prev;
  evs.forEach((e, i) => {
    if (e.once && firedOnce.has(i)) return;
    const hit = looped ? e.t > prev || e.t <= t + 1e-4 : e.t > prev && e.t <= t + 1e-4;
    if (hit) { out.push(e); if (e.once) firedOnce.add(i); }
  });
  return out;
}

