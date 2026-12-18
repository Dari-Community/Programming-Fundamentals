// The difficulty curve: how hard a unit's lessons and exams are, from where the unit sits in its course.
// Early units teach and test words; later units move to phrases, then whole sentences, then short texts.
// Everything here is built from the course's own content (lesson phrases and each unit's more.json), the same
// way every time, so a retried lesson asks the same things and question ids stay stable for reviews.
import type { Course, CourseOutline } from "../content";
import type { Lang, Question, UnitMoreText } from "../content/schema";
import type { Step } from "../exercises/common";
import { hash } from "./text";
import { deriveExercises, oneSentence, phrasesOf, plain, wordsOf, type Phrase } from "./exercises";
import { questionId } from "./mistakes";

/** 0 words · 1 phrases · 2 sentences · 3 harder sentences · 4 sentences and paragraphs. */
export type Tier = 0 | 1 | 2 | 3 | 4;
export const TIERS: readonly Tier[] = [0, 1, 2, 3, 4];
/** How long the thing a learner works with is. */
export type Size = "word" | "phrase" | "sentence" | "paragraph";
export const SIZES: readonly Size[] = ["word", "phrase", "sentence", "paragraph"];
export const atLeastSentence = (s: Size) => s === "sentence" || s === "paragraph";

export interface TierRule {
  /** The longest item the tier is built around. */
  size: Size;
  /** Shortest sentence (in words) used for translation items; shorter ones are used only when none is long enough. */
  minWords: number;
  /** Most word-level questions a lesson keeps (the rest of the lesson is sentence work). */
  maxWordItems: number;
  /** The match-the-words board in lessons. */
  pairs: boolean;
  /** Translation items per lesson: choose the meaning of an English sentence. */
  translateChoose: number;
  /** Type the English sentence for its Dari or Pashto meaning. */
  translateWrite: boolean;
  /** Choose the correct sentence, and fill the gap in a sentence. */
  sentenceChoice: boolean;
  /** Show the meaning with sentence-choice items (an easier start). */
  showMeaning: boolean;
  /** Build a sentence from word tiles that include wrong words. */
  buildWithDistractors: boolean;
  /** Questions asked about the unit's short text (0: no reading). */
  readingQuestions: number;
  /** Put the sentences of the unit's short text in order. */
  reorder: boolean;
  /** Distractors close to the answer (similar meaning and length) instead of any other item. */
  nearDistractors: boolean;
  /** Questions in a unit exam, and the share of them that are sentences or paragraphs. */
  examSize: number;
  examShare: number;
}

// Beginners stay easy: tiers 0 and 1 are the course as it always was (word work, the unit's own exams).
// Short sentences start at tier 2, short texts at tier 3, and the hardest types (typing a whole sentence,
// putting a text in order) only at tier 4.
export const TIER_RULES: Record<Tier, TierRule> = {
  0: { size: "word", minWords: 1, maxWordItems: 99, pairs: true, translateChoose: 0, translateWrite: false, sentenceChoice: false, showMeaning: true, buildWithDistractors: false, readingQuestions: 0, reorder: false, nearDistractors: false, examSize: 9, examShare: 0 },
  1: { size: "phrase", minWords: 3, maxWordItems: 99, pairs: true, translateChoose: 0, translateWrite: false, sentenceChoice: false, showMeaning: true, buildWithDistractors: false, readingQuestions: 0, reorder: false, nearDistractors: false, examSize: 9, examShare: 0 },
  2: { size: "sentence", minWords: 4, maxWordItems: 4, pairs: true, translateChoose: 1, translateWrite: false, sentenceChoice: true, showMeaning: true, buildWithDistractors: false, readingQuestions: 0, reorder: false, nearDistractors: false, examSize: 10, examShare: 0.5 },
  3: { size: "paragraph", minWords: 5, maxWordItems: 2, pairs: false, translateChoose: 1, translateWrite: false, sentenceChoice: true, showMeaning: false, buildWithDistractors: true, readingQuestions: 3, reorder: false, nearDistractors: true, examSize: 10, examShare: 0.7 },
  4: { size: "paragraph", minWords: 6, maxWordItems: 1, pairs: false, translateChoose: 2, translateWrite: true, sentenceChoice: true, showMeaning: false, buildWithDistractors: true, readingQuestions: 4, reorder: true, nearDistractors: true, examSize: 12, examShare: 0.8 },
};

