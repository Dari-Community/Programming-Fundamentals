import { beforeEach, describe, expect, it } from "vitest";
import {
  ENERGY_BONUS_CAP, MAX_ENERGY, REGEN_MS, answerCost, canAnswer, energyAt, energyNow, finishBonus, formatCountdown, gainEnergy,
  msToFull, msToNext, plusActive, LESSON_START_COST, refillEnergy, spendEnergy, winsEnergy,
} from "./energy";
import { useStore, freshProgress, energyOf, gemsOf, migrateHearts, noPaid } from "../store";
import { parseProgress, mergeProgress } from "./progress";

const MIN = 60 * 1000;
const T0 = 1_800_000_000_000;

describe("energy rules", () => {
  it("is 30 at most and refills completely in 6 hours (+1 every 12 minutes)", () => {
    expect(MAX_ENERGY).toBe(30);
    expect(REGEN_MS).toBe(12 * MIN);
    expect(MAX_ENERGY * REGEN_MS).toBe(360 * MIN);
    const empty = { value: 0, at: T0 };
    expect(energyNow(empty, T0 + 12 * MIN - 1)).toBe(0);
    expect(energyNow(empty, T0 + 12 * MIN)).toBe(1);
    expect(energyNow(empty, T0 + 180 * MIN)).toBe(15);
    expect(energyNow(empty, T0 + 360 * MIN)).toBe(30);
    expect(energyNow(empty, T0 + 24 * 60 * MIN)).toBe(30); // never above full by waiting
    expect(msToFull(empty, T0)).toBe(360 * MIN);
  });

  it("charges 1 energy to start a lesson, on top of the answers", () => {
    expect(LESSON_START_COST).toBe(1);
  });

  it("keeps partial progress toward the next point when spending", () => {
    const e = { value: 10, at: T0 };
    const later = T0 + 18 * MIN; // one point back, 6 minutes into the next
    expect(energyAt(e, later)).toEqual({ value: 11, at: T0 + 12 * MIN });
    expect(msToNext(e, later)).toBe(6 * MIN);
    const spent = spendEnergy(e, 2, later);
    expect(spent).toEqual({ value: 9, at: T0 + 12 * MIN });
    expect(energyNow(spent, T0 + 24 * MIN)).toBe(10);
  });

  it("starts the clock when dropping from full, and never goes below zero", () => {
    expect(spendEnergy({ value: 30, at: T0 - 999 * MIN }, 1, T0)).toEqual({ value: 29, at: T0 });
    expect(spendEnergy({ value: 1, at: T0 }, 2, T0).value).toBe(0);
    expect(msToNext({ value: 30, at: T0 }, T0)).toBe(0);
  });

  it("costs 1 per answer and 2 for a wrong one; pair matches charge only mistakes", () => {
    expect(answerCost(true)).toBe(1);
    expect(answerCost(false)).toBe(2);
    expect(answerCost(true, { pairMatch: true })).toBe(0);
    expect(answerCost(false, { pairMatch: true })).toBe(1);
  });

  it("never charges for tracing a letter (children's alphabet), right or wrong", () => {
    expect(answerCost(true, { tracing: true })).toBe(0);
    expect(answerCost(false, { tracing: true })).toBe(0);
  });

  it("combo of 5 in a row gives +1, even above full, up to 35", () => {
    expect(ENERGY_BONUS_CAP).toBe(35);
    expect(winsEnergy(5, 10)).toBe(true);
    expect(winsEnergy(10, 30)).toBe(true);
    expect(winsEnergy(4, 10)).toBe(false);
    expect(winsEnergy(0, 10)).toBe(false);
    expect(winsEnergy(15, 35)).toBe(false);
    expect(gainEnergy({ value: 30, at: T0 }, 1, T0, ENERGY_BONUS_CAP).value).toBe(31);
    expect(gainEnergy({ value: 35, at: T0 }, 1, T0, ENERGY_BONUS_CAP).value).toBe(35);
    // above full nothing regenerates, and spending from 31 leaves 30 (still full, no clock)
    expect(energyNow({ value: 33, at: T0 }, T0 + 500 * MIN)).toBe(33);
  });

  it("finish bonuses are small and never pass full; refills fill to 30", () => {
    expect(finishBonus({ passed: true, practice: false, perfect: false })).toBe(1);
    expect(finishBonus({ passed: true, practice: false, perfect: true })).toBe(3);
    expect(finishBonus({ passed: false, practice: false, perfect: false })).toBe(0);
    expect(finishBonus({ passed: true, practice: true, perfect: true })).toBe(0);
    expect(gainEnergy({ value: 29, at: T0 }, 3, T0).value).toBe(30);
    expect(refillEnergy({ value: 0, at: T0 }, T0)).toEqual({ value: 30, at: T0 });
    expect(refillEnergy({ value: 33, at: T0 }, T0).value).toBe(33);
  });

  it("Barfi Super makes energy unlimited", () => {
    expect(spendEnergy({ value: 0, at: T0 }, 2, T0, true).value).toBe(0);
    expect(spendEnergy({ value: 5, at: T0 }, 2, T0, true).value).toBe(5);
    expect(canAnswer({ value: 0, at: T0 }, T0, true)).toBe(true);
    expect(canAnswer({ value: 0, at: T0 }, T0, false)).toBe(false);
    expect(plusActive(T0 + 1, T0)).toBe(true);
    expect(plusActive(T0, T0)).toBe(false);
    expect(plusActive(0, T0)).toBe(false);
  });

  it("never mints energy from a bad clock or bad data", () => {
    expect(energyNow({ value: 0, at: T0 + 999 * MIN }, T0)).toBe(0); // a time in the future counts as now
    expect(energyNow({ value: 999, at: T0 }, T0)).toBe(ENERGY_BONUS_CAP);
    expect(energyNow({ value: Number.NaN, at: T0 }, T0)).toBe(MAX_ENERGY);
    expect(energyNow(null, T0)).toBe(MAX_ENERGY);
  });

  it("formats countdowns", () => {
    expect(formatCountdown(4 * MIN)).toBe("4:00");
    expect(formatCountdown(61_500)).toBe("1:02");
    expect(formatCountdown(120 * MIN)).toBe("2:00:00");
    expect(formatCountdown(-5)).toBe("0:00");
  });
});

