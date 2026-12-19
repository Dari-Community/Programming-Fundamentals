import type { CourseOutline } from "./content";
import type { Guide, Lang } from "./content/schema";
import { characters, img } from "./content";

export interface GuideView { image: string; name: string; home: string }

// Zaid (id "aryan") hosts the first two units of every course; from the third unit on, the guides take turns
// round-robin in the fixed order of characters.json, so each gets an equal share. Purely code-based, no lists.
export const OPENING_GUIDE_ID = "aryan";
export const OPENING_UNITS = 2;

export function guideIdAt(index: number): string {
  const all = characters.guides;
  if (index < OPENING_UNITS) return OPENING_GUIDE_ID;
  return all[(index - OPENING_UNITS) % all.length].id;
}

export function guideAt(index: number): Guide {
  const id = guideIdAt(Math.max(0, index));
  return characters.guides.find((g) => g.id === id) ?? characters.guides[0];
}

export function guideFor(course: CourseOutline, unitId: string, lang: Lang): GuideView {
  const i = Math.max(0, course.units.findIndex((u) => u.id === unitId));
  const g = guideAt(i);
  return { image: img(g.image), name: g.name[lang], home: g.home[lang] };
}
export const reviewGuide = (lang: Lang): GuideView => ({ image: img(characters.mascot.images.think), name: characters.mascot.name[lang], home: lang === "ps" ? "پامیر" : "پامیر" });
