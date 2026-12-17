import type { Lang, Lesson, UnitFile, UnitMore, UnitMoreText } from "../schema";

export interface Pack { lang?: Lang; lessons: Record<string, Lesson>; unitFiles: Record<string, UnitFile>; more?: Record<string, UnitMoreText> }

// Turn glob results (path → JSON) into lessons and unit files keyed by their folder name.
const byFolder = <T,>(files: Record<string, T>) => Object.fromEntries(Object.entries(files).map(([p, v]) => [p.split("/").slice(-2)[0], v]));

/** Pick one language out of a shared more.json: strings stay, {fa, ps} becomes the chosen text. */
export function inLang<T>(v: T, lang: Lang): any { // eslint-disable-line @typescript-eslint/no-explicit-any
  if (typeof v === "string" || v === null || typeof v !== "object") return v;
  if (Array.isArray(v)) return v.map((x) => inLang(x, lang));
  const o = v as Record<string, unknown>;
  if (typeof o.fa === "string" && typeof o.ps === "string" && Object.keys(o).length === 2) return o[lang];
  return Object.fromEntries(Object.entries(o).map(([k, x]) => [k, inLang(x, lang)]));
}

export const collect = (lessons: Record<string, Lesson>, units: Record<string, UnitFile>, more: Record<string, UnitMore> = {}, lang?: Lang): Pack => ({
  lang, lessons: byFolder(lessons), unitFiles: byFolder(units),
  more: lang ? Object.fromEntries(Object.entries(byFolder(more)).map(([k, v]) => [k, inLang(v, lang) as UnitMoreText])) : {},
});
