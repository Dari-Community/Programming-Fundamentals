import { beforeEach, describe, expect, it } from "vitest";
import { comboHit, comboMiss, comboTier, milestoneAt, startCombo, celebrates, celebrationLevel, showsMeter, noticesBreak, MAX_COMBO_BONUS, COMBO_MILESTONES, type Combo } from "./combo";
import { levelOf, xpAtLevel, xpForLevel, MAX_LEVEL } from "./levels";
import { computeRewards, BONUS, PRACTICE_SESSIONS_PER_DAY } from "./rewards";
import { XP } from "./config";
import { DAILY_POOL, WEEKLY_POOL, canClaim, pickQuests, questViews, questById } from "./quests";
import { ACHIEVEMENTS, hasPerfectWeek, newlyUnlocked, type AchStats } from "./achievements";
import { dueCards, difficultCards, intervalFor, mergeDecks, recordInDeck, reviewCard, trimDeck, INTERVALS } from "./srs";
import { clampWeeklyXp, moveFor, nextLeague, rankRows, zones, MAX_WEEKLY_XP, MAX_XP_PER_SYNC, MIN_PROMOTE_XP } from "./league";
import { buyProblem, ownedAccessories, MAX_FREEZES } from "./shop";
import { arrangementCorrect, deriveExercises, sameSentence, plain } from "./exercises";
import { addDays, weekStart } from "./text";
import { useStore, gemsOf, dailyOf, weekXp, freshProgress, type RunResult } from "../store";
import { parseProgress, mergeProgress } from "./progress";
import type { Lesson } from "../content/schema";
import { today } from "./text";

const hits = (n: number, c: Combo = startCombo()) => { for (let i = 0; i < n; i++) c = comboHit(c).combo; return c; };

describe("combo", () => {
  it("counts right answers in a row and resets on a wrong one", () => {
    const c = hits(4);
    expect(c.count).toBe(4);
    const { combo, broke } = comboMiss(c);
    expect(combo.count).toBe(0);
    expect(combo.max).toBe(4);
    expect(broke).toBe(4);
    expect(comboMiss(startCombo()).broke).toBe(0);
  });
  it("hits the milestones 2, 3, 5, 7, 10, 15, 20 and every 5 after", () => {
    expect(COMBO_MILESTONES.map((m) => m.at)).toEqual([2, 3, 5, 7, 10, 15, 20]);
    expect([1, 4, 6, 8, 21, 24].map((n) => milestoneAt(n))).toEqual([null, null, null, null, null, null]);
    expect(milestoneAt(25)?.tier).toBe(7);
    expect(milestoneAt(30)?.tier).toBe(7);
    expect([0, 1, 2, 3, 4, 5, 9, 10, 14, 15, 19, 20, 50].map(comboTier)).toEqual([0, 0, 1, 2, 2, 3, 4, 5, 5, 6, 6, 7, 7]);
  });
  it("celebrates only every 5 in a row, and grows at 10, 15, 20+", () => {
    expect([1, 2, 3, 4, 6, 7, 9, 11, 14].some(celebrates)).toBe(false);
    expect([5, 10, 15, 20, 25, 100].every(celebrates)).toBe(true);
    expect(celebrates(0)).toBe(false);
    expect([5, 10, 15, 20, 25, 50].map(celebrationLevel)).toEqual([1, 2, 3, 4, 4, 4]);
    expect([0, 2, 3, 4].some(showsMeter)).toBe(false);
    expect(showsMeter(5) && showsMeter(6)).toBe(true);
    expect(noticesBreak(4)).toBe(false);
    expect(noticesBreak(5)).toBe(true);
  });
  it("adds milestone bonus but never more than the cap per session", () => {
    expect(hits(2).bonus).toBe(1);
    expect(hits(5).bonus).toBe(1 + 1 + 2);
    expect(hits(200).bonus).toBe(MAX_COMBO_BONUS);
    // breaking and rebuilding a combo again and again still cannot pass the cap
    let c = startCombo();
    for (let round = 0; round < 50; round++) c = comboMiss(hits(3, c)).combo;
    expect(c.bonus).toBe(MAX_COMBO_BONUS);
  });
});

