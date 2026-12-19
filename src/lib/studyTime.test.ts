import { describe, expect, it } from "vitest";
import { IDLE_MS, addStudy, createStudyClock, dayIn, mergeStudy, splitByDay } from "./studyTime";
import { mergeProgress, parseProgress } from "./progress";
import { freshProgress, SYNCED_KEYS, syncedOf } from "../store";

const kabul = dayIn("Asia/Kabul"); // UTC+4:30, no DST
const ny = dayIn("America/New_York");
const at = (iso: string) => Date.parse(iso);
const S = 1000, MIN = 60 * S;

/** A clock driven by hand: `t` is the current time. */
function clock(start: string, dayOf = kabul) {
  let t = at(start);
  const c = createStudyClock({ now: () => t, dayOf });
  return { c, wait: (ms: number) => { t += ms; }, poke: () => c.activity() };
}

describe("study clock", () => {
  it("counts only while a run is open", () => {
    const { c, wait } = clock("2026-12-18T08:00:00Z");
    wait(5 * MIN); // browsing, no run
    c.setStudying(true); wait(30 * S); c.activity(); wait(20 * S);
    c.setStudying(false); wait(10 * MIN);
    expect(c.take()).toEqual({ "2026-12-18": 50 });
    expect(c.take()).toEqual({});
  });

  it("pauses while the app is hidden (backgrounded) and resumes when it is back", () => {
    const { c, wait, poke } = clock("2026-12-18T08:00:00Z");
    c.setStudying(true); wait(40 * S); poke();
    c.setVisible(false); wait(30 * MIN);
    c.setVisible(true); wait(20 * S);
    expect(c.take()).toEqual({ "2026-12-18": 60 });
  });

  it("stops counting a minute after the last tap, and starts again on the next one", () => {
    const { c, wait, poke } = clock("2026-12-18T08:00:00Z");
    c.setStudying(true); wait(10 * S); poke();
    expect(c.counting()).toBe(true);
    wait(5 * MIN); // idle: only IDLE_MS after the tap counts
    expect(c.counting()).toBe(false);
    poke(); wait(15 * S); poke();
    expect(c.take()).toEqual({ "2026-12-18": 10 + IDLE_MS / S + 15 });
  });

  it("splits a session across local midnight", () => {
    // 23:59:30 to 00:00:40 in Kabul (19:29:30 to 19:30:40 UTC).
    const { c, wait, poke } = clock("2026-12-17T19:29:30Z");
    c.setStudying(true);
    for (let i = 0; i < 7; i++) { wait(10 * S); poke(); }
    expect(c.take()).toEqual({ "2026-12-17": 30, "2026-12-18": 40 });
  });

  it("uses the learner's own day, not UTC", () => {
    // 21:00 UTC is already the next day in Kabul, but still the same day in New York.
    const a = createStudyClock({ now: () => at("2026-12-17T21:00:00Z"), dayOf: kabul });
    a.setStudying(true);
    expect(a.take(at("2026-12-17T21:00:30Z"))).toEqual({ "2026-12-18": 30 });
    const b = createStudyClock({ now: () => at("2026-12-17T21:00:00Z"), dayOf: ny });
    b.setStudying(true);
    expect(b.take(at("2026-12-17T21:00:30Z"))).toEqual({ "2026-12-17": 30 });
  });

  it("keeps the part of a second it has not reported yet", () => {
    const { c, wait, poke } = clock("2026-12-18T08:00:00Z");
    c.setStudying(true); wait(1500); poke();
    expect(c.take()).toEqual({ "2026-12-18": 1 });
    wait(1500); poke();
    expect(c.take()).toEqual({ "2026-12-18": 2 });
  });
});

describe("splitByDay", () => {
  it("splits at midnight in a time zone with DST (23-hour day)", () => {
    // New York, 2026-03-08 is 23 hours long (clocks go forward at 2:00).
    const out = splitByDay(at("2026-03-08T04:30:00Z"), at("2026-03-09T04:30:00Z"), ny); // 23:30 Mar 7 → 00:30 Mar 9 EDT
    expect(out).toEqual({ "2026-03-07": 30 * MIN, "2026-03-08": 23 * 60 * MIN, "2026-03-09": 30 * MIN });
  });
  it("returns nothing for an empty span", () => {
    expect(splitByDay(5, 5, kabul)).toEqual({});
  });
});

describe("study log", () => {
  it("adds seconds and runs per day, caps a day at 24 hours and drops old days", () => {
    let log = addStudy({}, { "2026-12-18": { s: 90 } }, "2026-12-18");
    log = addStudy(log, { "2026-12-18": { s: 30, l: 1 }, "2026-12-17": { l: 2 } }, "2026-12-18");
    expect(log).toEqual({ "2026-12-18": { s: 120, l: 1 }, "2026-12-17": { s: 0, l: 2 } });
    expect(addStudy({}, { "2026-12-18": { s: 99_999 } }, "2026-12-18")["2026-12-18"].s).toBe(86_400);
    expect(addStudy({ "2025-01-01": { s: 5, l: 1 } }, { "2026-12-18": { s: 1 } }, "2026-12-18")).toEqual({ "2026-12-18": { s: 1, l: 0 } });
  });
  it("merges two devices by the larger value per day", () => {
    expect(mergeStudy({ a: { s: 100, l: 1 }, b: { s: 5, l: 0 } }, { a: { s: 60, l: 2 }, c: { s: 7, l: 1 } }))
      .toEqual({ a: { s: 100, l: 2 }, b: { s: 5, l: 0 }, c: { s: 7, l: 1 } });
  });
  it("is synced: kept by the progress schema and merged on sign-in", () => {
    expect(SYNCED_KEYS).toContain("studyLog");
    const a = parseProgress({ ...freshProgress(), studyLog: { "2026-12-18": { s: 300, l: 1 } } });
    const b = parseProgress({ ...freshProgress(), studyLog: { "2026-12-18": { s: 120, l: 3 }, "2026-12-17": { s: 60, l: 1 } } });
    expect(mergeProgress(a, b).studyLog).toEqual({ "2026-12-18": { s: 300, l: 3 }, "2026-12-17": { s: 60, l: 1 } });
    expect(syncedOf(a).studyLog).toEqual({ "2026-12-18": { s: 300, l: 1 } });
  });
  it("old copies without a log still load, and a broken log is dropped instead of failing", () => {
    expect(parseProgress(freshProgress()).studyLog).toBeUndefined();
    expect(mergeProgress(parseProgress(freshProgress()), parseProgress(freshProgress())).studyLog).toBeUndefined();
    expect(parseProgress({ ...freshProgress(), studyLog: "nope" }).studyLog).toBeUndefined();
  });
});
