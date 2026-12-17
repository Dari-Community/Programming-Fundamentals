// The gem shop: balance, idempotent purchases, offline merges that never double spend, shields, outfits, badges.
import { beforeEach, describe, expect, it } from "vitest";
import { useStore, gemsOf, gemBalance, freshProgress } from "../store";
import { parseProgress, mergeProgress } from "./progress";
import { SHOP, MAX_FREEZES, buyProblem, itemById, isUniqueItem, wearOutfit, outfitAccessories, accessoryOf } from "./shop";
import { chargedPurchases, ledgerSpent, mergeLedgers, unappliedShields, type Purchase } from "./wallet";
import { ACHIEVEMENTS, type AchStats } from "./achievements";
import { advanceStreak } from "./streak";

const st = () => useStore.getState();
beforeEach(() => { st().reset(); useStore.setState({ gems: { earned: 0, spent: 0 }, purchases: [], freezes: 1, shieldsApplied: [], owned: [], outfit: [] }); });

describe("catalog", () => {
  it("has unique ids, positive prices, and a cheaper shield bundle", () => {
    expect(new Set(SHOP.map((x) => x.id)).size).toBe(SHOP.length);
    for (const it of SHOP) expect(it.price).toBeGreaterThan(0);
    const one = itemById("freeze")!, three = itemById("freeze-3")!;
    expect(three.qty).toBe(3);
    expect(three.price).toBeLessThan(one.price * 3);
  });
  it("names outfits after the mascot accessory registry", () => {
    expect(accessoryOf("outfit-pakol")).toBe("pakol");
    expect(outfitAccessories(["outfit-scarf-red", "outfit-pakol", "freeze"])).toEqual(["scarf-red", "pakol"]);
    for (const id of ["outfit-pakol", "outfit-karakul", "outfit-chapan", "outfit-waistcoat", "outfit-scarf-red", "outfit-scarf-atlas", "outfit-glasses-round", "outfit-kite"]) expect(itemById(id)?.kind).toBe("outfit");
  });
  it("leaves room for a bundle of three shields", () => {
    const w = { gems: 999, freezes: MAX_FREEZES - 3, energyRefills: 0, owned: [] };
    expect(buyProblem(w, "freeze-3")).toBeNull();
    expect(buyProblem({ ...w, freezes: MAX_FREEZES - 2 }, "freeze-3")).toBe("full");
    expect(buyProblem({ ...w, freezes: MAX_FREEZES - 2 }, "freeze")).toBeNull();
  });
});

describe("buying", () => {
  it("spends exactly the price and never goes below zero", () => {
    useStore.setState({ gems: { earned: 130, spent: 0 } });
    expect(st().buy("outfit-pakol")).toBeNull();
    expect(gemsOf(st())).toBe(30);
    expect(st().buy("outfit-karakul")).toBe("gems");
    expect(gemsOf(st())).toBe(30);
    expect(st().owned).toEqual(["outfit-pakol"]);
  });
  it("is idempotent: the same purchase id is charged once", () => {
    useStore.setState({ gems: { earned: 500, spent: 0 } });
    expect(st().buy("freeze", "tap-1")).toBeNull();
    expect(st().buy("freeze", "tap-1")).toBeNull();
    expect(st().buy("freeze", "tap-1")).toBeNull();
    expect(st().purchases.length).toBe(1);
    expect(st().freezes).toBe(2);
    expect(gemsOf(st())).toBe(450);
  });
  it("cannot buy a one-off item twice", () => {
    useStore.setState({ gems: { earned: 500, spent: 0 } });
    expect(st().buy("frame-kabul")).toBeNull();
    expect(st().buy("frame-kabul")).toBe("owned");
    expect(gemsOf(st())).toBe(500 - itemById("frame-kabul")!.price);
  });
  it("adds three shields with the bundle and respects the cap", () => {
    useStore.setState({ gems: { earned: 1000, spent: 0 }, freezes: 1 });
    expect(st().buy("freeze-3")).toBeNull();
    expect(st().freezes).toBe(4);
    expect(st().buy("freeze-3")).toBe("full");
    expect(st().buy("freeze")).toBeNull();
    expect(st().freezes).toBe(MAX_FREEZES);
    expect(st().buy("freeze")).toBe("full");
    expect(gemsOf(st())).toBe(1000 - 120 - 50);
  });
  it("keeps the old spent total and adds the ledger on top", () => {
    useStore.setState({ gems: { earned: 300, spent: 100 } });
    expect(st().buy("badge-lapis")).toBeNull();
    expect(gemsOf(st())).toBe(300 - 100 - 80);
  });
  it("wears an outfit on purchase, one item per slot, and takes it off", () => {
    useStore.setState({ gems: { earned: 1000, spent: 0 } });
    st().buy("outfit-pakol");
    expect(st().outfit).toEqual(["outfit-pakol"]);
    st().buy("outfit-karakul"); // same slot (head): replaces the pakol
    expect(st().outfit).toEqual(["outfit-karakul"]);
    st().buy("outfit-scarf-red");
    expect(st().outfit.sort()).toEqual(["outfit-karakul", "outfit-scarf-red"]);
    st().wear("outfit-pakol", true);
    expect(st().outfit.sort()).toEqual(["outfit-pakol", "outfit-scarf-red"]);
    st().wear("outfit-scarf-red", false);
    expect(st().outfit).toEqual(["outfit-pakol"]);
    st().wear("outfit-chapan", true); // not owned: nothing happens
    expect(st().outfit).toEqual(["outfit-pakol"]);
  });
  it("equips frames and badges only when owned", () => {
    useStore.setState({ gems: { earned: 1000, spent: 0 } });
    st().equip({ badge: "buzkashi" });
    expect(st().equipped.badge ?? "none").toBe("none");
    st().buy("badge-buzkashi");
    expect(st().equipped.badge).toBe("buzkashi");
    st().equip({ badge: "none" });
    expect(st().equipped.badge).toBe("none");
    st().buy("frame-rug");
    expect(st().equipped.frame).toBe("rug");
  });
  it("wearOutfit drops unknown and unowned ids", () => {
    expect(wearOutfit(["nope", "outfit-pakol"], "outfit-kite", ["outfit-kite"], true)).toEqual(["outfit-kite"]);
  });
});