describe("levels", () => {
  it("starts at level 1 and needs more XP for each level", () => {
    expect(levelOf(0)).toMatchObject({ level: 1, into: 0, need: xpForLevel(1) });
    expect(levelOf(xpForLevel(1) - 1).level).toBe(1);
    expect(levelOf(xpForLevel(1)).level).toBe(2);
    expect(xpForLevel(5)).toBeGreaterThan(xpForLevel(4));
    expect(levelOf(xpAtLevel(10)).level).toBe(10);
    expect(levelOf(xpAtLevel(10) - 1).level).toBe(9);
    expect(levelOf(-50).level).toBe(1);
    expect(levelOf(1e9).level).toBe(MAX_LEVEL);
    const l = levelOf(xpAtLevel(3) + 10);
    expect(l.pct).toBeCloseTo(10 / xpForLevel(3));
  });
});

describe("rewards", () => {
  const base = { kind: "lesson" as const, passed: true, firstTime: true, mistakes: 0, answered: 8, comboBonus: 6 };
  it("pays base, perfect and combo bonus on a first completion", () => {
    expect(computeRewards(base)).toEqual({ base: XP.lesson, perfect: BONUS.perfect, combo: 6, unit: 0, total: XP.lesson + BONUS.perfect + 6, perfectRun: true });
    expect(computeRewards({ ...base, mistakes: 1 }).perfect).toBe(0);
  });
  it("caps the combo bonus", () => {
    expect(computeRewards({ ...base, comboBonus: 999 }).combo).toBe(MAX_COMBO_BONUS);
  });
  it("pays a replay only the flat replay XP, once a day, and never a combo bonus", () => {
    expect(computeRewards({ ...base, firstTime: false })).toMatchObject({ base: XP.replay, combo: 0, perfect: 0, total: XP.replay });
    expect(computeRewards({ ...base, firstTime: false, replayPaidToday: true }).total).toBe(0);
  });
  it("adds the unit bonus for the first exam pass, and nothing for a failed run", () => {
    expect(computeRewards({ ...base, kind: "exam", unitComplete: true }).unit).toBe(BONUS.unit);
    expect(computeRewards({ ...base, passed: false }).total).toBe(0);
  });
  it("pays practice a few times a day", () => {
    expect(computeRewards({ ...base, kind: "practice", firstTime: false, practicePaidToday: 0 }).total).toBe(BONUS.practice);
    expect(computeRewards({ ...base, kind: "practice", firstTime: false, practicePaidToday: PRACTICE_SESSIONS_PER_DAY }).total).toBe(0);
  });
});

describe("quests", () => {
  it("picks the same quests for the same day, with different metrics", () => {
    const a = pickQuests(DAILY_POOL, "2026-12-15", "code", 3), b = pickQuests(DAILY_POOL, "2026-12-15", "code", 3);
    expect(a).toEqual(b);
    expect(a.length).toBe(3);
    expect(new Set(a.map((id) => questById(id)!.metric)).size).toBe(3);
  });
  it("only offers quests the course can finish", () => {
    for (let i = 0; i < 30; i++) {
      const day = addDays("2026-01-01", i);
      expect(pickQuests(DAILY_POOL, day, "code", 3)).not.toContain("d-words10");
      expect(pickQuests(DAILY_POOL, day, "en", 3)).not.toContain("d-code1");
    }
    expect(pickQuests(WEEKLY_POOL, "2026-12-14", "en", 2).length).toBe(2);
  });
  it("claims only finished, unclaimed quests of today", () => {
    const ids = ["d-lessons3", "d-correct20"];
    expect(canClaim("d-lessons3", ids, { lessons: 3 }, [])).toBe(true);
    expect(canClaim("d-lessons3", ids, { lessons: 2 }, [])).toBe(false);
    expect(canClaim("d-lessons3", ids, { lessons: 5 }, ["d-lessons3"])).toBe(false);
    expect(canClaim("d-xp50", ids, { xp: 500 }, [])).toBe(false);
    const v = questViews(ids, { lessons: 9, correct: 4 }, []);
    expect(v[0]).toMatchObject({ value: 3, done: true, pct: 1 });
    expect(v[1]).toMatchObject({ value: 4, done: false, pct: 0.2 });
  });
});