/** Where a unit sits in its course, from 0 (first unit) to just under 1 (last), by section and by place in its section. */
export function courseProgress(course: CourseOutline, unit: number): number {
  const secs = course.sections?.length ? course.sections : [{ units: course.units.map((_, i) => i) }];
  const si = Math.max(0, secs.findIndex((s) => s.units.includes(unit)));
  const units = secs[si].units;
  return (si + Math.max(0, units.indexOf(unit)) / units.length) / secs.length;
}

const levelName = (l: unknown) => (typeof l === "string" ? l : l && typeof l === "object" ? String(Object.values(l)[0] ?? "") : "").trim().toUpperCase();

/**
 * The tier of a unit. Courses with language levels (Pre-A1, A1 … C1) follow the level: Pre-A1 and A1 0, the first A2
 * section 1, the rest of A2 and B1 2, B2 3, C1 and up 4. Other courses are cut into five equal stretches, so difficulty rises steadily.
 */
export function tierOf(course: CourseOutline, unit: number): Tier {
  const secs = course.sections ?? [];
  const si = secs.findIndex((s) => s.units.includes(unit));
  const level = si >= 0 ? levelName(secs[si].level) : "";
  // Young learners (the children's alphabet course) stay with words: no sentences or texts in any unit.
  if (level === "PRE-A1") return 0;
  if (/^[ABC][12]$/.test(level)) {
    if (level === "A1") return 0;
    if (level === "A2") return secs.findIndex((s) => levelName(s.level) === "A2") === si ? 1 : 2;
    return ({ B1: 2, B2: 3, C1: 4, C2: 4 } as Record<string, Tier>)[level];
  }
  return Math.min(4, Math.floor(courseProgress(course, unit) * 5)) as Tier;
}

// ---------------------------------------------------------------- sizes

const quoted = (s: string) => [...s.matchAll(/«([^»]+)»/g)].map((m) => m[1]);
const count = (s?: string) => (s ? wordsOf(s).length : 0);
const sizeOfWords = (n: number): Size => (n >= 4 ? "sentence" : n >= 2 ? "phrase" : "word");

/** How long a question's material is: a reading text is a paragraph, otherwise the longest sentence it shows or asks for. */
export function sizeOfQuestion(q: Question): Size {
  if (q.passage?.length) return "paragraph";
  if (q.type === "trace") return "word"; // one letter, drawn with a finger
  const inPrompt = quoted(q.prompt);
  const texts = [q.quote, ...(inPrompt.length || q.quote ? inPrompt : [q.prompt.replace(/[؟?]\s*$/, "")])];
  if (q.type === "mcq") texts.push(...q.options);
  if (q.type === "fill") texts.push(q.answer[0]);
  return sizeOfWords(Math.max(0, ...texts.map(count)));
}

export function sizeOfStep(s: Step): Size | null {
  switch (s.kind) {
    case "question": return sizeOfQuestion(s.q);
    case "pairs": case "match": case "flash": return "word";
    case "reorder": return "paragraph";
    case "arrange": case "listen": case "speak": return sizeOfWords(count(s.phrase.text));
    case "order": return sizeOfWords(s.data.order.length);
    default: return null;
  }
}

// ---------------------------------------------------------------- generated items

const PROMPTS: Record<Lang, { meaning: string; write: string; correct: string; statement: string; gap: string; read: string; success: string; retry: string }> = {
  fa: {
    meaning: "معنی این جمله کدام است؟", write: "این جمله را به انگلیسی بنویس:", correct: "کدام جمله درست است؟",
    statement: "کدام جمله درست است؟", gap: "کدام کلمه جای خالی را پر می‌کند؟", read: "متن را بخوان و جواب بده.",
    success: "آفرین!", retry: "یک بار دیگر جمله را با دقت بخوان.",
  },
  ps: {
    meaning: "د دې جملې مانا کومه ده؟", write: "دا جمله په انګلیسي ولیکه:", correct: "کومه جمله سمه ده؟",
    statement: "کومه جمله سمه ده؟", gap: "کومه کلمه تش ځای ډکوي؟", read: "متن ولوله او ځواب ورکړه.",
    success: "شاباس!", retry: "یو ځل بیا جمله په دقت ولوله.",
  },
};

