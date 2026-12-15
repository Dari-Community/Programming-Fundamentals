import type { CourseId, CourseMeta, Lang, Lesson, UnitFile, Characters } from "./schema";
import type { Pack } from "./packs/collect";
import charactersJson from "../../content/characters.json";
import demoStringsJson from "../../content/demo-strings.json";

// Course outlines (course.json) are small and bundled with the app. Lessons and unit files load per
// course and language as separate chunks; the service worker precaches every chunk, so all lessons
// still work offline once the app is installed.
const courseFiles = import.meta.glob<CourseMeta>("../../content/courses/*/course.json", { eager: true, import: "default" });
const packFiles = import.meta.glob<Pack>("./packs/*-*.ts", { import: "default" });

export interface Unit { id: string; title: string; description: string; lessons: string[] }
/** One big unit on the path: one or more chapters (units) shown together. */
export interface UnitGroup { id: string; title: string; description: string; units: number[] }
export interface CourseOutline { id: CourseId; name: string; speech?: string; units: Unit[]; groups: UnitGroup[] }
export interface Course extends CourseOutline {
  lessons: Record<string, Lesson>;
  unitFiles: Record<string, UnitFile>;
}

const metas = Object.values(courseFiles);
const outlines = new Map<string, CourseOutline>();
export function getOutline(id: CourseId, lang: Lang): CourseOutline {
  const k = `${id}:${lang}`;
  if (!outlines.has(k)) {
    const meta = metas.find((m) => m.id === id);
    if (!meta) throw new Error(`Unknown course ${id}`);
    outlines.set(k, {
      id: meta.id, name: meta.name[lang], speech: meta.speech,
      units: meta.units.map((u) => ({ id: u.id, title: u.title[lang], description: u.description[lang], lessons: u.lessons })),
      groups: meta.groups
        ? meta.groups.map((g) => ({ id: g.id, title: g.title[lang], description: g.description[lang], units: g.units.map((id) => meta.units.findIndex((u) => u.id === id)) }))
        : meta.units.map((u, i) => ({ id: u.id, title: u.title[lang], description: u.description[lang], units: [i] })),
    });
  }
  return outlines.get(k)!;
}

const cache = new Map<string, Course>();
const pending = new Map<string, Promise<Course>>();

/** The course if it is already loaded, otherwise undefined (call loadCourse). */
export const peekCourse = (id: CourseId, lang: Lang): Course | undefined => cache.get(`${id}:${lang}`);

export function loadCourse(id: CourseId, lang: Lang): Promise<Course> {
  const k = `${id}:${lang}`;
  const hit = cache.get(k);
  if (hit) return Promise.resolve(hit);
  if (!pending.has(k)) {
    const load = packFiles[`./packs/${id}-${lang}.ts`];
    if (!load) return Promise.reject(new Error(`Unknown course ${k}`));
    pending.set(k, load().then((pack) => {
      const course: Course = { ...getOutline(id, lang), ...pack };
      cache.set(k, course);
      return course;
    }).finally(() => pending.delete(k)));
  }
  return pending.get(k)!;
}

export const COURSE_IDS: CourseId[] = ["code", "en"];
/** The big unit (group) a chapter belongs to. */
export const groupOf = (course: CourseOutline, unit: number) => Math.max(0, course.groups.findIndex((g) => g.units.includes(unit)));
export const characters = charactersJson as Characters;
export const demoStrings = demoStringsJson as Record<Lang, Record<string, string>>;
export const img = (file: string) => `${import.meta.env.BASE_URL}img/${file}`;
