// Right-to-left lesson text with left-to-right pieces in it (English words, code such as print(2 + 3)).
// Each Latin piece is cut out as its own run, so the page can show it in an isolated LTR box and the
// question marks, quotes and brackets around it stay on the side where the sentence put them.

const RTL_CHARS = "\\u0590-\\u08FF\\uFB1D-\\uFDFF\\uFE70-\\uFEFF";
const RTL = new RegExp(`[${RTL_CHARS}]`);
/** A Latin piece: starts at a letter (with an opening quote or bracket, or digits glued to it, in front)
 * and runs until the next right-to-left letter or Persian guillemet. */
const LTR_RUN = new RegExp(`["'“‘(\\[{<]?[0-9]*[A-Za-z_][^${RTL_CHARS}«»]*`, "g");

export interface BidiRun { text: string; ltr: boolean }

export const hasRtl = (s: string) => RTL.test(s);

/** Splits text into right-to-left text and the left-to-right runs inside it. Text without any RTL letter is one LTR run. */
export function bidiRuns(s: string): BidiRun[] {
  if (!s) return [];
  const hit = cache.get(s);
  if (hit) return hit;
  const runs = split(s);
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!);
  cache.set(s, runs);
  return runs;
}

/** Split results are kept for the strings of the last few cards (the next card is split ahead of time, see lib/preload.ts). */
const CACHE_MAX = 160;
const cache = new Map<string, BidiRun[]>();

function split(s: string): BidiRun[] {
  if (!hasRtl(s)) return [{ text: s, ltr: true }];
  const runs: BidiRun[] = [];
  let at = 0;
  for (const m of s.matchAll(LTR_RUN)) {
    let text = m[0];
    // Spaces and sentence punctuation at the end belong to the surrounding sentence, not to the English piece.
    const trimmed = text.replace(/[\s.,:;]+$/, "");
    if (!trimmed) continue;
    text = balance(trimmed);
    const start = m.index!;
    if (start > at) runs.push({ text: s.slice(at, start), ltr: false });
    runs.push({ text, ltr: true });
    at = start + text.length;
  }
  if (at < s.length) runs.push({ text: s.slice(at), ltr: false });
  return merge(runs);
}

/** Drops a closing bracket at the end that has no opening one inside the run (it closes the RTL sentence's bracket). */
function balance(text: string) {
  const pairs: Record<string, string> = { ")": "(", "]": "[", "}": "{" };
  while (text.length > 1 && pairs[text[text.length - 1]]) {
    const close = text[text.length - 1], open = pairs[close];
    const opens = text.split(open).length - 1, closes = text.split(close).length - 1;
    if (closes <= opens) break;
    text = text.slice(0, -1).replace(/\s+$/, "");
  }
  return text;
}

function merge(runs: BidiRun[]) {
  const out: BidiRun[] = [];
  for (const r of runs) {
    const last = out[out.length - 1];
    if (last && last.ltr === r.ltr && !r.ltr) last.text += r.text;
    else out.push({ ...r });
  }
  return out;
}

// --- Code examples -------------------------------------------------------------------------------------------

/** The line with its string literals and its comment taken out (what is left is the code itself). */
function codePart(line: string) {
  let out = "", quote = "";
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quote) { if (c === "\\") i++; else if (c === quote) quote = ""; continue; }
    if (c === '"' || c === "'" || c === "`") { quote = c; continue; }
    if (c === "#" || (c === "/" && line[i + 1] === "/")) break;
    out += c;
  }
  return out;
}

/** A line of code: no right-to-left letters outside its strings and comments. */
export const isCodeLine = (line: string) => line.trim() !== "" && !hasRtl(codePart(line));

/** Example lines that are all code, shown as a code card instead of a numbered list. */
export const isCodeExample = (lines: readonly string[] | undefined): lines is string[] =>
  !!lines?.length && lines.every(isCodeLine) && lines.some((l) => /[=()[\]{}#:<>+*/]|^\s*\/\//.test(l));
