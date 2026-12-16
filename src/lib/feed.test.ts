import { beforeEach, describe, expect, it } from "vitest";
import {
  ago, enqueue, feedEvents, feedIcon, highlightScore, isReaction, leagueEvents, normUsername, rankHighlights, significance, toggleReaction, topReactions,
  HIGHLIGHTS_PER_USER, MAX_OUTBOX, REACTIONS, USERNAME_RE, type FeedDraft, type FeedSnapshot, type Rankable, type ReactionState,
} from "./feed";
import { useSocial } from "./socialStore";
import { useStore, type RunResult } from "../store";
import { addDays, today } from "./text";

const snap = (p: Partial<FeedSnapshot> = {}): FeedSnapshot => ({ streak: 0, level: 1, xp: 0, achievements: [], sections: [], courses: [], ...p });
const DAY = "2026-12-16";
const keys = (ds: FeedDraft[]) => ds.map((d) => d.key);

describe("feed: which moments become posts", () => {
  it("posts streak milestones once, with the day in the key so a new streak can post again", () => {
    expect(keys(feedEvents(snap({ streak: 6 }), snap({ streak: 7 }), DAY))).toEqual(["streak-7-2026-12-16"]);
    expect(feedEvents(snap({ streak: 7 }), snap({ streak: 8 }), DAY)).toEqual([]);
    expect(keys(feedEvents(snap({ streak: 99 }), snap({ streak: 100 }), DAY))).toEqual(["streak-100-2026-12-16"]);
    expect(keys(feedEvents(snap({ streak: 364 }), snap({ streak: 365 }), DAY))).toEqual(["streak-365-2026-12-16"]);
    // 3 days is too small for the feed (it still celebrates in the lesson).
    expect(feedEvents(snap({ streak: 2 }), snap({ streak: 3 }), DAY)).toEqual([]);
  });
  it("posts only the biggest streak milestone of one moment", () => {
    expect(keys(feedEvents(snap({ streak: 13 }), snap({ streak: 31 }), DAY))).toEqual(["streak-30-2026-12-16"]);
  });
  it("posts every fifth level, once", () => {
    expect(keys(feedEvents(snap({ level: 9 }), snap({ level: 10 }), DAY))).toEqual(["level-10"]);
    expect(feedEvents(snap({ level: 10 }), snap({ level: 11 }), DAY)).toEqual([]);
    expect(keys(feedEvents(snap({ level: 4 }), snap({ level: 12 }), DAY))).toEqual(["level-10"]);
    expect(feedEvents(snap({ level: 1 }), snap({ level: 4 }), DAY)).toEqual([]);
  });
  it("posts total XP records", () => {
    expect(keys(feedEvents(snap({ xp: 950 }), snap({ xp: 1020 }), DAY))).toEqual(["xp-1000"]);
    expect(feedEvents(snap({ xp: 1020 }), snap({ xp: 1200 }), DAY)).toEqual([]);
  });
  it("posts new achievements, but not the ones another post of the same moment already says", () => {
    const a = feedEvents(snap({ streak: 6, achievements: ["first-lesson"] }), snap({ streak: 7, achievements: ["first-lesson", "streak7", "combo-starter"] }), DAY);
    expect(keys(a)).toEqual(["streak-7-2026-12-16", "ach-combo-starter"]);
    expect(a[1].meta).toEqual({ achievement: "combo-starter" });
    // Without the streak post (e.g. a retro unlock), the achievement posts on its own.
    expect(keys(feedEvents(snap({ streak: 7 }), snap({ streak: 7, achievements: ["streak7"] }), DAY))).toEqual(["ach-streak7"]);
    const xp = feedEvents(snap({ xp: 990 }), snap({ xp: 1005, achievements: ["xp1000"] }), DAY);
    expect(keys(xp)).toEqual(["xp-1000"]);
  });
  it("posts finished sections and courses; the last section of a finished course is the course post", () => {
    const mid = feedEvents(snap({ sections: [] }), snap({ sections: ["en:0"] }), DAY);
    expect(keys(mid)).toEqual(["section-en-0"]);
    expect(mid[0]).toMatchObject({ kind: "section", value: 1, meta: { course: "en", section: 0 } });
    const done = feedEvents(snap({ sections: ["en:0", "en:1"] }), snap({ sections: ["en:0", "en:1", "en:2"], courses: ["en"], achievements: ["graduate"] }), DAY);
    expect(keys(done)).toEqual(["course-en"]);
    expect(done[0].meta).toEqual({ course: "en" });
  });
  it("posts nothing when nothing changed", () => {
    const s = snap({ streak: 40, level: 12, xp: 3000, achievements: ["xp100"], sections: ["code:0"], courses: ["ds"] });
    expect(feedEvents(s, s, DAY)).toEqual([]);
  });
});

