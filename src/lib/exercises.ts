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

/** Pick which phrase each derived exercise uses, the same way every time for this lesson. */
function order<T>(items: readonly T[], key: string): T[] {
  return [...items].map((x, i) => ({ x, h: hash(`${key}:${i}`) })).sort((a, b) => a.h - b.h).map((y) => y.x);
}

export interface DeriveOpts { english: boolean; speech: boolean; speaking: boolean }

export function deriveExercises(lessonId: string, l: Lesson, o: DeriveOpts): Derived[] {
  const out: Derived[] = [];
  const concepts = l.concept.filter((c, i, all) => all.findIndex((d) => norm(d.term) === norm(c.term) || norm(d.meaning) === norm(c.meaning)) === i);
  if (concepts.length >= 3) out.push({ kind: "pairs", id: `${lessonId}#pairs`, pairs: concepts.slice(0, 5).map((c) => [c.term, c.meaning]) });
  if (!o.english) return out;
  const phrases = order(phrasesOf(l).filter((p) => { const n = wordsOf(p.text).length; return n >= 2 && n <= 9; }), lessonId);
  const [first, second, third] = phrases;
  if (first) {
    const words = wordsOf(first.text);
    const taken = new Set(words.map(plain));
    const extra = order(phrases.slice(1).flatMap((p) => wordsOf(p.text)).filter((w) => { const k = plain(w); if (!k || taken.has(k)) return false; taken.add(k); return true; }), `${lessonId}:x`).slice(0, 2);
    out.push({ kind: "arrange", id: `${lessonId}#arrange`, phrase: first, words, extra });
  }
  if (o.speech && (second ?? first)) out.push({ kind: "listen", id: `${lessonId}#listen`, phrase: second ?? first });
  if (o.speaking && (third ?? first)) out.push({ kind: "speak", id: `${lessonId}#speak`, phrase: third ?? first });
  return out;
}

/** Grade an arrangement: the chosen words, joined, must read as the phrase (same words in the same order). */
export const arrangementCorrect = (chosen: readonly string[], phrase: string) => plain(chosen.join(" ")) === plain(phrase);
