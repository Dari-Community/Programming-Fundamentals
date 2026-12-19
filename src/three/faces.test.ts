import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { FACE_SETS, TIMELINES, eventsBetween, faceAt, timelinesFor } from "./faces";
import { MOMENT_MOOD, loops } from "./moments";
import { faceUrl, glbUrl, modelName } from "./support";

const clipsOf = (file: string) => {
  const b = readFileSync(file); const n = b.readUInt32LE(12);
  return (JSON.parse(b.subarray(20, 20 + n).toString("utf8")).animations ?? []).map((a: { name: string }) => a.name) as string[];
};
const MOODS = ["idle", "cheer", "celebrate", "wave", "dance", "sad", "think", "surprised", "clap", "encourage"];

describe("3D character assets", () => {
  for (const f of readdirSync("public/3d").filter((x) => x.endsWith(".glb"))) {
    it(`${f} has at least 3 clips in every mood, each with a face timeline`, () => {
      const clips = clipsOf(`public/3d/${f}`);
      for (const m of MOODS) expect(clips.filter((c) => new RegExp(`^${m}_\\d+$`).test(c)).length, `${f} ${m}`).toBeGreaterThanOrEqual(3);
      for (const c of clips) expect(TIMELINES.faces[c], c).toBeTruthy();
    });
  }
  it("every character with a face set has all ten face textures (and its flattened normal map), and Barfi has his", () => {
    expect(FACE_SETS.has("barfi")).toBe(true);
    for (const [who, set] of FACE_SETS) {
      for (const f of TIMELINES.faces_list) expect(existsSync(`public/3d/faces/${set.files?.[f] ?? `${who}-face-${f}.jpg`}`), `${who} ${f}`).toBe(true);
      if (set.normalMap) expect(existsSync(`public/3d/faces/${set.normalMap}`), `${who} normal`).toBe(true);
      const tl = timelinesFor(who);
      for (const keys of Object.values(tl.faces)) for (const k of keys) expect(TIMELINES.faces_list, `${who} ${k.face}`).toContain(k.face);
    }
  });
});

describe("face timelines", () => {
  it("open-mouth faces and blinks are used, not a shut mouth", () => {
    const used = new Set(Object.values(TIMELINES.faces).flat().map((k) => k.face));
    for (const f of ["grin", "laugh", "smile_blink", "grin_blink", "surprised", "sad"]) expect(used.has(f)).toBe(true);
  });
  it("holds a key until the next one", () => {
    expect(faceAt("cheer_1", 0)).toBe("grin");
    expect(faceAt("cheer_1", 0.5)).toBe("laugh");
    expect(faceAt("nope_1", 1)).toBeNull();
  });
  it("fires confetti once per crossing, again after a loop, and `once` events only once per play", () => {
    const once = new Set<number>();
    expect(eventsBetween("celebrate_1", -1, 0.1, once)).toHaveLength(0);
    expect(eventsBetween("celebrate_1", 0.1, 0.7, once).map((e) => e.type)).toEqual(["confetti"]);
    expect(eventsBetween("celebrate_1", 0.7, 0.8, once)).toHaveLength(0);
    const d = new Set<number>();
    expect(eventsBetween("dance_1", -1, 0, d)).toHaveLength(1);
    expect(eventsBetween("dance_1", 2.9, 0.05, d)).toHaveLength(0); // looped: the dance's confetti was once
  });
  it("celebrations carry confetti", () => {
    for (const c of ["celebrate_1", "celebrate_2", "celebrate_3"]) expect(TIMELINES.events[c]?.some((e) => e.type === "confetti")).toBe(true);
  });
});

describe("moments and models", () => {
  it("maps each moment to its own mood", () => {
    expect(MOMENT_MOOD.lessonComplete).toBe("celebrate");
    expect(MOMENT_MOOD.wrong).toBe("sad");
    expect(MOMENT_MOOD.lessonStart).toBe("wave");
    expect(MOMENT_MOOD.hint).toBe("think");
    expect(MOMENT_MOOD.friendsIdle).toBe("idle");
    expect(MOMENT_MOOD.friendsTap).toBe("cheer");
    expect(loops("idle") && loops("dance") && loops("think")).toBe(true);
    expect(loops("cheer") || loops("sad") || loops("celebrate")).toBe(false);
  });
  it("uses the renamed guides' models (ali -> saad, aryan -> zaid)", () => {
    expect(modelName("ali")).toBe("saad");
    expect(modelName("aryan")).toBe("zaid");
    expect(glbUrl("ali")).toMatch(/\/3d\/saad\.glb$/);
    expect(faceUrl("barfi", "grin")).toMatch(/\/3d\/faces\/barfi-face-grin\.jpg$/);
  });
});
