import type { Question } from "../content/schema";
import { norm } from "./text";

export interface Grade {
  correct: boolean;
  /** Accepted, but only with a small spelling mistake: show the right spelling. */
  almost: boolean;
}

/** Edit distance between two strings (insert, delete, replace), stopping early once it passes `max`. */
export function levenshtein(a: string, b: string, max = Infinity): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const A = [...a], B = [...b];
  let prev = Array.from({ length: B.length + 1 }, (_, j) => j);
  for (let i = 1; i <= A.length; i++) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= B.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (A[i - 1] === B[j - 1] ? 0 : 1));
      best = Math.min(best, row[j]);
    }
    if (best > max) return max + 1;
    prev = row;
  }
  return prev[B.length];
}

// Answers where every character matters: numbers, code and Big O (symbols), and acronyms such as LIFO.
const CODE_CHARS = /[0-9()[\]{}<>=+*/\\%&|^~;:$#@_."'`]/;
const exactOnly = (answer: string) => CODE_CHARS.test(norm(answer)) || /^[A-Z]{2,}$/.test(answer.trim());

/** How many typos a typed answer may have: none for short or exact answers, 1 up to 6 letters, then 2. */
export function typoAllowance(answer: string): number {
  const n = [...norm(answer)].length;
  if (n <= 3 || exactOnly(answer)) return 0;
  return n <= 6 ? 1 : 2;
}

export function grade(q: Question, value: string): Grade {
  if (q.type === "mcq") return { correct: Number(value) === q.answer, almost: false };
  if (q.type === "tf") return { correct: String(q.answer) === value, almost: false };
  // A traced letter is checked stroke by stroke while it is drawn (lib/trace); the step reports "done" when it is.
  if (q.type === "trace") return { correct: value === "done", almost: false };
  if (q.sentence) {
    // A whole typed sentence: case and punctuation do not matter, and a slip of a few letters is accepted.
    const v = plainSentence(value);
    if (q.answer.some((a) => plainSentence(a) === v)) return { correct: true, almost: false };
    const close = !!v && q.answer.some((a) => { const b = plainSentence(a); const max = b.length <= 20 ? 2 : 3; return levenshtein(b, v, max) <= max; });
    return { correct: close, almost: close };
  }
  const v = norm(value);
  if (q.answer.some((a) => norm(a) === v)) return { correct: true, almost: false };
  const close = q.answer.some((a) => { const max = typoAllowance(a); return max > 0 && levenshtein(norm(a), v, max) <= max; });
  return { correct: close, almost: close };
}

/** A sentence for comparison: lower case, no punctuation, single spaces, curly apostrophes as straight ones. */
export const plainSentence = (s: string) => norm(s).replace(/[’‘]/g, "'").replace(/[.,!?;:"“”()\-–—…]/g, " ").replace(/\s+/g, " ").trim();

export const isCorrect = (q: Question, value: string) => grade(q, value).correct;