describe("feed: league posts", () => {
  const last = { league: "silver" as const, rank: 2, size: 12, xp: 400, week: "2026-12-07" };
  it("posts a top-3 finish and a promotion", () => {
    const ds = leagueEvents(last, "gold", "2026-12-14");
    expect(keys(ds)).toEqual(["league-top-2026-12-07", "league-up-2026-12-14"]);
    expect(ds[0]).toMatchObject({ kind: "league-top", value: 2, meta: { league: "silver", rank: 2 } });
    expect(ds[1]).toMatchObject({ kind: "league-up", meta: { league: "gold" } });
  });
  it("posts nothing for a tiny table, no XP, a lower rank, staying or no last week", () => {
    expect(leagueEvents({ ...last, size: 2 }, "silver", "2026-12-14")).toEqual([]);
    expect(leagueEvents({ ...last, xp: 0 }, "silver", "2026-12-14")).toEqual([]);
    expect(leagueEvents({ ...last, rank: 4 }, "silver", "2026-12-14")).toEqual([]);
    expect(leagueEvents({ ...last, rank: 9 }, "bronze", "2026-12-14")).toEqual([]);
    expect(leagueEvents(null, "gold", "2026-12-14")).toEqual([]);
  });
});

describe("feed: dedupe", () => {
  const d = (key: string, at = 1): FeedDraft => ({ kind: "achievement", key, value: 1, meta: {}, at });
  it("queues a key once, skips keys already posted, keeps the newest when full", () => {
    expect(keys(enqueue([d("a")], [], [d("a"), d("b"), d("b")]))).toEqual(["a", "b"]);
    expect(keys(enqueue([], ["a"], [d("a"), d("c")]))).toEqual(["c"]);
    const many = Array.from({ length: MAX_OUTBOX + 5 }, (_, i) => d(`k${i}`));
    const q = enqueue([], [], many);
    expect(q.length).toBe(MAX_OUTBOX);
    expect(q[0].key).toBe("k5");
  });
  it("the social store never queues a moment twice and forgets posted ones from the outbox", () => {
    useSocial.setState({ outbox: [], posted: [], mine: [] });
    useSocial.getState().record([d("streak-7-x"), d("level-10")]);
    useSocial.getState().record([d("streak-7-x")]);
    expect(keys(useSocial.getState().outbox)).toEqual(["streak-7-x", "level-10"]);
    useSocial.getState().markPosted(["streak-7-x"]);
    expect(keys(useSocial.getState().outbox)).toEqual(["level-10"]);
    useSocial.getState().record([d("streak-7-x")]); // already on the server
    expect(keys(useSocial.getState().outbox)).toEqual(["level-10"]);
    expect(keys(useSocial.getState().mine)).toEqual(["streak-7-x", "level-10"]);
  });
});