export const GAP = "_____";

/** A generated question, and which lesson of its unit (0, 1, 2) asks it. */
export interface GenQuestion { id: string; lesson: number; q: Question; size: Size }
/** Generated steps that are not questions (lessons only). */
export type GenStep = Extract<Step, { kind: "arrange" | "reorder" }> & { lesson: number };

/** Stable order: the same items in the same order every time for this key. */
function stable<T>(items: readonly T[], key: string): T[] {
  return items.map((x, i) => ({ x, h: hash(`${key}:${i}`) })).sort((a, b) => a.h - b.h).map((y) => y.x);
}
/** Put the answer among the options in a stable place; returns the options and the answer's index. */
function placed(answer: string, wrong: string[], key: string): { options: string[]; answer: number } {
  const options = stable([answer, ...wrong], key);
  return { options, answer: options.indexOf(answer) };
}
const distinct = (xs: string[]) => { const seen = new Set<string>(); return xs.filter((x) => { const k = plain(x).replace(/\u200c/g, " "); return !!k && !seen.has(k) && !!seen.add(k); }); };

/** Distractors for `target`: near ones share words and length with it; otherwise any others, in a stable order. */
function distractors(target: string, pool: string[], n: number, near: boolean, key: string): string[] {
  const t = plain(target), tw = new Set(t.split(" "));
  const others = distinct(pool).filter((x) => plain(x) !== t);
  const ranked = near
    ? [...others].sort((a, b) => score(b) - score(a) || hash(`${key}${a}`) - hash(`${key}${b}`))
    : stable(others, key);
  return ranked.slice(0, n);
  function score(x: string) { const w = plain(x).split(" "); return w.filter((y) => tw.has(y)).length * 2 - Math.abs(w.length - tw.size); }
}

/** The one word position where a wrong version differs from the right sentence (-1 when not exactly one). */
export function changedSlot(right: string, wrong: string): number {
  const a = wordsOf(right), b = wordsOf(wrong);
  if (a.length !== b.length) return -1;
  const diff = a.map((w, i) => (w === b[i] ? -1 : i)).filter((i) => i >= 0);
  return diff.length === 1 ? diff[0] : -1;
}

const unitLessonPhrases = (course: Course, unit: number) =>
  course.units[unit].lessons.map((id) => (course.lessons[id] ? phrasesOf(course.lessons[id]) : []).filter((p) => !!p.meaning.trim() && oneSentence(p.text)));

interface Built { questions: GenQuestion[]; steps: GenStep[] }
const memo = new WeakMap<Course, Map<number, Built>>();

/** Everything the curve adds to one unit: questions (lessons, exams, reviews, practice) and steps (lessons only). */
export function unitGenerated(course: Course, unit: number): Built {
  let byUnit = memo.get(course);
  if (!byUnit) memo.set(course, (byUnit = new Map()));
  const hit = byUnit.get(unit);
  if (hit) return hit;
  const built = build(course, unit);
  byUnit.set(unit, built);
  return built;
}