describe("offline purchases and sync", () => {
  const p = (id: string, item: string, price: number, at: number, qty = 1): Purchase => ({ id, item, qty, price, at });
  it("unites ledgers by purchase id", () => {
    const a = [p("1", "freeze", 50, 1), p("2", "outfit-pakol", 100, 2)];
    const b = [p("2", "outfit-pakol", 100, 2), p("3", "badge-tulip", 80, 3)];
    expect(mergeLedgers(a, b).map((x) => x.id)).toEqual(["1", "2", "3"]);
    expect(ledgerSpent(mergeLedgers(a, b), isUniqueItem)).toBe(230);
    expect(mergeLedgers(mergeLedgers(a, b), b)).toEqual(mergeLedgers(a, b)); // merging again changes nothing
  });
  it("charges a one-off item bought on two devices only once", () => {
    const ledger = [p("a", "outfit-chapan", 250, 5), p("b", "outfit-chapan", 250, 7), p("c", "freeze", 50, 6)];
    expect(chargedPurchases(ledger, isUniqueItem).map((x) => x.id)).toEqual(["a", "c"]);
    expect(ledgerSpent(ledger, isUniqueItem)).toBe(300);
  });
  it("charges both devices' different purchases (a max of totals would give one away)", () => {
    const base = { ...freshProgress(), gems: { earned: 300, spent: 0 } };
    const a = parseProgress({ ...base, purchases: [p("a1", "outfit-pakol", 100, 10)], owned: ["outfit-pakol"], updatedAt: 10 });
    const b = parseProgress({ ...base, purchases: [p("b1", "frame-rug", 150, 11)], owned: ["frame-rug"], updatedAt: 11 });
    const m = mergeProgress(a, b);
    expect(m.owned.sort()).toEqual(["frame-rug", "outfit-pakol"]);
    expect(gemsOf(m)).toBe(50);
    // syncing the same copies again never charges twice
    expect(gemsOf(mergeProgress(m, a))).toBe(50);
    expect(gemsOf(mergeProgress(mergeProgress(m, b), m))).toBe(50);
  });
  it("never shows a negative balance after two devices spent the same gems; later gems pay it back", () => {
    const base = { ...freshProgress(), gems: { earned: 100, spent: 0 } };
    const a = parseProgress({ ...base, purchases: [p("a1", "outfit-pakol", 100, 10)], owned: ["outfit-pakol"] });
    const b = parseProgress({ ...base, purchases: [p("b1", "badge-buzkashi", 100, 11)], owned: ["badge-buzkashi"] });
    const m = mergeProgress(a, b);
    expect(gemBalance(m)).toBe(-100);
    expect(gemsOf(m)).toBe(0);
    expect(m.owned.sort()).toEqual(["badge-buzkashi", "outfit-pakol"]); // nothing is taken away
    expect(gemsOf({ ...m, gems: { ...m.gems, earned: 230 } })).toBe(30);
  });
  it("keeps a shield bought offline even when the streak comes from the other device", () => {
    // Device A bought a shield (freezes 1 -> 2); device B kept learning, so its streak is newer.
    const a = parseProgress({ ...freshProgress(), gems: { earned: 50, spent: 0 }, freezes: 2, streak: { count: 4, last: "2026-12-10" },
      purchases: [p("s1", "freeze", 50, 1)], shieldsApplied: ["s1"], updatedAt: 1 });
    const b = parseProgress({ ...freshProgress(), gems: { earned: 50, spent: 0 }, freezes: 1, streak: { count: 5, last: "2026-12-11" }, updatedAt: 2 });
    const m = mergeProgress(a, b);
    expect(m.streak).toEqual({ count: 5, last: "2026-12-11" });
    expect(m.freezes).toBe(2);
    expect(gemsOf(m)).toBe(0);
    // merging the result again does not add the shield a second time
    const again = mergeProgress(m, b);
    expect(again.freezes).toBe(2);
    expect(mergeProgress(again, a).freezes).toBe(2);
  });
  it("counts unapplied shield units", () => {
    const ledger = [p("x", "freeze-3", 120, 1, 3), p("y", "freeze", 50, 2), p("z", "outfit-pakol", 100, 3)];
    expect(unappliedShields(ledger, ["y"], (i) => i.startsWith("freeze"))).toEqual({ units: 3, ids: ["x"] });
  });
  it("drops a broken ledger entry without losing the rest", () => {
    const m = parseProgress({ ...freshProgress(), purchases: [p("ok", "freeze", 50, 1), { id: "", item: 3 }, "junk"] });
    expect(m.purchases.map((x) => x.id)).toEqual(["ok"]);
  });
  it("reads progress saved before the ledger", () => {
    const old = parseProgress({ ...freshProgress(), purchases: undefined, outfit: undefined, equipped: { theme: "barfi", frame: "gold" } });
    expect(old.purchases).toEqual([]);
    expect(old.equipped).toEqual({ theme: "barfi", frame: "gold", badge: "none" });
  });
});

