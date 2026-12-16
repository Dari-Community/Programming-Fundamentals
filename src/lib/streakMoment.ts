// Which full-screen streak moment a finished lesson shows: the milestone celebration (with its gems) on milestone
// days, otherwise the daily "streak extended" moment the first time each day the streak grows. Works the same offline:
// it only reads the progress on this device.
export type StreakMoment = "milestone" | "daily" | null;

export function streakMoment(
  run: { passed: boolean; streakBefore: number; streakAfter: number; streakMilestone: number | null },
  lastShown: string, day: string,
): StreakMoment {
  if (!run.passed || run.streakAfter <= run.streakBefore) return null;
  if (run.streakMilestone) return "milestone";
  return lastShown === day ? null : "daily";
}
