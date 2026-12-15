import type { CourseOutline } from "./content";
import type { Lang } from "./content/schema";
import { characters, img } from "./content";

export interface GuideView { image: string; name: string; home: string }

// Each unit has one of the three friends as its guide; units without a listed guide rotate through them.
export function guideFor(course: CourseOutline, unitId: string, lang: Lang): GuideView {
  const listed = characters.guides.find((g) => g.units.includes(unitId));
  const i = Math.max(0, course.units.findIndex((u) => u.id === unitId));
  const g = listed ?? characters.guides[i % characters.guides.length];
  return { image: img(g.image), name: g.name[lang], home: g.home[lang] };
}
export const reviewGuide = (lang: Lang): GuideView => ({ image: img(characters.mascot.images.think), name: characters.mascot.name[lang], home: lang === "ps" ? "پامیر" : "پامیر" });
