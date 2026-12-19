// What the lesson-end sequence feels like in the hand: one named moment per beat, mapped onto the app's haptics.
// The screen only ever calls these names, so the mapping can change in one place.
import { haptic } from "../lib/haptics";

export const feel = {
  /** A stat tile lands. */
  tile: () => haptic.tap(),
  /** The XP bar finishes filling. */
  fill: () => haptic.combo(4),
  /** A new level. */
  levelUp: () => haptic.celebrate(),
  /** The streak flame ignites. */
  ignite: () => haptic.streak(),
  /** Today's circle is stamped. */
  stamp: () => haptic.correct(),
  /** A streak milestone (7, 30, 100, 365 days): the strongest. */
  milestone: () => haptic.celebrate(),
};
