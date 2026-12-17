// Lessons ready without internet. While online, the next lessons on the learner's path (with the pictures and sounds
// they use) are saved on the device, so they still open after the connection drops, even if the browser has thrown
// away its cache. In the Android app every lesson already ships inside the APK; the saved copy is the second safety net.
import { create } from "zustand";
import type { CourseId, Lang, Lesson, UnitFile } from "../content/schema";
import type { Course } from "../content";
import { pathItems, doneChecker, currentItemId, type PathItem } from "./path";
import { isNative } from "./platform";

/** At least this many lessons ahead are kept ready offline (reviews and exams between them come along). */
export const OFFLINE_LESSONS = 6;
/** Never more than this many path items in one saved copy. */
export const OFFLINE_MAX_ITEMS = 14;
/** And never more than this much stored text (cheap phones have little free space). */
export const OFFLINE_MAX_BYTES = 1_500_000;

/**
 * The path items to keep ready offline: from the learner's current item onward, until OFFLINE_LESSONS lessons are
 * included (or OFFLINE_MAX_ITEMS items, or the end of the course). Jump exams are not on the path.
 */
export function upcomingItems(items: PathItem[], done: (id: string) => boolean, lessons = OFFLINE_LESSONS, max = OFFLINE_MAX_ITEMS): PathItem[] {
  const cur = currentItemId(items, done);
  const start = cur ? items.findIndex((it) => it.id === cur) : items.length;
  const out: PathItem[] = [];
  let n = 0;
  for (let i = start; i < items.length && out.length < max && n < lessons; i++) {
    const it = items[i];
    if (done(it.id)) continue;
    out.push(it);
    if (it.kind === "lesson") n++;
  }
  return out;
}

/** What one saved copy holds: the lessons and unit files those items need, ready to play. */
export interface OfflinePack { course: CourseId; lang: Lang; savedAt: number; items: string[]; lessons: Record<string, Lesson>; unitFiles: Record<string, UnitFile>; more?: Course["more"] }

/** Build the saved copy for a loaded course and the learner's completed list. */
export function buildPack(course: Course, lang: Lang, completed: Iterable<string>, now = Date.now()): OfflinePack {
  const items = pathItems(course);
  const up = upcomingItems(items, doneChecker(items, completed));
  const lessons: Record<string, Lesson> = {}, unitFiles: Record<string, UnitFile> = {}, more: NonNullable<Course["more"]> = {};
  for (const it of up) {
    // Lessons and exams of harder units also use the unit's sentence and paragraph material.
    const extra = course.more?.[course.units[it.unit]?.id ?? ""];
    if (extra) more[course.units[it.unit].id] = extra;
    if (it.kind === "lesson" && course.lessons[it.id]) lessons[it.id] = course.lessons[it.id];
    // Reviews and exams draw on the chapter's lessons and its unit file.
    if (it.kind !== "lesson") {
      for (const u of (it.kind === "exam" && it.units) || [it.unit]) {
        const ch = course.units[u];
        if (!ch) continue;
        if (course.unitFiles[ch.id]) unitFiles[ch.id] = course.unitFiles[ch.id];
        if (course.more?.[ch.id]) more[ch.id] = course.more[ch.id];
        for (const l of ch.lessons) if (course.lessons[l]) lessons[l] = course.lessons[l];
      }
    }
  }
  return { course: course.id, lang, savedAt: now, items: up.map((it) => it.id), lessons, unitFiles, more };
}

/** Drop items from the end until the saved copy fits in `maxBytes` (always keeps the first item). */
export function trimPack(p: OfflinePack, maxBytes = OFFLINE_MAX_BYTES): OfflinePack {
  const size = (x: OfflinePack) => JSON.stringify(x).length;
  let out = p;
  while (out.items.length > 1 && size(out) > maxBytes) {
    const items = out.items.slice(0, -1);
    const keep = new Set(items);
    const lessons = Object.fromEntries(Object.entries(out.lessons).filter(([id]) => keep.has(id) || items.some((i) => !out.lessons[i])));
    out = { ...out, items, lessons };
  }
  return out;
}

/** Pictures and sounds a saved copy needs (fetched once so the caches hold them). */
export function packAssets(images: string[], sounds: string[]): string[] {
  return [...new Set([...images, ...sounds])];
}

// ---------- storage (IndexedDB; quietly does nothing where it is missing, e.g. in tests) ----------
const DB = "barfi-offline", STORE = "packs";
function open(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
}
async function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  const db = await open();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const r = run(db.transaction(STORE, mode).objectStore(STORE));
      r.onsuccess = () => resolve(r.result ?? null);
      r.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
}
const key = (c: CourseId, l: Lang) => `${c}:${l}`;
export const savePack = (p: OfflinePack) => tx("readwrite", (s) => s.put(p, key(p.course, p.lang)));
export const readPack = (c: CourseId, l: Lang) => tx<OfflinePack>("readonly", (s) => s.get(key(c, l)) as IDBRequest<OfflinePack>);

/** Which items are ready offline right now (for the small badge on the path). */
export const useOffline = create<{ course: string; items: string[] }>(() => ({ course: "", items: [] }));

let running = false;
/** Save the next lessons of this course for offline use (only while online; cheap to call often). */
export async function prepareOffline(courseId: CourseId, lang: Lang, completed: readonly string[], online = true): Promise<OfflinePack | null> {
  if (running) return null;
  running = true;
  try {
    if (!online) {
      const saved = await readPack(courseId, lang);
      if (saved) useOffline.setState({ course: key(courseId, lang), items: saved.items });
      return saved;
    }
    const { loadCourse, characters } = await import("../content");
    const course = await loadCourse(courseId, lang);
    const pack = trimPack(buildPack(course, lang, completed));
    await savePack(pack);
    useOffline.setState({ course: key(courseId, lang), items: pack.items });
    // Warm the website's caches with the guide pictures and the lesson sounds (the service worker keeps them).
    // Not in the Android app (they ship in the APK) and not when the phone asks to save data.
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (isNative() || conn?.saveData) return pack;
    const { SOUND_FILES, SFX_VERSION } = await import("./sound");
    const base = import.meta.env.BASE_URL;
    const images = [characters.mascot.images.wave, characters.mascot.images.celebrate, characters.mascot.images.think, ...characters.guides.map((g) => g.image)]
      .map((f) => `${base}img/${f}`);
    const sounds = SOUND_FILES.map((f) => `${base}sfx/${f}.mp3?v=${SFX_VERSION}`);
    // One at a time: no burst of parallel downloads (or memory) on slow phones.
    for (const u of packAssets(images, sounds)) await fetch(u).then((r) => r.arrayBuffer()).catch(() => null);
    return pack;
  } catch { return null; } finally { running = false; }
}

/** A course rebuilt from the saved copy when its lesson file cannot load (offline, browser cache cleared). */
export async function offlineCourse(outline: Omit<Course, "lessons" | "unitFiles">, courseId: CourseId, lang: Lang): Promise<Course | null> {
  const p = await readPack(courseId, lang);
  if (!p || !Object.keys(p.lessons).length) return null;
  return { ...outline, lessons: p.lessons, unitFiles: p.unitFiles, more: p.more ?? {}, lang };
}
