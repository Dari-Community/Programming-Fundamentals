import { describe, expect, it } from "vitest";
import { getOutline } from "../content";
import {
  streakShareMilestone, reachedStreaks, tracksOf, doneTracks, newTracks, runShareMoments, markSeen, unseen, momentKey,
  certFor, setCertName, readShare, streakKey, type KV,
} from "./milestones";
import { toSolarHijri, formatDate, formatRange, trackNameEn, num } from "./text";
import { jpegToPdf } from "./pdf";

const memKV = (): KV => { const m = new Map<string, string>(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) }; };

describe("streak share milestones", () => {
  it("fires on 7, 14, 30, 50, 100 and 365 days only", () => {
    expect(streakShareMilestone(6, 7)).toBe(7);
    expect(streakShareMilestone(13, 14)).toBe(14);
    expect(streakShareMilestone(29, 30)).toBe(30);
    expect(streakShareMilestone(99, 100)).toBe(100);
    expect(streakShareMilestone(364, 365)).toBe(365);
    expect(streakShareMilestone(7, 8)).toBeNull();
    expect(streakShareMilestone(2, 3)).toBeNull();
    expect(streakShareMilestone(30, 30)).toBeNull();
  });
  it("takes the biggest milestone when a jump crosses several", () => {
    expect(streakShareMilestone(0, 400)).toBe(365);
    expect(streakShareMilestone(12, 31)).toBe(30);
  });
  it("lists reached milestones for the gallery", () => {
    expect(reachedStreaks(45)).toEqual([7, 14, 30]);
    expect(reachedStreaks(6)).toEqual([]);
  });
});

describe("tracks", () => {
  const en = getOutline("en", "fa"), code = getOutline("code", "fa");
  it("groups consecutive sections of one level into a track", () => {
    const a1 = tracksOf(en)[0];
    expect(a1.key).toBe("en:a1-1");
    expect(a1.sections).toEqual(["a1-1", "a1-2", "a1-3"]);
    expect(a1.finals).toEqual(["final-a1-1", "final-a1-2", "final-a1-3"]);
    expect(tracksOf(code)[0].sections).toEqual(["basics-1", "basics-2", "web"]);
    expect(trackNameEn("en", tracksOf(en)[0].level)).toBe("English A1");
    expect(trackNameEn("code", tracksOf(code)[0].level)).toBe("Python Basics");
  });
  it("is done only when every section final in it is passed", () => {
    expect(doneTracks(en, ["final-a1-1", "final-a1-2"]).map((t) => t.key)).toEqual([]);
    expect(doneTracks(en, ["final-a1-1", "final-a1-2", "final-a1-3"]).map((t) => t.key)).toEqual(["en:a1-1"]);
  });
  it("reports only the tracks a run newly finished", () => {
    const before = ["final-a1-1", "final-a1-2"], after = [...before, "final-a1-3"];
    expect(newTracks(en, before, after).map((t) => t.key)).toEqual(["en:a1-1"]);
    expect(newTracks(en, after, [...after, "exam-en-01"]).map((t) => t.key)).toEqual([]);
  });
});

describe("share moments are offered once", () => {
  const en = getOutline("en", "fa");
  const run = (o: Partial<Parameters<typeof runShareMoments>[0]> = {}) => ({
    course: en, passed: true, streakBefore: 6, streakAfter: 7, item: null, firstTime: false, completedBefore: [], completedAfter: [], ...o,
  });
  it("offers a streak milestone, then never again", () => {
    const kv = memKV();
    const first = runShareMoments(run(), kv);
    expect(first).toEqual([{ kind: "streak", days: 7 }]);
    markSeen(first.map(momentKey), kv);
    expect(runShareMoments(run(), kv)).toEqual([]);
    expect(unseen([streakKey(14)], kv)).toEqual([streakKey(14)]);
  });
  it("offers nothing for a failed run", () => {
    expect(runShareMoments(run({ passed: false }), memKV())).toEqual([]);
  });
  it("offers a unit card for a unit exam passed for the first time, not for a replay or a section final", () => {
    const kv = memKV();
    const exam = { kind: "exam", unit: 0 };
    expect(runShareMoments(run({ streakBefore: 2, streakAfter: 3, item: exam, firstTime: true }), kv)).toEqual([{ kind: "unit", course: "en", unit: 0, unitId: en.units[0].id }]);
    expect(runShareMoments(run({ streakBefore: 2, streakAfter: 3, item: exam, firstTime: false }), kv)).toEqual([]);
    expect(runShareMoments(run({ streakBefore: 2, streakAfter: 3, item: { ...exam, scope: "final" }, firstTime: true }), kv)).toEqual([]);
    expect(runShareMoments(run({ streakBefore: 2, streakAfter: 3, item: { kind: "lesson", unit: 0 }, firstTime: true }), kv)).toEqual([]);
  });
  it("puts a finished track's certificate first", () => {
    const before = ["final-a1-1", "final-a1-2"];
    const got = runShareMoments(run({ completedBefore: before, completedAfter: [...before, "final-a1-3"], item: { kind: "exam", unit: 24, scope: "final" }, firstTime: true }), memKV());
    expect(got[0]).toEqual({ kind: "track", course: "en", track: "en:a1-1" });
    expect(got[1]).toEqual({ kind: "streak", days: 7 });
  });
});

