import { beforeEach, describe, expect, it } from "vitest";
import { progressStorage, useStore } from "./store";
import { addMistake, removeMistake, reviewQuestions, questionId, MAX_MISTAKES } from "./lib/mistakes";
import { loadCourse } from "./content";

describe("progress storage", () => {
  beforeEach(() => localStorage.clear());

  it("returns null instead of crashing on corrupt data", () => {
    localStorage.setItem("barfi-progress", "{not json");
    expect(progressStorage.getItem("barfi-progress")).toBeNull();
    localStorage.setItem("programming-fundamentals-progress", "]]]");
    expect(progressStorage.getItem("barfi-progress")).toBeNull();
  });

  it("still reads v0.1 and legacy saves", () => {
    localStorage.setItem("barfi-progress", JSON.stringify({ xp: 40, completed: ["a"] }));
    const v01 = JSON.parse(progressStorage.getItem("barfi-progress") as string);
    expect(v01.state.xp).toBe(40);
    localStorage.clear();
    localStorage.setItem("programming-fundamentals-progress", JSON.stringify({ xp: "12", completed: ["x", 3] }));
    localStorage.setItem("pf-language", "ps");
    const legacy = JSON.parse(progressStorage.getItem("barfi-progress") as string);
    expect(legacy.state).toMatchObject({ language: "ps", xp: 12, completed: ["x"] });
  });

  it("keeps sound on for old saves and migrations (nothing mutes it unless the learner turns it off)", async () => {
    // A v0.1 save, a legacy save and an old store version without a `sound` field all come back with sound on.
    localStorage.setItem("barfi-progress", JSON.stringify({ xp: 40, completed: ["a"] }));
    expect(JSON.parse(progressStorage.getItem("barfi-progress") as string).state.sound).toBe(true);
    localStorage.setItem("barfi-progress", JSON.stringify({ state: { xp: 5, hearts: 3 }, version: 2 }));
    await useStore.persist.rehydrate();
    expect(useStore.getState().sound).toBe(true);
    // An explicit choice is kept.
    localStorage.setItem("barfi-progress", JSON.stringify({ state: { xp: 5, sound: false }, version: 3 }));
    await useStore.persist.rehydrate();
    expect(useStore.getState().sound).toBe(false);
    useStore.getState().setSound(true);
  });
});

describe("mistakes", () => {
  beforeEach(() => useStore.getState().reset());

  it("keeps the newest wrong answers, without duplicates, capped", () => {
    let list: string[] = [];
    for (let i = 0; i < MAX_MISTAKES + 20; i++) list = addMistake(list, `q${i}`);
    expect(list.length).toBe(MAX_MISTAKES);
    expect(list[0]).toBe("q20");
    list = addMistake(list, "q30");
    expect(list.at(-1)).toBe("q30");
    expect(list.filter((x) => x === "q30").length).toBe(1);
    expect(removeMistake(list, "q30")).not.toContain("q30");
  });

  it("records wrong answers in the store and clears them on a right first try", () => {
    const s = () => useStore.getState();
    s().answered("a#0", false, true);
    s().answered("b#1", false, true);
    expect(s().mistakes).toEqual(["a#0", "b#1"]);
    s().answered("a#0", true, false); // right on the in-session retry: still worth reviewing
    expect(s().mistakes).toEqual(["a#0", "b#1"]);
    s().answered("a#0", true, true);
    expect(s().mistakes).toEqual(["b#1"]);
    expect(s().updatedAt).toBeGreaterThan(0);
  });

  it("puts the unit's mistakes first in its review, newest first", async () => {
    const course = await loadCourse("code", "fa");
    const unit = course.units[0];
    const [l1, l2] = unit.lessons;
    const other = course.units[1].lessons[0];
    const mistakes = [questionId(l1, 0), questionId(other, 0), questionId(l2, 0), questionId(`exam-${unit.id}`, 1)];
    const picked = reviewQuestions(course, 0, mistakes);
    expect(picked.map((x) => x.id)).toEqual([questionId(`exam-${unit.id}`, 1), questionId(l2, 0), questionId(l1, 0)]);
    expect(picked[0].q).toBe(course.unitFiles[unit.id].exam[1]);
    expect(reviewQuestions(course, 0, mistakes, 1).length).toBe(1);
  });
});

describe("streak in the store", () => {
  beforeEach(() => useStore.getState().reset());
  it("starts with one freeze and reports when it is used", () => {
    expect(useStore.getState().freezes).toBe(1);
    const r = useStore.getState().complete("x", 20);
    expect(r.usedFreeze).toBe(false);
    expect(useStore.getState().streak.count).toBe(1);
  });
});
