// Extra exercises derived honestly from a lesson's own content: nothing here invents new facts.
// - English phrases (text + meaning) give word arrangement, listening and speaking.
// - Concept lists (term + meaning) give match-the-pairs, in every course.
import type { Lesson } from "../content/schema";
import { hash, norm } from "./text";
import { levenshtein } from "./grading";

export interface Phrase { text: string; meaning: string }
export type Derived =
  | { kind: "arrange"; id: string; phrase: Phrase; words: string[]; extra: string[] }
  | { kind: "listen"; id: string; phrase: Phrase }
  | { kind: "speak"; id: string; phrase: Phrase }
  | { kind: "pairs"; id: string; pairs: [string, string][] };

export const phrasesOf = (l: Lesson): Phrase[] => l.sections.flatMap((s) => s.phrases ?? []);
export const wordsOf = (text: string) => text.trim().split(/\s+/).filter(Boolean);

/** One sentence only: no sentence end (. ! ?) followed by more words, so a word-order item has exactly one answer. */
const ABBREV = /^(mr|mrs|ms|dr|st|vs|etc|e\.g|i\.e)\.$/i;
export function oneSentence(text: string): boolean {
  const w = wordsOf(text);
  // Every word but the last must not end a sentence (abbreviations like "Mr." are fine).
  return w.slice(0, -1).every((x) => !/[.!?]["”’)]*$/.test(x) || ABBREV.test(x));
}

/** Compare spoken or typed English while ignoring case and punctuation. */
export const plain = (s: string) => norm(s).replace(/[.,!?;:"“”'’()\-–—…]/g, "").replace(/\s+/g, " ").trim();

/** Listening and speaking accept a small slip (one word sound-alike), like typed answers do. */
export function sameSentence(said: string, target: string): { ok: boolean; almost: boolean } {
  const a = plain(said), b = plain(target);
  if (a === b) return { ok: true, almost: false };
  const max = b.length <= 6 ? 1 : b.length <= 20 ? 2 : 3;
  const close = !!a && levenshtein(a, b, max) <= max;
  return { ok: close, almost: close };
}

/**
 * A match board is solvable only when every tile has exactly one partner: no empty text, no text repeated on
 * one side, and no text that shows on both sides. Pairs that would break this are left off the board.
 */
export function solvablePairs(pairs: readonly (readonly [string, string])[]): [string, string][] {
  const left = new Set<string>(), right = new Set<string>(), out: [string, string][] = [];
  for (const [a, b] of pairs) {
    const ka = plain(a), kb = plain(b);
    if (!ka || !kb || ka === kb || left.has(ka) || right.has(kb) || right.has(ka) || left.has(kb)) continue;
    left.add(ka); right.add(kb); out.push([a, b]);
  }
  return out;
}
/** Every pair can be matched, and there are at least two. */
export const isSolvable = (pairs: readonly (readonly [string, string])[]) => pairs.length >= 2 && solvablePairs(pairs).length === pairs.length;

/** Pick which phrase each derived exercise uses, the same way every time for this lesson. */
function order<T>(items: readonly T[], key: string): T[] {
  return [...items].map((x, i) => ({ x, h: hash(`${key}:${i}`) })).sort((a, b) => a.h - b.h).map((y) => y.x);
}

export interface DeriveOpts { english: boolean; speech: boolean; speaking: boolean }

export function deriveExercises(lessonId: string, l: Lesson, o: DeriveOpts): Derived[] {
  const out: Derived[] = [];
  // Each term is matched with its own meaning from the same lesson, never with text from elsewhere.
  const board = solvablePairs(l.concept.map((c) => [c.term, c.meaning] as const)).slice(0, 5);
  if (board.length >= 3) out.push({ kind: "pairs", id: `${lessonId}#pairs`, pairs: board });
  if (!o.english) return out;
  const phrases = order(phrasesOf(l).filter((p) => { const n = wordsOf(p.text).length; return n >= 2 && n <= 9; }), lessonId);
  const [first, second, third] = phrases;
  // Word order: one sentence with its meaning shown, and only its own words on the board. Words borrowed from the
  // lesson's other phrases ("Good", "morning,") read as a second sentence, so none are added.
  const target = phrases.find((p) => oneSentence(p.text) && !!p.meaning.trim());
  if (target) out.push({ kind: "arrange", id: `${lessonId}#arrange`, phrase: target, words: wordsOf(target.text), extra: [] });
  if (o.speech && (second ?? first)) out.push({ kind: "listen", id: `${lessonId}#listen`, phrase: second ?? first });
  if (o.speaking && (third ?? first)) out.push({ kind: "speak", id: `${lessonId}#speak`, phrase: third ?? first });
  return out;
}

/** Grade an arrangement: the chosen words, joined, must read as the phrase (same words in the same order). */
export const arrangementCorrect = (chosen: readonly string[], phrase: string) => plain(chosen.join(" ")) === plain(phrase);