describe("energy in the store", () => {
  beforeEach(() => useStore.getState().reset());

  it("spends energy, refills with gems, and spends nothing with Plus", () => {
    const st = () => useStore.getState();
    expect(energyOf(st())).toBe(30);
    expect(st().spendEnergy(2)).toBe(28);
    expect(st().buyEnergyRefill()).toBe("gems");
    useStore.setState({ gems: { earned: 40, spent: 0 } });
    expect(st().buyEnergyRefill()).toBeNull();
    expect(energyOf(st())).toBe(30);
    expect(gemsOf(st())).toBe(0);
    st().setPaid({ ...noPaid(), userId: "u", plusUntil: Date.now() + 60 * MIN });
    expect(st().spendEnergy(2)).toBe(30);
  });

  it("adds gems bought with money to the wallet", () => {
    useStore.setState({ gems: { earned: 10, spent: 5 } });
    useStore.getState().setPaid({ ...noPaid(), userId: "u", gems: 100 });
    expect(gemsOf(useStore.getState())).toBe(105);
  });

  it("migrates progress saved with hearts", () => {
    const old = { ...freshProgress(), heartRefills: { bought: 3, used: 1 } } as Record<string, unknown>;
    delete old.energyRefills; delete old.energy;
    const m = migrateHearts(old, T0) as Record<string, unknown>;
    expect(m.heartRefills).toBeUndefined();
    expect(m.energyRefills).toEqual({ bought: 3, used: 1 });
    expect(m.energy).toEqual({ value: 30, at: T0 });
    const parsed = parseProgress(old);
    expect(parsed.energyRefills).toEqual({ bought: 3, used: 1 });
    expect(parsed.energy).toEqual({ value: 30, at: 0 });
  });

  it("merges energy from the copy changed most recently, never adding two devices together", () => {
    const a = parseProgress({ ...freshProgress(), energy: { value: 3, at: T0 }, updatedAt: 200 });
    const b = parseProgress({ ...freshProgress(), energy: { value: 25, at: T0 - MIN }, updatedAt: 100 });
    expect(mergeProgress(a, b).energy).toEqual({ value: 3, at: T0 });
    // a copy from an app that had no energy yet does not refill a real one
    const old = parseProgress({ ...freshProgress(), heartRefills: { bought: 0, used: 0 }, updatedAt: 999 });
    expect(mergeProgress(a, old).energy).toEqual({ value: 3, at: T0 });
  });
});
