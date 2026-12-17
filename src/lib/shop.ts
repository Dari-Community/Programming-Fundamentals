// The gem shop. Gems come from quests, achievements and streak milestones, and can also be bought
// (100 gems for 60 AFN through HesabPay, see lib/pay.ts); this file only spends them.
//
// Prices are set against what a learner earns: daily quests pay about 15–25 gems a day,
// the two weekly challenges about 60 a week, plus one-off badges and streak milestones. A learner who shows up most
// days earns roughly 100–200 gems a week, so a scarf is a few days away, a hat about a week, and the chapan a goal
// for a month. A single shield stays at 50; three together cost 120 (20% off).
import type { ArtName } from "../components/art";
export type ItemKind = "freeze" | "energy" | "theme" | "accessory" | "frame" | "outfit" | "badge";
export interface ShopItem {
  id: string; kind: ItemKind; price: number; icon: ArtName;
  /** theme / accessory / frame / badge value; for outfits, the slot on Barfi (src/mascot/accessories.ts) */
  value?: string | number;
  /** Units one purchase gives (streak shields: 1 or 3). */
  qty?: number;
}

import { MAX_FREEZES } from "./streak";
export { MAX_FREEZES };
/** Energy refills that can wait unused (bought in the shop, used on the out-of-energy screen). */
export const MAX_ENERGY_REFILLS = 3;

export const SHOP: readonly ShopItem[] = [
  { id: "freeze", kind: "freeze", price: 50, icon: "shield" },
  { id: "freeze-3", kind: "freeze", price: 120, icon: "shield", qty: 3 },
  { id: "energy-refill", kind: "energy", price: 40, icon: "bolt" },
  { id: "acc-flower", kind: "accessory", price: 40, icon: "flower", value: 2 },
  { id: "acc-bowtie", kind: "accessory", price: 40, icon: "bow", value: 3 },
  { id: "acc-headphones", kind: "accessory", price: 60, icon: "headphones", value: 1 },
  { id: "acc-medal", kind: "accessory", price: 80, icon: "medal-gold", value: 4 },
  { id: "frame-snow", kind: "frame", price: 80, icon: "snowflake", value: "snow" },
  { id: "frame-gold", kind: "frame", price: 120, icon: "star", value: "gold" },
  // Avatar frames and badges with Afghan motifs (drawn in components/AvatarDecor.tsx).
  { id: "frame-kabul", kind: "frame", price: 120, icon: "mountain", value: "kabul" },
  { id: "frame-rug", kind: "frame", price: 150, icon: "palette", value: "rug" },
  { id: "badge-buzkashi", kind: "badge", price: 100, icon: "trophy", value: "buzkashi" },
  { id: "badge-tulip", kind: "badge", price: 80, icon: "flower", value: "tulip" },
  { id: "badge-lapis", kind: "badge", price: 80, icon: "gem", value: "lapis" },
  // Barfi's outfits. The part after "outfit-" is the accessory id in src/mascot/accessories.ts, value is its slot.
  { id: "outfit-scarf-red", kind: "outfit", price: 60, icon: "bow", value: "neck" },
  { id: "outfit-scarf-atlas", kind: "outfit", price: 90, icon: "bow", value: "neck" },
  { id: "outfit-glasses-round", kind: "outfit", price: 60, icon: "book", value: "eyes" },
  { id: "outfit-pakol", kind: "outfit", price: 100, icon: "mountain", value: "head" },
  { id: "outfit-karakul", kind: "outfit", price: 150, icon: "crown", value: "head" },
  { id: "outfit-waistcoat", kind: "outfit", price: 150, icon: "star", value: "body" },
  { id: "outfit-chapan", kind: "outfit", price: 250, icon: "crown", value: "body" },
  { id: "outfit-kite", kind: "outfit", price: 200, icon: "flag", value: "held" },
];
export const itemById = (id: string) => SHOP.find((x) => x.id === id);
/** Accent themes: "barfi" is the default; the others unlock by level (lib/themes.ts), no longer sold here. */
export const THEMES = ["barfi", "sunset", "night", "garden"] as const;
export type Theme = (typeof THEMES)[number];
export const FRAMES = ["none", "snow", "gold", "kabul", "rug"] as const;
export type Frame = (typeof FRAMES)[number];
export const BADGES = ["none", "buzkashi", "tulip", "lapis"] as const;
export type Badge = (typeof BADGES)[number];
/** Outfit slots on Barfi (same names as src/mascot/accessories.ts). */
export const OUTFIT_SLOTS = ["head", "eyes", "neck", "body", "held"] as const;
export type OutfitSlot = (typeof OUTFIT_SLOTS)[number];
/** The mascot accessory id an outfit item puts on Barfi. */
export const accessoryOf = (itemId: string) => itemId.replace(/^outfit-/, "");
/** One-off items (owned for good); everything else is used up. */
export const isUniqueItem = (id: string) => { const k = itemById(id)?.kind; return k === "theme" || k === "accessory" || k === "frame" || k === "outfit" || k === "badge"; };
export const isShieldItem = (id: string) => itemById(id)?.kind === "freeze";
/** Shields one purchase of `id` gives. */
export const unitsOf = (id: string) => itemById(id)?.qty ?? 1;

export interface Wallet { gems: number; freezes: number; energyRefills: number; owned: readonly string[] }
export type BuyProblem = "unknown" | "gems" | "full" | "owned";

export function buyProblem(w: Wallet, id: string): BuyProblem | null {
  const it = itemById(id);
  if (!it) return "unknown";
  if (isUniqueItem(id) && w.owned.includes(id)) return "owned";
  if (it.kind === "freeze" && w.freezes + (it.qty ?? 1) > MAX_FREEZES) return "full";
  if (it.kind === "energy" && w.energyRefills >= MAX_ENERGY_REFILLS) return "full";
  if (w.gems < it.price) return "gems";
  return null;
}

/** Accessories the learner may wear: 0 (none) plus every one they own. */
export const ownedAccessories = (owned: readonly string[]) => [0, ...SHOP.filter((x) => x.kind === "accessory" && owned.includes(x.id)).map((x) => x.value as number)];

/**
 * Barfi's outfit after wearing (or taking off) `itemId`: one item per slot, so wearing a hat replaces the hat.
 * Only owned outfit items are kept; unknown ids are dropped.
 */
export function wearOutfit(outfit: readonly string[], itemId: string, owned: readonly string[], on = true): string[] {
  const it = itemById(itemId);
  const keep = outfit.filter((id) => { const x = itemById(id); return x?.kind === "outfit" && owned.includes(id) && id !== itemId && (!on || x.value !== it?.value); });
  return on && it?.kind === "outfit" && owned.includes(itemId) ? [...keep, itemId] : keep;
}
/** The mascot accessory ids for an outfit (what <Barfi accessories={...} /> takes). */
export const outfitAccessories = (outfit: readonly string[]) => outfit.filter((id) => itemById(id)?.kind === "outfit").map(accessoryOf);