describe("achievements", () => {
  const zero: AchStats = { lessons: 0, perfectLessons: 0, xp: 0, level: 1, bestStreak: 0, bestCombo: 0, examsPassed: 0, coursesTouched: 0, coursesComplete: 0, words: 0, codeLessons: 0, codeCoursesComplete: 0, perfectWeek: false, questsClaimed: 0 };
  it("has the required achievements, each with an icon and a reward", () => {
    const ids = ACHIEVEMENTS.map((a) => a.id);
    for (const id of ["first-lesson", "first-perfect", "xp100", "xp1000", "streak7", "streak30", "combo-master", "perfect-week", "vocab-explorer", "code-beginner", "code-expert"]) expect(ids).toContain(id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const a of ACHIEVEMENTS) { expect(a.icon).toBeTruthy(); expect(a.gems).toBeGreaterThan(0); }
  });
  it("unlocks only what the stats earn, and never twice", () => {
    expect(newlyUnlocked(zero, [])).toEqual([]);
    const s = { ...zero, lessons: 1, xp: 120, bestCombo: 16 };
    expect(newlyUnlocked(s, []).sort()).toEqual(["combo-master", "combo-starter", "first-lesson", "xp100"]);
    expect(newlyUnlocked(s, ["first-lesson", "xp100", "combo-starter", "combo-master"])).toEqual([]);
  });
  it("finds a perfect week only when all seven days met the goal", () => {
    const mon = weekStart("2026-12-16");
    expect(mon).toBe("2026-12-14");
    const h: Record<string, number> = {};
    for (let i = 0; i < 7; i++) h[addDays(mon, i)] = 25;
    expect(hasPerfectWeek(h, 20)).toBe(true);
    expect(hasPerfectWeek({ ...h, [addDays(mon, 3)]: 5 }, 20)).toBe(false);
  });
});

describe("spaced repetition", () => {
  it("moves through 0, 1, 3, 7, 14, 30 days and back to 0 on a mistake", () => {
    expect(INTERVALS).toEqual([0, 1, 3, 7, 14, 30]);
    let c = reviewCard(undefined, false, "2026-12-01");
    expect(c).toEqual({ b: 0, due: "2026-12-01", lapses: 1, seen: 1 });
    const dues = [];
    let day = "2026-12-01";
    for (let i = 0; i < 6; i++) { c = reviewCard(c, true, day); dues.push(c.due); day = c.due; }
    expect(dues).toEqual(["2026-12-02", "2026-12-05", "2026-12-12", "2026-12-26", "2027-01-25", "2027-02-24"]);
    expect(reviewCard(c, false, day)).toMatchObject({ b: 0, due: day, lapses: 2 });
  });
  it("brings often-missed cards back sooner", () => {
    expect(intervalFor(4, 0)).toBe(14);
    expect(intervalFor(4, 3)).toBeLessThan(14);
  });
  it("puts frequent mistakes and overdue cards first", () => {
    let d = recordInDeck({}, "a", false, "2026-12-01");
    d = recordInDeck(d, "b", false, "2026-12-01");
    d = recordInDeck(d, "b", false, "2026-12-01");
    d = recordInDeck(d, "c", true, "2026-12-01"); // a right answer does not create a card
    expect(Object.keys(d).sort()).toEqual(["a", "b"]);
    expect(dueCards(d, "2026-12-01")).toEqual(["b", "a"]);
    expect(difficultCards(d)[0]).toBe("b");
    d = recordInDeck(d, "a", true, "2026-12-01");
    expect(dueCards(d, "2026-12-01")).toEqual(["b"]);
  });
  it("stays small and merges by the copy with more reviews", () => {
    const big = Object.fromEntries(Array.from({ length: 50 }, (_, i) => [`q${i}`, { b: i % 6, due: "2026-12-01", lapses: i % 4, seen: 1 }]));
    expect(Object.keys(trimDeck(big, 10)).length).toBe(10);
    const m = mergeDecks({ x: { b: 1, due: "2026-12-02", lapses: 0, seen: 1 } }, { x: { b: 3, due: "2026-12-09", lapses: 0, seen: 3 } });
    expect(m.x.b).toBe(3);
  });
});

