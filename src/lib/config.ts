// Game numbers shared by the store and the pure rules (kept here so the rules do not import the store).

export const XP = { lesson: 20, review: 30, exam: 50, replay: 5 } as const;
// Energy numbers (max 30, +1 every 12 minutes, 6 hours from empty to full, costs and bonuses) live in lib/energy.ts.

/** Barfi's AI teacher is a Barfi Super (سوپر) feature that is not out yet. Its code stays; flip this to bring it back. */
export const TEACHER_ENABLED = false;
