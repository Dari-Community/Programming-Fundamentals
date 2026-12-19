// What the lesson-end sequence feels like in the hand: one named moment per beat, mapped onto the app's haptics.
// The screen only ever calls these names, so the mapping can change in one place.
import { tier } from "../lib/haptics";

export const feel = {
  /** A stat tile lands. */
  tile: () => tier.light(),
  /** The XP bar finishes filling. */
  fill: () => tier.medium(),
  /** A new level. */
  levelUp: () => tier.heavy(),
  /** The streak flame ignites: the streak was extended (strongest on 7, 30, 100 and 365 days). */
  ignite: (days?: number) => tier.heavy(days),
  /** Today's circle is stamped. */
  stamp: () => tier.light(),
  /** A streak milestone (7, 30, 100, 365 days): the strongest. */
  milestone: (days?: number) => tier.heavy(days),
};
