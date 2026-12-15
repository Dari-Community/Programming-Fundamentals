import { beforeEach, describe, expect, it } from "vitest";
import { progressStorage } from "./store";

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
});
