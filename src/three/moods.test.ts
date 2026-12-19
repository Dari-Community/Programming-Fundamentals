import { beforeEach, describe, expect, it } from "vitest";
import { fallbackState, groupClips, moodChain, moodOfClip, nextClip, pickClip, resetClipMemory } from "./moods";

const BARFI = ["idle_1", "idle_2", "cheer_1", "cheer_2", "cheer_3", "dance_1", "dance_2", "dance_3", "sad_1", "sad_2", "sad_3", "wave_1"];
const seq = (...xs: number[]) => { let i = 0; return () => xs[i++ % xs.length]; };

describe("clip names", () => {
  it("reads the mood from <mood>_<n>", () => {
    expect(moodOfClip("cheer_2")).toBe("cheer");
    expect(moodOfClip("Dance_10")).toBe("dance");
    expect(moodOfClip("wave")).toBe("wave");
    expect(moodOfClip("big-jump_3")).toBe("big-jump");
  });
  it("groups the variations of each mood", () => {
    const g = groupClips(BARFI);
    expect(g.get("cheer")).toEqual(["cheer_1", "cheer_2", "cheer_3"]);
    expect(g.get("wave")).toEqual(["wave_1"]);
  });
  it("chains a mood to related moods and then idle", () => {
    expect(moodChain("cheer")[0]).toBe("cheer");
    expect(moodChain("cheer").at(-1)).toBe("idle");
    expect(moodChain("whatever")).toEqual(["whatever", "idle"]);
  });
});

describe("pickClip", () => {
  it("picks one of the mood's variations at random", () => {
    expect(pickClip(BARFI, "cheer", null, () => 0)?.clip).toBe("cheer_1");
    expect(pickClip(BARFI, "cheer", null, () => 0.99)?.clip).toBe("cheer_3");
  });
  it("never repeats the last clip while there is another", () => {
    for (let i = 0; i < 50; i++) expect(pickClip(BARFI, "cheer", "cheer_2", Math.random)?.clip).not.toBe("cheer_2");
  });
  it("falls back to a related mood, then idle", () => {
    expect(pickClip(BARFI, "celebrate", null, () => 0)).toEqual({ clip: "dance_1", mood: "dance" });
    expect(pickClip(BARFI, "surprised", null, () => 0)?.mood).toBe("idle");
    expect(pickClip(["idle_1", "wave_1"], "think")?.clip).toBe("idle_1");
  });
  it("moves on to a related mood rather than repeat a single clip", () => {
    expect(pickClip(BARFI, "wave", "wave_1", () => 0)?.clip).not.toBe("wave_1");
    expect(pickClip(["wave_1"], "wave", "wave_1")?.clip).toBe("wave_1");
  });
  it("returns null when the model has no fitting clip", () => {
    expect(pickClip([], "cheer")).toBeNull();
    expect(pickClip(["sad_1"], "cheer")).toBeNull();
  });
});

describe("nextClip", () => {
  beforeEach(resetClipMemory);
  it("remembers the last clip per character", () => {
    const r = seq(0, 0, 0, 0);
    const a = nextClip("barfi", BARFI, "cheer", r)!.clip;
    const b = nextClip("barfi", BARFI, "cheer", r)!.clip;
    expect(b).not.toBe(a);
    // another character has its own memory
    expect(nextClip("ali", BARFI, "cheer", r)!.clip).toBe(a);
  });
  it("never plays the same clip twice in a row over many picks", () => {
    let prev = "";
    for (let i = 0; i < 200; i++) {
      const c = nextClip("aida", BARFI, i % 3 ? "cheer" : "dance")!.clip;
      expect(c).not.toBe(prev);
      prev = c;
    }
  });
});

describe("fallbackState", () => {
  it("maps moods to the SVG character's states", () => {
    expect(fallbackState("cheer")).toBe("correct");
    expect(fallbackState("celebrate")).toBe("complete");
    expect(fallbackState("dance")).toBe("complete");
    expect(fallbackState("sad")).toBe("wrong");
    expect(fallbackState("unknown")).toBe("idle");
  });
});
