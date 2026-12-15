// The gem shop. No real money: gems come only from quests, achievements and streak milestones.
export type ItemKind = "freeze" | "hearts" | "theme" | "accessory" | "frame";
export interface ShopItem { id: string; kind: ItemKind; price: number; icon: string; /** theme / accessory / frame value */ value?: string | number }

import { MAX_FREEZES } from "./streak";
export { MAX_FREEZES };
export const MAX_HEART_REFILLS = 3;

export const SHOP: readonly ShopItem[] = [
  { id: "freeze", kind: "freeze", price: 50, icon: "🛡️" },
  { id: "heart-refill", kind: "hearts", price: 30, icon: "❤️‍🩹" },
  { id: "theme-sunset", kind: "theme", price: 100, icon: "🌅", value: "sunset" },
  { id: "theme-night", kind: "theme", price: 100, icon: "🌌", value: "night" },
  { id: "theme-garden", kind: "theme", price: 100, icon: "🌷", value: "garden" },
  { id: "acc-flower", kind: "accessory", price: 40, icon: "🌼", value: 2 },
  { id: "acc-bowtie", kind: "accessory", price: 40, icon: "🎀", value: 3 },
  { id: "acc-headphones", kind: "accessory", price: 60, icon: "🎧", value: 1 },
  { id: "acc-medal", kind: "accessory", price: 80, icon: "🏅", value: 4 },
  { id: "frame-snow", kind: "frame", price: 80, icon: "❄️", value: "snow" },
  { id: "frame-gold", kind: "frame", price: 120, icon: "🌟", value: "gold" },
];
export const itemById = (id: string) => SHOP.find((x) => x.id === id);
/** Accent themes (the default "barfi" theme is free). */
export const THEMES = ["barfi", "sunset", "night", "garden"] as const;
export type Theme = (typeof THEMES)[number];
export const FRAMES = ["none", "snow", "gold"] as const;
export type Frame = (typeof FRAMES)[number];

export interface Wallet { gems: number; freezes: number; heartRefills: number; owned: readonly string[] }
export type BuyProblem = "unknown" | "gems" | "full" | "owned";

export function buyProblem(w: Wallet, id: string): BuyProblem | null {
  const it = itemById(id);
  if (!it) return "unknown";
  if ((it.kind === "theme" || it.kind === "accessory" || it.kind === "frame") && w.owned.includes(id)) return "owned";
  if (it.kind === "freeze" && w.freezes >= MAX_FREEZES) return "full";
  if (it.kind === "hearts" && w.heartRefills >= MAX_HEART_REFILLS) return "full";
  if (w.gems < it.price) return "gems";
  return null;
}

/** Accessories the learner may wear: 0 (none) plus every one they own. */
export const ownedAccessories = (owned: readonly string[]) => [0, ...SHOP.filter((x) => x.kind === "accessory" && owned.includes(x.id)).map((x) => x.value as number)];
