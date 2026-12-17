// "I can't listen now": the listening exercise is asked another way, from the same phrase, and the way changes
// each time (word order, writing it in English, choosing the right English, or connecting phrases with meanings).
// Listening then stays off for a short while on this device, like a muted phone in class.
import { oneSentence, wordsOf, solvablePairs, plain, type Phrase } from "../lib/exercises";
import { hash } from "../lib/text";
import type { Step } from "./common";

export const LISTEN_OFF_MS = 15 * 60 * 1000;
const OFF_KEY = "barfi-listen-off-until", TURN_KEY = "barfi-alt-turn";

export function listenOff(now = Date.now()): boolean {
  try { return Number(localStorage.getItem(OFF_KEY)) > now; } catch { return false; }
}
export function muteListening(now = Date.now()) {
  try { localStorage.setItem(OFF_KEY, String(now + LISTEN_OFF_MS)); } catch { /* storage off */ }
}
function nextTurn(): number {
  try { const n = (Number(localStorage.getItem(TURN_KEY)) || 0) + 1; localStorage.setItem(TURN_KEY, String(n)); return n; } catch { return Math.floor(Math.random() * 4); }
}

export type AltKind = "arrange" | "write" | "choose" | "connect";
export interface AltText { writeIntro: string; chooseIntro: string }

/** The kinds this phrase can honestly be asked as, given the other phrases on hand. */
export function altKinds(phrase: Phrase, pool: readonly Phrase[]): AltKind[] {
  const others = uniqueOthers(phrase, pool);
  const kinds: AltKind[] = [];
  if (oneSentence(phrase.text) && wordsOf(phrase.text).length >= 2) kinds.push("arrange");
  if (phrase.meaning.trim()) kinds.push("write");
  if (phrase.meaning.trim() && others.length >= 2) kinds.push("choose");
  if (solvablePairs([phrase, ...others].map((p) => [p.text, p.meaning] as const)).length >= 3) kinds.push("connect");
  return kinds;
}

function uniqueOthers(phrase: Phrase, pool: readonly Phrase[]): Phrase[] {
  const seen = new Set([plain(phrase.text)]), seenM = new Set([plain(phrase.meaning)]);
  const out: Phrase[] = [];
  for (const p of pool) {
    const k = plain(p.text), m = plain(p.meaning);
    if (!k || !m || seen.has(k) || seenM.has(m)) continue;
    seen.add(k); seenM.add(m); out.push(p);
  }
  return out;
}

/** One replacement step for a listening step. `turn` picks the kind (it rotates); defaults to the device's counter. */
export function alternativeFor(step: Extract<Step, { kind: "listen" }>, pool: readonly Phrase[], text: AltText, turn = nextTurn()): Step {
  const { phrase } = step;
  const kinds = altKinds(phrase, pool);
  if (!kinds.length) return { kind: "arrange", id: `${step.id}~arrange`, phrase, words: wordsOf(phrase.text), extra: [] };
  const kind = kinds[turn % kinds.length];
  const others = uniqueOthers(phrase, pool);
  // Distractors are picked the same way for the same phrase, so a retry shows the same board.
  const picked = [...others].sort((a, b) => hash(`${phrase.text}|${a.text}`) - hash(`${phrase.text}|${b.text}`));
  switch (kind) {
    case "arrange": return { kind: "arrange", id: `${step.id}~arrange`, phrase, words: wordsOf(phrase.text), extra: [] };
    case "write": return { kind: "question", q: { type: "fill", intro: text.writeIntro, prompt: phrase.meaning, answer: [phrase.text] } };
    case "choose": {
      const options = [phrase.text, ...picked.slice(0, 3).map((p) => p.text)];
      const order = options.map((o, i) => ({ o, i, h: hash(`${phrase.text}#${o}`) })).sort((a, b) => a.h - b.h);
      return { kind: "question", q: { type: "mcq", intro: text.chooseIntro, prompt: phrase.meaning, options: order.map((x) => x.o), answer: order.findIndex((x) => x.i === 0) } };
    }
    case "connect": {
      const pairs = solvablePairs([phrase, ...picked].map((p) => [p.text, p.meaning] as const)).slice(0, 4);
      return { kind: "pairs", id: `${step.id}~pairs`, pairs };
    }
  }
}
