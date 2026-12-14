import type { CourseId, CourseMeta, Lang, Lesson, UnitFile, Characters } from "./schema";
import charactersJson from "../../content/characters.json";
import demoStringsJson from "../../content/demo-strings.json";

// All content is bundled at build time, so every lesson works offline once the app is installed.
const courseFiles = import.meta.glob<CourseMeta>("../../content/courses/*/course.json", { eager: true, import: "default" });
const lessonFiles = import.meta.glob<Lesson>("../../content/courses/*/lessons/*/*.json", { eager: true, import: "default" });
const unitFiles = import.meta.glob<UnitFile>("../../content/courses/*/units/*/*.json", { eager: true, import: "default" });

export interface Unit { id: string; title: string; description: string; lessons: string[] }
export interface Course {
  id: CourseId; name: string; speech?: string;
  units: Unit[];
  lessons: Record<string, Lesson>;
  unitFiles: Record<string, UnitFile>;
}

const key = (p: string) => p.split("/").slice(-4); // [course, kind, id, lang.json]

function build(meta: CourseMeta, lang: Lang): Course {
  const lessons: Record<string, Lesson> = {};
  const units: Record<string, UnitFile> = {};
  for (const [p, l] of Object.entries(lessonFiles)) {
    const [c, , id, file] = key(p);
    if (c === meta.id && file === `${lang}.json`) lessons[id] = l;
  }
  for (const [p, u] of Object.entries(unitFiles)) {
    const [c, , id, file] = key(p);
    if (c === meta.id && file === `${lang}.json`) units[id] = u;
  }
  return {
    id: meta.id, name: meta.name[lang], speech: meta.speech,
    units: meta.units.map((u) => ({ id: u.id, title: u.title[lang], description: u.description[lang], lessons: u.lessons })),
    lessons, unitFiles: units,
  };
}

const metas = Object.values(courseFiles);
const cache = new Map<string, Course>();
export function getCourse(id: CourseId, lang: Lang): Course {
  const k = `${id}:${lang}`;
  if (!cache.has(k)) {
    const meta = metas.find((m) => m.id === id);
    if (!meta) throw new Error(`Unknown course ${id}`);
    cache.set(k, build(meta, lang));
  }
  return cache.get(k)!;
}

export const COURSE_IDS: CourseId[] = ["code", "en", "dsa"];
export const characters = charactersJson as Characters;
export const demoStrings = demoStringsJson as Record<Lang, Record<string, string>>;
export const img = (file: string) => `${import.meta.env.BASE_URL}img/${file}`;