describe("certificates", () => {
  it("get one stable, readable id and keep the day they were earned", () => {
    const kv = memKV();
    const a = certFor("en:a1-1", "2026-12-18", kv);
    expect(a.id).toMatch(/^BRF-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);
    expect(certFor("en:a1-1", "2027-01-01", kv)).toEqual(a);
    const b = certFor("code:basics-1", "2026-12-19", kv);
    expect(b.id).not.toBe(a.id);
    setCertName("en:a1-1", "Maryam", kv);
    expect(readShare(kv).certs["en:a1-1"]).toEqual({ ...a, name: "Maryam" });
  });
  it("never reuses an id already given", () => {
    const kv = memKV();
    let n = 0; const seq = [0, 0, 0, 0, 0, 0, 0, 0, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5];
    const rand = () => seq[n++ % seq.length];
    const a = certFor("a", "2026-01-01", kv, () => 0);
    const b = certFor("b", "2026-01-01", kv, rand);
    expect(b.id).not.toBe(a.id);
  });
});

describe("dates", () => {
  it("converts to the solar calendar used in Afghanistan", () => {
    expect(toSolarHijri(2026, 12, 18)).toEqual({ y: 1405, m: 9, d: 27 });
    expect(toSolarHijri(2026, 3, 21)).toEqual({ y: 1405, m: 1, d: 1 });
    expect(toSolarHijri(2025, 3, 20)).toEqual({ y: 1403, m: 12, d: 30 });
  });
  it("writes dates with Afghan month names and the Gregorian date too", () => {
    expect(formatDate("2026-12-18", "fa")).toEqual({ local: "۲۷ قوس ۱۴۰۵", gregorian: "۱۸ دسمبر ۲۰۲۶" });
    expect(formatDate("2026-12-18", "ps").local).toBe("۲۷ لیندۍ ۱۴۰۵");
    expect(formatDate("2026-12-18", "en")).toEqual({ local: "18 December 2026", gregorian: "18 December 2026" });
    expect(formatRange("2026-12-12", "2026-12-18", "fa")).toBe("۲۱ – ۲۷ قوس ۱۴۰۵");
    expect(formatRange("2026-12-19", "2026-12-25", "en")).toBe("19 – 25 December 2026");
    expect(num("ps", 30)).toBe("۳۰");
  });
});

describe("pdf", () => {
  it("wraps a JPEG in a valid one-page A4 landscape PDF", () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 1, 2, 3, 0xff, 0xd9]);
    const pdf = jpegToPdf(jpeg, 300, 212);
    const text = new TextDecoder("latin1").decode(pdf);
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    expect(text).toContain("/MediaBox [0 0 841.89 595.28]");
    expect(text).toContain("/Width 300 /Height 212");
    expect(text.trimEnd().endsWith("%%EOF")).toBe(true);
    // Every xref offset points at its object.
    const start = Number(/startxref\n(\d+)/.exec(text)![1]);
    expect(text.slice(start, start + 4)).toBe("xref");
    const offsets = [...text.slice(start).matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
    offsets.forEach((o, i) => expect(text.slice(o, o + `${i + 1} 0 obj`.length)).toBe(`${i + 1} 0 obj`));
  });
});