describe("feed: posts come from finished runs", () => {
  beforeEach(() => {
    localStorage.clear();
    useStore.getState().reset();
    useStore.setState({ sessions: [], profile: { name: "T", level: null, reason: null, goal: 1 } });
    useSocial.setState({ outbox: [], posted: [], mine: [] });
  });
  const run = (p: Partial<RunResult> = {}): RunResult => ({ sessionId: "s1", kind: "lesson", itemId: "variables", course: "code", passed: true, correct: 6, answered: 6, mistakes: 0, maxCombo: 6, comboBonus: 4, ...p });

  it("a 7th day in a row posts the streak, once, even if the finish runs twice", () => {
    useStore.setState({ streak: { count: 6, last: addDays(today(), -1) }, bestStreak: 6, achievements: ["first-lesson", "three-days"] });
    useStore.getState().finishRun(run());
    useStore.getState().finishRun(run());
    const k = keys(useSocial.getState().outbox);
    expect(k).toContain(`streak-7-${today()}`);
    expect(k).not.toContain("ach-streak7"); // said by the streak post
    expect(k.filter((x) => x.startsWith("streak-")).length).toBe(1);
  });
  it("the first lesson posts its achievement; a failed run posts nothing", () => {
    useStore.getState().finishRun(run({ sessionId: "fail", passed: false, maxCombo: 0, comboBonus: 0 }));
    expect(useSocial.getState().outbox).toEqual([]);
    useStore.getState().finishRun(run({ sessionId: "ok" }));
    expect(keys(useSocial.getState().outbox)).toContain("ach-first-lesson");
  });
});

describe("feed: significance and community highlights", () => {
  const NOW = Date.parse("2026-12-16T12:00:00Z");
  const hoursAgo = (h: number) => new Date(NOW - h * 3_600_000).toISOString();
  const ev = (id: string, p: Partial<Rankable> = {}): Rankable => ({ id, user_id: id, kind: "streak", value: 30, meta: {}, created_at: hoursAgo(1), total: 0, ...p });

  it("ranks bigger moments higher", () => {
    expect(significance("streak", 365)).toBeGreaterThan(significance("streak", 100));
    expect(significance("streak", 100)).toBeGreaterThan(significance("streak", 30));
    expect(significance("course", 1)).toBeGreaterThan(significance("section", 1));
    expect(significance("league-top", 1, { league: "diamond", rank: 1 })).toBeGreaterThan(significance("league-top", 3, { league: "bronze", rank: 3 }));
    expect(significance("league-top", 1, { league: "gold", rank: 1 })).toBe(72); // as public.feed_significance computes it
    expect(significance("level", 50)).toBeGreaterThan(significance("level", 10));
    for (const k of ["streak", "level", "achievement", "section", "course", "league-up", "league-top", "xp"] as const) {
      const v = significance(k, 1_000_000, { league: "diamond" });
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(100);
    }
  });
  it("fades with age (half every 48 hours) and counts congratulations a little", () => {
    const fresh = highlightScore(ev("a", { created_at: hoursAgo(0) }), NOW);
    expect(highlightScore(ev("a", { created_at: hoursAgo(48) }), NOW)).toBeCloseTo(fresh / 2, 5);
    expect(highlightScore(ev("a", { total: 7 }), NOW)).toBeCloseTo(highlightScore(ev("a"), NOW) + 12, 5);
  });
  it("puts the most notable recent posts first, at most two per learner, within the last week", () => {
    const list = [
      ev("small", { value: 7, kind: "streak" }),
      ev("course", { kind: "course", value: 1, created_at: hoursAgo(1) }),
      ev("old365", { value: 365, created_at: hoursAgo(24 * 8) }),
      ev("week365", { value: 365, created_at: hoursAgo(24 * 6) }),
      ev("future", { value: 365, created_at: new Date(NOW + 3_600_000 * 5).toISOString() }),
      ev("busy1", { user_id: "busy", value: 100, created_at: hoursAgo(2) }), ev("busy2", { user_id: "busy", value: 100, created_at: hoursAgo(3) }), ev("busy3", { user_id: "busy", value: 100, created_at: hoursAgo(4) }),
    ];
    const ids = rankHighlights(list, NOW).map((e) => e.id);
    expect(ids[0]).toBe("course");
    expect(ids).not.toContain("old365");
    expect(ids).not.toContain("future");
    expect(ids.filter((x) => x.startsWith("busy")).length).toBe(HIGHLIGHTS_PER_USER);
    expect(ids.indexOf("busy1")).toBeLessThan(ids.indexOf("busy2")); // same moment, newer first
    expect(ids.at(-1)).toBe("week365"); // a 6-day-old 365 streak has faded below a fresh 7-day streak (20 vs 100/8)
    expect(rankHighlights(list, NOW, 2).length).toBe(2);
  });
  it("a congratulated post can overtake a slightly bigger one", () => {
    const ids = rankHighlights([ev("a", { kind: "section", value: 1 }), ev("b", { kind: "streak", value: 50, total: 15 })], NOW).map((e) => e.id);
    expect(ids).toEqual(["b", "a"]);
  });
});

