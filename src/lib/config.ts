// Game numbers shared by the store and the pure rules (kept here so the rules do not import the store).
import type { CourseId } from "../content/schema";

export const XP = { lesson: 20, review: 30, exam: 50, replay: 5 } as const;
export const MAX_HEARTS = 5;
/** Hearts per session for each course; change here to make a course gentler or stricter. */
export const HEARTS_BY_COURSE: Record<CourseId, number> = { code: 5, en: 5 };
export const heartsFor = (course: CourseId) => HEARTS_BY_COURSE[course] ?? MAX_HEARTS;

/** Barfi's AI teacher is a premium feature that is not out yet. Its code stays; flip this to bring it back. */
export const TEACHER_ENABLED = false;
