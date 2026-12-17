// Numbers about the learner's progress, built from the saved progress and the bundled course outlines.
import { COURSE_IDS, getOutline } from "../content";
import type { CourseId, Lang } from "../content/schema";
import { pathItems, doneChecker } from "./path";
import { levelOf } from "./levels";
import { hasPerfectWeek, type AchStats } from "./achievements";
import type { SyncedProgress } from "../store";

const GOAL_XP = [10, 20, 30, 50];

export interface CourseStat { id: CourseId; total: number; done: number; complete: boolean }
export function courseStats(completed: readonly string[], lang: Lang = "fa"): CourseStat[] {
  const done = new Set(completed);
  return COURSE_IDS.map((id) => {
    const c = getOutline(id, lang);
    const ids = c.units.flatMap((u) => u.lessons);
    const items = pathItems(c), isDone = doneChecker(items, done);
    return { id, total: ids.length, done: ids.filter((x) => done.has(x)).length, complete: items.every((it) => isDone(it.id)) };
  });
}

export function achievementStats(s: SyncedProgress): AchStats {
  const courses = courseStats(s.completed ?? [], s.language ?? "fa");
  const code = courses.filter((c) => c.id === "code" || c.id === "ds");
  return {
    lessons: courses.reduce((n, c) => n + c.done, 0),
    perfectLessons: s.perfectLessons ?? 0,
    xp: s.xp ?? 0,
    level: levelOf(s.xp ?? 0).level,
    bestStreak: Math.max(s.bestStreak ?? 0, s.streak?.count ?? 0),
    bestCombo: s.bestCombo ?? 0,
    examsPassed: (s.completed ?? []).filter((id) => id.startsWith("exam-")).length,
    coursesTouched: courses.filter((c) => c.done > 0).length,
    coursesComplete: courses.filter((c) => c.complete).length,
    words: s.wordsLearned ?? 0,
    codeLessons: code.reduce((n, c) => n + c.done, 0),
    codeCoursesComplete: code.filter((c) => c.complete).length,
    perfectWeek: hasPerfectWeek(s.history ?? {}, GOAL_XP[s.profile?.goal ?? 1] ?? 20),
    questsClaimed: s.questsClaimed ?? 0,
    ...sectionLessons(s.completed ?? [], "code", "python", s.language ?? "fa", "python"),
  };
}

/** Finished and total lessons of one section of a course (by section id), as `<name>Done` / `<name>Total`. */
function sectionLessons(completed: readonly string[], course: CourseId, section: string, lang: Lang, name: "python") {
  const c = getOutline(course, lang);
  const units = new Set(c.sections.find((x) => x.id === section)?.units ?? []);
  const ids = c.units.filter((_, i) => units.has(i)).flatMap((u) => u.lessons);
  const done = new Set(completed);
  return { [`${name}Done`]: ids.filter((x) => done.has(x)).length, [`${name}Total`]: ids.length } as { pythonDone: number; pythonTotal: number };
}

/** Finished sections ("course:index", courses with more than one section) and finished courses, for feed posts. */
export function feedMarks(completed: readonly string[], lang: Lang = "fa"): { sections: string[]; courses: CourseId[] } {
  const sections: string[] = [], courses: CourseId[] = [];
  for (const id of COURSE_IDS) {
    const c = getOutline(id, lang);
    const items = pathItems(c), isDone = doneChecker(items, completed);
    if (c.sections.length > 1) c.sections.forEach((_, i) => { if (items.filter((it) => it.section === i).every((it) => isDone(it.id))) sections.push(`${id}:${i}`); });
    if (items.length && items.every((it) => isDone(it.id))) courses.push(id);
  }
  return { sections, courses };
}