describe("feed: congratulations", () => {
  const empty: ReactionState = { mine: null, total: 0, counts: {} };
  it("adds, changes and takes back one reaction per learner", () => {
    const a = toggleReaction(empty, "🎉");
    expect(a).toEqual({ mine: "🎉", total: 1, counts: { "🎉": 1 } });
    const b = toggleReaction(a, "🔥");
    expect(b).toEqual({ mine: "🔥", total: 1, counts: { "🔥": 1 } });
    const c = toggleReaction(b, "🔥");
    expect(c).toEqual({ mine: null, total: 0, counts: {} });
  });
  it("keeps other learners' reactions", () => {
    const others: ReactionState = { mine: null, total: 3, counts: { "🎉": 2, "❤️": 1 } };
    const mine = toggleReaction(others, "🎉");
    expect(mine).toEqual({ mine: "🎉", total: 4, counts: { "🎉": 3, "❤️": 1 } });
    expect(toggleReaction(mine, "💪")).toEqual({ mine: "💪", total: 4, counts: { "🎉": 2, "❤️": 1, "💪": 1 } });
    expect(toggleReaction(mine, "🎉")).toEqual(others);
    expect(others.counts["🎉"]).toBe(2); // never changes the state it was given
  });
  it("never goes below zero on stale data", () => {
    expect(toggleReaction({ mine: "👏", total: 0, counts: {} }, "👏")).toEqual({ mine: null, total: 0, counts: {} });
  });
  it("shows the most used emoji first", () => {
    expect(topReactions({ "❤️": 1, "🔥": 4, "🎉": 4, "💪": 2 })).toEqual(["🎉", "🔥", "💪"]);
    expect(topReactions({})).toEqual([]);
  });
  it("allows exactly the five emoji the database allows", () => {
    expect(REACTIONS).toEqual(["🎉", "🔥", "💪", "👏", "❤️"]);
    expect([...REACTIONS[4]].map((c) => c.codePointAt(0)!.toString(16))).toEqual(["2764", "fe0f"]);
    expect(isReaction("💩")).toBe(false);
    expect(isReaction("🎉")).toBe(true);
  });
});

describe("feed: showing a post", () => {
  it("says how long ago", () => {
    const now = Date.parse("2026-12-16T12:00:00Z");
    expect(ago("2026-12-16T11:59:30Z", now)).toEqual({ unit: "now", n: 0 });
    expect(ago("2026-12-16T11:55:00Z", now)).toEqual({ unit: "min", n: 5 });
    expect(ago("2026-12-16T09:00:00Z", now)).toEqual({ unit: "hour", n: 3 });
    expect(ago("2026-12-14T12:00:00Z", now)).toEqual({ unit: "day", n: 2 });
    expect(ago("2026-12-01T12:00:00Z", now)).toEqual({ unit: "week", n: 2 });
    expect(ago("not a date", now)).toEqual({ unit: "now", n: 0 });
  });
  it("picks an illustration for every kind", () => {
    expect(feedIcon("streak", {})).toBe("flame");
    expect(feedIcon("league-up", { league: "ruby" })).toBe("league-ruby");
    expect(feedIcon("league-top", { rank: 2 })).toBe("medal-silver");
    expect(feedIcon("achievement", {}, "bolt")).toBe("bolt");
  });
  it("checks usernames like the database", () => {
    expect(normUsername("  @Aziz_1 ")).toBe("aziz_1");
    expect(USERNAME_RE.test("aziz_1")).toBe(true);
    expect(USERNAME_RE.test("ab")).toBe(false);
    expect(USERNAME_RE.test("عزیز")).toBe(false);
    expect(USERNAME_RE.test("a".repeat(21))).toBe(false);
  });
});
