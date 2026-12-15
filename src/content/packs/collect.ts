import type { Lesson, UnitFile } from "../schema";

export interface Pack { lessons: Record<string, Lesson>; unitFiles: Record<string, UnitFile> }

// Turn glob results (path → JSON) into lessons and unit files keyed by their folder name.
const byFolder = <T,>(files: Record<string, T>) => Object.fromEntries(Object.entries(files).map(([p, v]) => [p.split("/").slice(-2)[0], v]));
export const collect = (lessons: Record<string, Lesson>, units: Record<string, UnitFile>): Pack => ({ lessons: byFolder(lessons), unitFiles: byFolder(units) });