describe("shield consumption", () => {
  it("a bought shield covers a missed day exactly like the free one", () => {
    useStore.setState({ gems: { earned: 50, spent: 0 }, freezes: 0 });
    st().buy("freeze");
    const r = advanceStreak({ count: 6, last: "2026-12-10" }, st().freezes, "2026-12-12");
    expect(r).toMatchObject({ streak: { count: 7, last: "2026-12-12" }, usedFreeze: true, covered: ["2026-12-11"] });
    expect(r.freezes).toBe(1); // one used, then the 7-day refill gives one back
  });
  it("three shields cover three missed days, and a fourth missed day breaks the streak", () => {
    expect(advanceStreak({ count: 3, last: "2026-12-10" }, 3, "2026-12-14")).toMatchObject({ streak: { count: 4 }, freezes: 0, usedFreeze: true });
    expect(advanceStreak({ count: 3, last: "2026-12-10" }, 3, "2026-12-15")).toMatchObject({ streak: { count: 1 }, freezes: 3, usedFreeze: false });
  });
});

describe("achievement progress", () => {
  const zero: AchStats = { lessons: 0, perfectLessons: 0, xp: 0, level: 1, bestStreak: 0, bestCombo: 0, examsPassed: 0, coursesTouched: 0, coursesComplete: 0, words: 0, codeLessons: 0, codeCoursesComplete: 0, perfectWeek: false, questsClaimed: 0, pythonDone: 0, pythonTotal: 9 };
  const ach = (id: string) => ACHIEVEMENTS.find((a) => a.id === id)!;
  it("shows how far along a locked badge is", () => {
    expect(ach("streak14").goal({ ...zero, bestStreak: 6 })).toEqual({ value: 6, target: 14 });
    expect(ach("streak14").check({ ...zero, bestStreak: 6 })).toBe(false);
    expect(ach("streak14").check({ ...zero, bestStreak: 14 })).toBe(true);
    expect(ach("lessons50").goal({ ...zero, lessons: 72 })).toEqual({ value: 50, target: 50 }); // never past the goal
    expect(ach("lessons50").progress({ ...zero, lessons: 25 })).toBe(0.5);
  });
  it("tracks a course section with its real size", () => {
    expect(ach("python-done").goal({ ...zero, pythonDone: 4 })).toEqual({ value: 4, target: 9 });
    expect(ach("python-done").check({ ...zero, pythonDone: 9 })).toBe(true);
    expect(ach("python-done").check({ ...zero, pythonTotal: 0 })).toBe(false); // an empty section never unlocks
  });
  it("every achievement has texts in Dari, Pashto and English", async () => {
    const { UI } = await import("../i18n/ui");
    const { ACHIEVEMENT_TEXT_EN } = await import("../i18n/shop");
    for (const a of ACHIEVEMENTS) {
      expect((UI.fa.achievementTexts as Record<string, unknown>)[a.id]).toBeTruthy();
      expect((UI.ps.achievementTexts as Record<string, unknown>)[a.id]).toBeTruthy();
      expect(ACHIEVEMENT_TEXT_EN[a.id]).toBeTruthy();
    }
  });
  it("every shop item has a name in each language", async () => {
    const { UI } = await import("../i18n/ui");
    const { SHOP_TEXTS } = await import("../i18n/shop");
    for (const lang of ["fa", "ps"] as const) for (const it of SHOP) {
      const name = (UI[lang].items as Record<string, unknown>)[it.id] ?? SHOP_TEXTS[lang].items[it.id];
      expect(name, `${lang} ${it.id}`).toBeTruthy();
    }
    for (const it of SHOP.filter((x) => !(x.id in UI.fa.items))) expect(SHOP_TEXTS.en.items[it.id], it.id).toBeTruthy();
  });
});