describe("leagues", () => {
  it("ranks by XP with stable ties", () => {
    const r = rankRows([{ user_id: "b", xp: 10 }, { user_id: "a", xp: 10 }, { user_id: "c", xp: 99 }]);
    expect(r.map((x) => [x.user_id, x.rank])).toEqual([["c", 1], ["a", 2], ["b", 3]]);
  });
  it("promotes the top and demotes the bottom fifth, with sensible small tables", () => {
    expect(zones(10, "gold")).toEqual({ promote: 2, demote: 2 });
    expect(zones(3, "gold")).toEqual({ promote: 1, demote: 0 });
    expect(zones(1, "gold")).toEqual({ promote: 0, demote: 0 });
    expect(zones(10, "bronze").demote).toBe(0);
    expect(zones(10, "diamond").promote).toBe(0);
    expect(nextLeague("bronze", 1, 10, 300)).toBe("silver");
    expect(nextLeague("bronze", 1, 10, MIN_PROMOTE_XP - 1)).toBe("bronze");
    expect(nextLeague("gold", 10, 10, 200)).toBe("silver");
    expect(nextLeague("gold", 5, 10, 200)).toBe("gold");
    expect(nextLeague("gold", 1, 1, 0)).toBe("silver"); // inactive all week
    expect(nextLeague("diamond", 1, 10, 900)).toBe("diamond");
    expect(nextLeague("bronze", 10, 10, 0)).toBe("bronze");
    expect(moveFor(1, 10, "ruby", 100)).toBe("up");
  });
  it("clamps weekly XP sent to the server", () => {
    expect(clampWeeklyXp(120, 0)).toBe(120);
    expect(clampWeeklyXp(99999, 0)).toBe(MAX_XP_PER_SYNC);
    expect(clampWeeklyXp(99999, MAX_WEEKLY_XP)).toBe(MAX_WEEKLY_XP);
    expect(clampWeeklyXp(-5, 10)).toBe(0);
  });
});

describe("shop rules", () => {
  const w = { gems: 100, freezes: 1, energyRefills: 0, owned: [] as string[] };
  it("needs enough gems and room", () => {
    expect(buyProblem(w, "freeze")).toBeNull();
    expect(buyProblem({ ...w, freezes: MAX_FREEZES }, "freeze")).toBe("full");
    expect(buyProblem({ ...w, gems: 10 }, "energy-refill")).toBe("gems");
    expect(buyProblem({ ...w, energyRefills: 3 }, "energy-refill")).toBe("full");
    expect(buyProblem({ ...w, owned: ["acc-medal"] }, "acc-medal")).toBe("owned");
    expect(buyProblem(w, "theme-night")).toBe("unknown"); // themes unlock by level since v0.10.0
    expect(buyProblem(w, "nope")).toBe("unknown");
    expect(ownedAccessories(["acc-medal"])).toEqual([0, 4]);
  });
});

