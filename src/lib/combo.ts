// Combo: answers right in a row. Pure rules, so they can be tested and tuned in one place.

export type ComboTier = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
/** CSS / text names of the tiers: 2x pop, 3x multiplier, 5x glow, 7x strong, 10x special, 15x epic, 20x+ legendary. */
export const TIER_NAMES = ["", "pop", "multi", "glow", "strong", "special", "epic", "legendary"] as const;

export interface Milestone { at: number; tier: ComboTier; bonus: number }
/** Bonus XP for reaching each combo. Change the numbers here to tune the game. */
export const COMBO_MILESTONES: readonly Milestone[] = [
  { at: 2, tier: 1, bonus: 1 },
  { at: 3, tier: 2, bonus: 1 },
  { at: 5, tier: 3, bonus: 2 },
  { at: 7, tier: 4, bonus: 3 },
  { at: 10, tier: 5, bonus: 4 },
  { at: 15, tier: 6, bonus: 5 },
  { at: 20, tier: 7, bonus: 6 },
];
/** After 20, every 5 more in a row is another legendary milestone. */
export const LEGENDARY_EVERY = 5;
/** The most combo bonus XP one session can pay (and only on a first completion, see rewards.ts). */
export const MAX_COMBO_BONUS = 15;
/** Every 5 right answers in a row (5, 10, 15, ...) gives one extra heart, even above the full count. */
export const HEART_BACK_AT = 5;
/** How many hearts combos can add above the full count in one session. */
export const EXTRA_HEARTS_CAP = 5;

export interface Combo { count: number; max: number; bonus: number; milestones: number }
export const startCombo = (): Combo => ({ count: 0, max: 0, bonus: 0, milestones: 0 });

export function milestoneAt(count: number): Milestone | null {
  const m = COMBO_MILESTONES.find((x) => x.at === count);
  if (m) return m;
  const last = COMBO_MILESTONES[COMBO_MILESTONES.length - 1];
  if (count > last.at && (count - last.at) % LEGENDARY_EVERY === 0) return { at: count, tier: 7, bonus: last.bonus };
  return null;
}

export function comboTier(count: number): ComboTier {
  let tier: ComboTier = 0;
  for (const m of COMBO_MILESTONES) if (count >= m.at) tier = m.tier;
  return tier;
}

/** A right answer: the combo grows; reaching a milestone adds its bonus (the session total is capped). */
export function comboHit(c: Combo): { combo: Combo; milestone: Milestone | null } {
  const count = c.count + 1;
  const milestone = milestoneAt(count);
  const bonus = milestone ? Math.min(MAX_COMBO_BONUS, c.bonus + milestone.bonus) : c.bonus;
  return { combo: { count, max: Math.max(c.max, count), bonus, milestones: c.milestones + (milestone ? 1 : 0) }, milestone };
}

/** A wrong answer breaks the combo; `broke` is how big it was (0 when there was nothing to lose). */
export function comboMiss(c: Combo): { combo: Combo; broke: number } {
  return { combo: { ...c, count: 0 }, broke: c.count };
}

/** The combo is shown and celebrated only from 5 in a row: smaller combos still count (and pay XP) but stay quiet. */
export const CELEBRATE_EVERY = 5;
/** True at 5, 10, 15, 20, ...: the moments that get the full-screen celebration. */
export const celebrates = (count: number) => count > 0 && count % CELEBRATE_EVERY === 0;
/** How big the celebration is: 1 at 5, 2 at 10, 3 at 15, 4 at 20 and beyond. */
export const celebrationLevel = (count: number): 0 | 1 | 2 | 3 | 4 => Math.min(4, Math.floor(Math.max(0, count) / CELEBRATE_EVERY)) as 0 | 1 | 2 | 3 | 4;
/** The combo meter in the header appears only once the combo reaches this. */
export const showsMeter = (count: number) => count >= CELEBRATE_EVERY;
/** A wrong answer mentions the lost combo only when it was worth celebrating. */
export const noticesBreak = (broke: number) => broke >= CELEBRATE_EVERY;

/** True when this right answer earns a heart: every multiple of 5 in a row, up to the extra-heart cap. */
export const winsHeart = (count: number, hearts: number, max: number) => hearts < max + EXTRA_HEARTS_CAP && count > 0 && count % HEART_BACK_AT === 0;
