// The learner's average accuracy per course over their recent finished runs, kept on this device for the
// "you're doing great with 91% average accuracy" line at the end of a lesson.
const KEY = "barfi-accuracy";
const KEEP = 20;

type Store = Record<string, number[]>;
const read = (): Store => {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "{}"); return v && typeof v === "object" ? v : {}; } catch { return {}; }
};

/** Add a finished run's accuracy (0..100) and return the course's new average, rounded. */
export function recordAccuracy(course: string, accuracy: number): number {
  const all = read();
  const list = [...(all[course] ?? []), Math.max(0, Math.min(100, accuracy))].slice(-KEEP);
  all[course] = list;
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* storage full or blocked */ }
  return averageOf(list);
}

export const averageOf = (list: readonly number[]) => (list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length) : 0);