describe("derived exercises", () => {
  const lesson = {
    title: "t", duration: "d", lead: "l",
    concept: [{ emoji: "👋", term: "Hello", meaning: "سلام" }, { emoji: "🙏", term: "Thank you", meaning: "تشکر" }, { emoji: "🚶", term: "Goodbye", meaning: "خداحافظ" }],
    sections: [{ title: "s", text: "x", phrases: [{ text: "Hello, Ali!", meaning: "سلام، علی!" }, { text: "Good morning, teacher.", meaning: "صبح بخیر" }, { text: "Thank you very much.", meaning: "بسیار تشکر." }] }],
    practice: [],
  } as unknown as Lesson;
  it("builds pairs from concepts and English exercises from phrases only", () => {
    const en = deriveExercises("en-hello", lesson, { english: true, speech: true, speaking: true });
    expect(en.map((x) => x.kind)).toEqual(["pairs", "arrange", "listen", "speak"]);
    const code = deriveExercises("loops", lesson, { english: false, speech: false, speaking: false });
    expect(code.map((x) => x.kind)).toEqual(["pairs"]);
    const arrange = en.find((x) => x.kind === "arrange")!;
    if (arrange.kind !== "arrange") throw new Error();
    // the distractors never repeat a word of the answer
    for (const w of arrange.extra) expect(arrange.words.map(plain)).not.toContain(plain(w));
    expect(arrangementCorrect(arrange.words, arrange.phrase.text)).toBe(true);
    expect(arrangementCorrect([...arrange.words].reverse(), arrange.phrase.text)).toBe(false);
    expect(deriveExercises("en-hello", lesson, { english: true, speech: true, speaking: true })).toEqual(en); // the same every time
  });
  it("accepts spoken sentences without punctuation and with a small slip", () => {
    expect(sameSentence("thank you very much", "Thank you very much.")).toEqual({ ok: true, almost: false });
    expect(sameSentence("thank you vary much", "Thank you very much.").ok).toBe(true);
    expect(sameSentence("good night", "Good morning, teacher.").ok).toBe(false);
    expect(sameSentence("", "Hi").ok).toBe(false);
  });
});