function build(course: Course, unit: number): Built {
  const tier = tierOf(course, unit), r = TIER_RULES[tier];
  const u = course.units[unit];
  const lang: Lang = course.lang ?? "fa";
  const P = PROMPTS[lang];
  const english = !!course.speech;
  const more: UnitMoreText | undefined = course.more?.[u.id];
  const questions: GenQuestion[] = [], steps: GenStep[] = [];
  const add = (key: string, lesson: number, q: Question) => questions.push({ id: `${u.id}~${key}`, lesson, q, size: sizeOfQuestion(q) });
  const base = { success: P.success, retry: P.retry };

  // 1. Translation from the lessons' own English sentences.
  if (english && r.translateChoose > 0) {
    const perLesson = unitLessonPhrases(course, unit);
    const meanings = perLesson.flat().map((p) => p.meaning);
    perLesson.forEach((phrases, li) => {
      const longEnough = phrases.filter((p) => count(p.text) >= r.minWords);
      const ordered = stable(longEnough.length ? longEnough : phrases.filter((p) => count(p.text) >= 2), `${u.id}:${li}`)
        .sort((a, b) => count(b.text) - count(a.text));
      ordered.slice(0, r.translateChoose).forEach((p, k) => {
        const wrong = distractors(p.meaning, meanings, 2, r.nearDistractors, `${u.id}:tc${li}${k}`);
        if (wrong.length < 2) return;
        add(`tc${li}${k}`, li, { type: "mcq", prompt: P.meaning, quote: p.text, ...base, ...placed(p.meaning, wrong, `${u.id}:tco${li}${k}`) });
      });
      const write: Phrase | undefined = ordered[r.translateChoose] ?? ordered[0];
      if (r.translateWrite && write) add(`tw${li}`, li, { type: "fill", prompt: P.write, quote: write.meaning, answer: [write.text], sentence: true, ...base });
    });
  }

  // 2. Sentences with wrong versions: choose the correct one, fill the gap, build it from tiles with wrong words.
  if (r.sentenceChoice && more?.sentences) {
    more.sentences.forEach((s, k) => {
      const li = k % 3;
      const intro = r.showMeaning && s.meaning ? s.meaning : undefined;
      const wrong = distinct(s.wrong).filter((w) => plain(w) !== plain(s.text));
      if (wrong.length >= 2) add(`cc${k}`, li, { type: "mcq", prompt: english ? P.correct : P.statement, intro, ...base, ...placed(s.text, wrong, `${u.id}:cc${k}`) });
      if (!english) return;
      const slots = wrong.map((w) => changedSlot(s.text, w));
      const slot = slots[0];
      if (slot < 0 || slots.some((x) => x !== slot)) return;
      const words = wordsOf(s.text);
      const strip = (w: string) => w.replace(/^[«"“(]+|[.,!?;:»"”)]+$/g, "");
      const right = strip(words[slot]);
      const bad = distinct(wrong.map((w) => strip(wordsOf(w)[slot])));
      if (!right || bad.length < 2 || bad.some((b) => plain(b) === plain(right))) return;
      const gap = words.map((w, i) => (i === slot ? w.replace(strip(w), GAP) : w)).join(" ");
      add(`cz${k}`, li, { type: "mcq", prompt: P.gap, quote: gap, intro, ...base, ...placed(right, bad, `${u.id}:cz${k}`) });
      if (r.buildWithDistractors && s.meaning && words.length <= 12)
        steps.push({ kind: "arrange", id: `${u.id}~bd${k}`, lesson: li, phrase: { text: s.text, meaning: s.meaning }, words, extra: wrong.map((w) => wordsOf(w)[slot]) });
    });
  }

  // 3. A short text: questions about it (the last lesson of the unit), and putting its sentences in order.
  if (r.readingQuestions > 0 && more?.reading) {
    const passage = more.reading.passage;
    more.reading.questions.slice(0, r.readingQuestions).forEach((x, k) => {
      const answer = x.options[x.answer];
      add(`rd${k}`, 2, { type: "mcq", prompt: x.prompt, intro: P.read, passage, ...base, ...placed(answer, x.options.filter((_, i) => i !== x.answer), `${u.id}:rd${k}`) });
    });
    if (r.reorder) steps.push({ kind: "reorder", id: `${u.id}~ro`, lesson: 1, sentences: passage });
  }
  return { questions, steps };
}

/** Generated questions of a unit, by question id (they join the unit's own questions for reviews and practice). */
export const generatedQuestions = (course: Course, unit: number) => unitGenerated(course, unit).questions;

// ---------------------------------------------------------------- lessons

export interface LessonOpts { speech: boolean; speaking: boolean }

/**
 * The exercises of one lesson, shaped by its unit's tier: early tiers keep the word work (challenge, match board,
 * every practice question); later tiers keep only a few word questions and add the unit's sentence and text items.
 */
