// Spaced repetition: a card comes back after 0, 1, 3, 7, 14 and 30 days; a mistake sends it back to the start.
import { addDays, daysBetween } from "./text";

export const INTERVALS = [0, 1, 3, 7, 14, 30] as const;
export const MAX_CARDS = 400;

/**
 * b = box (index into INTERVALS), due = next review day, lapses = times answered wrong, seen = reviews.
 * Flashcards rated with four grades also keep e (ease, how fast the gap grows) and i (the last gap in days).
 */
export interface Card { b: number; due: string; lapses: number; seen: number; e?: number; i?: number }
export type Deck = Record<string, Card>;

/** Days until the next review from box `b`; cards that were missed often come back sooner. */
export function intervalFor(b: number, lapses: number): number {
  const base = INTERVALS[Math.max(0, Math.min(INTERVALS.length - 1, b))];
  if (lapses >= 3 && base > 1) return Math.max(1, Math.round(base * 0.6));
  return base;
}

export function reviewCard(card: Card | undefined, ok: boolean, day: string): Card {
  const c = card ?? { b: 0, due: day, lapses: 0, seen: 0 };
  if (!ok) return { b: 0, due: day, lapses: c.lapses + 1, seen: c.seen + 1 };
  const b = Math.min(INTERVALS.length - 1, c.b + 1);
  return { b, due: addDays(day, intervalFor(b, c.lapses)), lapses: c.lapses, seen: c.seen + 1 };
}

/** Record an answer in the deck. Right answers only touch cards that already exist (mistakes and flashcards create them). */
export function recordInDeck(deck: Deck, id: string, ok: boolean, day: string, create = !ok): Deck {
  if (!deck[id] && !create) return deck;
  return trimDeck({ ...deck, [id]: reviewCard(deck[id], ok, day) });
}

/** Priority: more overdue, then more lapses, then lower box. */
function priority(c: Card, day: string) { return daysBetween(c.due, day) * 2 + c.lapses * 3 + (INTERVALS.length - c.b); }

/** Cards due today or earlier, most urgent first. */
export function dueCards(deck: Deck, day: string, limit = 20): string[] {
  return Object.entries(deck).filter(([, c]) => c.due <= day)
    .sort(([a, x], [b, y]) => priority(y, day) - priority(x, day) || (a < b ? -1 : 1))
    .slice(0, limit).map(([id]) => id);
}

/** The hardest cards (most lapses), for "difficult words". */
export const difficultCards = (deck: Deck, limit = 20) =>
  Object.entries(deck).filter(([, c]) => c.lapses > 0).sort(([a, x], [b, y]) => y.lapses - x.lapses || x.b - y.b || (a < b ? -1 : 1)).slice(0, limit).map(([id]) => id);

/** Keep the deck small: drop mastered, rarely missed cards first. */
export function trimDeck(deck: Deck, max = MAX_CARDS): Deck {
  const ids = Object.keys(deck);
  if (ids.length <= max) return deck;
  const keep = ids.sort((a, b) => (deck[b].lapses - deck[a].lapses) || (deck[a].b - deck[b].b) || (deck[a].due < deck[b].due ? 1 : -1)).slice(0, max);
  return Object.fromEntries(keep.map((id) => [id, deck[id]]));
}

/** Merge two decks: for each card keep the copy that has seen more reviews. */
export function mergeDecks(a: Deck, b: Deck): Deck {
  const out: Deck = { ...a };
  for (const [id, c] of Object.entries(b)) if (!out[id] || c.seen > out[id].seen || (c.seen === out[id].seen && c.due > out[id].due)) out[id] = c;
  return trimDeck(out);
}

/** Flashcard grades: 0 again (forgot), 1 hard, 2 good, 3 easy. */
export type Grade = 0 | 1 | 2 | 3;
export const START_EASE = 2.5, MIN_EASE = 1.3, MAX_EASE = 3.2, MAX_GAP = 365;

/** The next gap in days for each grade (SM-2 style: the gap grows by the card's ease; hard and easy bend it). */
export function nextGap(card: Card | undefined, g: Grade): number {
  const prev = card?.i ?? (card ? INTERVALS[Math.max(0, Math.min(INTERVALS.length - 1, card.b))] : 0);
  const e = card?.e ?? START_EASE;
  if (g === 0) return 0;
  let gap: number;
  if (g === 1) gap = prev < 1 ? 1 : Math.max(prev + 1, Math.round(prev * 1.2));
  else if (g === 2) gap = prev < 1 ? 1 : prev < 3 ? 3 : Math.max(prev + 1, Math.round(prev * e));
  else gap = prev < 1 ? 4 : Math.max(prev + 2, Math.round(prev * e * 1.3));
  return Math.min(MAX_GAP, gap);
}

/** Gaps for all four grades, for the buttons under a flipped card. */
export const previewGaps = (card: Card | undefined): [number, number, number, number] => [nextGap(card, 0), nextGap(card, 1), nextGap(card, 2), nextGap(card, 3)];

const boxFor = (gap: number) => { let b = 0; INTERVALS.forEach((v, k) => { if (gap >= v) b = k; }); return b; };

/** Schedule a flashcard after a graded review. */
export function gradeCard(card: Card | undefined, g: Grade, day: string): Card {
  const c = card ?? { b: 0, due: day, lapses: 0, seen: 0 };
  const e0 = c.e ?? START_EASE;
  const gap = nextGap(card, g);
  const e = Math.min(MAX_EASE, Math.max(MIN_EASE, e0 + [-0.2, -0.15, 0, 0.15][g]));
  return { b: g === 0 ? 0 : boxFor(gap), due: addDays(day, gap), lapses: c.lapses + (g === 0 ? 1 : 0), seen: c.seen + 1, e: Math.round(e * 100) / 100, i: gap };
}

export const gradeInDeck = (deck: Deck, id: string, g: Grade, day: string): Deck => trimDeck({ ...deck, [id]: gradeCard(deck[id], g, day) });