describe("finishing a run in the store (anti-exploit)", () => {
  beforeEach(() => { localStorage.clear(); useStore.getState().reset(); useStore.setState({ sessions: [], profile: { name: "T", level: null, reason: null, goal: 1 } }); });
  const run = (p: Partial<RunResult> = {}): RunResult => ({ sessionId: "s1", kind: "lesson", itemId: "variables", course: "code", passed: true, correct: 6, answered: 6, mistakes: 0, maxCombo: 6, comboBonus: 4, ...p });

  it("pays once per session id, even if finish runs twice", () => {
    const a = useStore.getState().finishRun(run());
    const xp = useStore.getState().xp;
    expect(a.duplicate).toBe(false);
    expect(a.rewards.total).toBe(XP.lesson + BONUS.perfect + 4);
    const b = useStore.getState().finishRun(run());
    expect(b.duplicate).toBe(true);
    expect(useStore.getState().xp).toBe(xp);
  });
  it("pays no combo bonus on replays and pays a replay once a day", () => {
    useStore.getState().finishRun(run());
    const x0 = useStore.getState().xp;
    const r2 = useStore.getState().finishRun(run({ sessionId: "s2", comboBonus: 15 }));
    expect(r2.rewards).toMatchObject({ combo: 0, base: XP.replay });
    const r3 = useStore.getState().finishRun(run({ sessionId: "s3" }));
    expect(r3.rewards.total).toBe(0);
    expect(useStore.getState().xp).toBe(x0 + XP.replay);
  });
  it("counts quest progress, records XP history, best combo and achievements", () => {
    const r = useStore.getState().finishRun(run({ maxCombo: 9 }));
    const s = useStore.getState();
    expect(dailyOf(s).lessons).toBe(1);
    expect(dailyOf(s).combo).toBe(9);
    expect(s.bestCombo).toBe(9);
    expect(weekXp(s)).toBe(s.xp);
    expect(r.achievements).toContain("first-lesson");
    expect(r.achievements).toContain("first-perfect");
    expect(gemsOf(s)).toBeGreaterThan(0);
    // an achievement never pays twice
    const g = gemsOf(s);
    useStore.getState().checkAchievements();
    expect(gemsOf(useStore.getState())).toBe(g);
  });
  it("counts a data science lesson toward the daily lesson quests and the data science quest", () => {
    useStore.setState({ course: "ds" });
    useStore.getState().finishRun(run({ sessionId: "ds1", itemId: "ds-what", course: "ds" }));
    const d = dailyOf(useStore.getState());
    expect(d.lessons).toBe(1);
    expect(d.ds).toBe(1);
    expect(d.code).toBe(0);
    expect(d.quests.every((id) => !questById(id)?.only || questById(id)!.only!.includes("ds"))).toBe(true);
  });
  it("swaps a quest for another course after a course switch, but keeps claimed ones", () => {
    useStore.getState().ensureQuests();
    const d = dailyOf(useStore.getState());
    useStore.setState({ daily: { ...d, quests: ["d-code1", "d-xp50", "d-combo5"] } });
    useStore.getState().setCourse("ds");
    const q = dailyOf(useStore.getState()).quests;
    expect(q).toHaveLength(3);
    expect(q).not.toContain("d-code1");
    expect(q).toContain("d-xp50");
    expect(new Set(q.map((id) => questById(id)!.metric)).size).toBe(3);
    useStore.setState({ daily: { ...dailyOf(useStore.getState()), quests: ["d-code1", "d-xp50", "d-combo5"], claimed: ["d-code1"] } });
    useStore.getState().setCourse("en");
    expect(dailyOf(useStore.getState()).quests).toContain("d-code1");
  });
  it("claims a quest once and only when it is done", () => {
    useStore.getState().ensureQuests();
    const ids = dailyOf(useStore.getState()).quests;
    expect(ids.length).toBe(3);
    const id = ids[0];
    expect(useStore.getState().claimQuest(id)).toBeNull();
    // force the counters past every target
    const d = dailyOf(useStore.getState());
    useStore.setState({ daily: { ...d, lessons: 99, correct: 99, words: 99, combo: 99, code: 99, perfect: 99 }, history: { [today()]: 999 } });
    const got = useStore.getState().claimQuest(id);
    expect(got).not.toBeNull();
    expect(useStore.getState().claimQuest(id)).toBeNull();
  });
  it("spends gems in the shop and never goes below zero", () => {
    useStore.setState({ gems: { earned: 60, spent: 0 } });
    expect(useStore.getState().buy("freeze")).toBeNull();
    expect(useStore.getState().freezes).toBe(2);
    expect(gemsOf(useStore.getState())).toBe(10);
    expect(useStore.getState().buy("energy-refill")).toBe("gems");
    expect(useStore.getState().useEnergyRefill()).toBe(false);
  });
  it("merges two devices without minting gems or losing claims", () => {
    const a = parseProgress({ ...freshProgress(), gems: { earned: 100, spent: 80 }, achievements: ["xp100"], daily: { ...freshProgress().daily, date: "2026-12-15", claimed: ["d-xp50"] } });
    const b = parseProgress({ ...freshProgress(), gems: { earned: 100, spent: 0 }, achievements: ["first-lesson"], daily: { ...freshProgress().daily, date: "2026-12-15", claimed: ["d-lessons2"] } });
    const m = mergeProgress(a, b);
    expect(gemsOf(m)).toBe(20);
    expect(m.achievements.sort()).toEqual(["first-lesson", "xp100"]);
    expect(m.daily.claimed.sort()).toEqual(["d-lessons2", "d-xp50"]);
  });
});