export function lessonExercises(course: Course, lessonId: string, unit: number, index: number, o: LessonOpts): Step[] {
  const lesson = course.lessons[lessonId];
  if (!lesson) return [];
  const tier = tierOf(course, unit), r = TIER_RULES[tier];
  const english = !!course.speech;
  const derived = deriveExercises(lessonId, lesson, { english, speech: o.speech, speaking: o.speaking });
  const gen = unitGenerated(course, unit);
  const genQ: Step[] = gen.questions.filter((g) => g.lesson === index).map((g) => ({ kind: "question", q: g.q, id: g.id }));
  const genSteps = gen.steps.filter((g) => g.lesson === index).map(({ lesson: _l, ...s }) => s as Step); // eslint-disable-line @typescript-eslint/no-unused-vars

  // The lesson's own questions; past the word tiers only `maxWordItems` single-word questions stay.
  const own: Step[] = [];
  if (lesson.challenge) own.push({ kind: "question", q: lesson.challenge, id: questionId(lessonId, "c") });
  lesson.practice.forEach((q, i) => own.push({ kind: "question", q, id: questionId(lessonId, i) }));
  let words = 0;
  const kept: Step[] = own.filter((s) => s.kind !== "question" || sizeOfQuestion(s.q) !== "word" || ++words <= r.maxWordItems);

  // A longer sentence for listening and speaking once sentences are the point.
  const longest = [...phrasesOf(lesson)].filter((p) => count(p.text) <= 12).sort((a, b) => count(b.text) - count(a.text))[0];
  const listen = derived.find((d) => d.kind === "listen");
  const speak = derived.find((d) => d.kind === "speak");
  if (tier >= 2 && longest) { if (listen) listen.phrase = longest; if (speak) speak.phrase = longest; }
  // Building a sentence with wrong words on the board replaces the plain word-order exercise.
  const build = genSteps.filter((s) => s.kind === "arrange");
  const arrange = build.length ? build : derived.filter((d) => d.kind === "arrange");

  const steps: Step[] = [];
  // The challenge (when kept) opens the exercises, then the match board, as before.
  if (lesson.challenge && kept[0] === own[0]) steps.push(kept.shift()!);
  const pairs = derived.find((d) => d.kind === "pairs");
  if (pairs && r.pairs) steps.push(pairs);
  const half = Math.ceil(kept.length / 2);
  const sentenceQ = genQ.filter((s) => s.kind === "question" && !s.q.passage);
  const readingQ = genQ.filter((s) => s.kind === "question" && !!s.q.passage);
  steps.push(...kept.slice(0, half), ...sentenceQ.slice(0, Math.ceil(sentenceQ.length / 2)), ...arrange);
  if (listen) steps.push(listen);
  steps.push(...kept.slice(half), ...sentenceQ.slice(Math.ceil(sentenceQ.length / 2)));
  steps.push(...genSteps.filter((s) => s.kind === "reorder"), ...readingQ);
  if (speak) steps.push(speak);
  return steps;
}

// ---------------------------------------------------------------- exams

export interface ExamQ { q: Question; id?: string }

/** Pick `n` items spread evenly over a list (keeps the order). */
function spread<T>(list: T[], n: number): T[] {
  if (list.length <= n) return list;
  return Array.from({ length: n }, (_, i) => list[Math.floor((i * list.length) / n)]);
}

/** Fill `n` places with at least `share` sentence or paragraph questions when there are enough; word questions come first. */
export function shapeExam(pool: ExamQ[], n: number, share: number): ExamQ[] {
  if (share <= 0) return pool.slice(0, n);
  const strong = pool.filter((x) => atLeastSentence(sizeOfQuestion(x.q)));
  const weak = pool.filter((x) => !atLeastSentence(sizeOfQuestion(x.q)));
  const want = Math.min(strong.length, Math.max(Math.ceil(n * share), n - weak.length));
  const s = spread(strong, want), w = spread(weak, Math.min(weak.length, n - s.length));
  return [...w, ...s];
}

/** A unit exam: its own exam questions at the first tier; later, mostly the unit's sentence and text questions. */
export function unitExam(course: Course, unit: number): ExamQ[] {
  const u = course.units[unit];
  const own: ExamQ[] = (course.unitFiles[u.id]?.exam ?? []).map((q, i) => ({ q, id: questionId(`exam-${u.id}`, i) }));
  const tier = tierOf(course, unit), r = TIER_RULES[tier];
  if (tier <= 1) return own; // beginners: the unit's own exam, unchanged
  const gen: ExamQ[] = generatedQuestions(course, unit).map((g) => ({ q: g.q, id: g.id }));
  return shapeExam([...own, ...gen], Math.max(r.examSize, Math.min(own.length, r.examSize)), r.examShare);
}

/** The share of sentence and paragraph questions in a list (0 to 1). */
export const sentenceShare = (qs: readonly { q: Question }[]) => (qs.length ? qs.filter((x) => atLeastSentence(sizeOfQuestion(x.q))).length / qs.length : 0);
