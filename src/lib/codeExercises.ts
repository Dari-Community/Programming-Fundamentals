// Interactive exercises for the coding course, made from each lesson's own code examples (and the small runnable
// snippets in content/codeSnippets.ts): tap the output, fill the missing token, build the line, and a mini runner.
// Nothing here needs typing: every answer is a tap (or a drag) on a chip.
import type { Lesson } from "../content/schema";
import { CODE_SNIPPETS } from "../content/codeSnippets";
import { hash } from "./text";
import { parse, runPython } from "./pyrun";

export type CodeLang = "py" | "js" | "html" | "css";
export interface Snippet { lines: string[]; lang: CodeLang; output?: string }
export interface CodeToken { text: string; start: number; end: number; kind: "name" | "num" | "str" | "op" | "punct" | "tag" | "comment" }

export type CodeEx =
  | { type: "output"; id: string; lang: CodeLang; code: string[]; options: string[]; answer: number }
  | { type: "fill"; id: string; lang: CodeLang; code: string[]; line: number; tokens: CodeToken[]; blanks: number[]; bank: string[]; output?: string }
  | { type: "build"; id: string; lang: CodeLang; code: string[]; line: number; indent: string; tokens: string[]; extra: string[]; output?: string }
  | { type: "run"; id: string; lang: "py"; code: string[]; slots: { line: number; start: number; end: number; choices: string[] }[] };

/** 1: tap the output and one-token fills. 2: adds two-token fills. 3: adds build the line. */
export type CodeStage = 1 | 2 | 3;

// ---------- tokens ----------
const TOKEN_RE = /(#.*$|\/\/.*$)|(<\/?[A-Za-z!][^<>]*>)|([fF]?"(?:\\.|[^"\\])*"|[fF]?'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|(\d+(?:\.\d+)?(?:px|em|rem|%)?)|([A-Za-z_$][A-Za-z0-9_$]*(?:-[A-Za-z][A-Za-z0-9_]*)*)|(===|!==|==|!=|>=|<=|=>|\+=|-=|\*=|\/=|\*\*|\/\/|&&|\|\||[-+*/%=<>!])|([()[\]{}:;,.@#])/g;

export function tokenize(line: string): CodeToken[] {
  const out: CodeToken[] = [];
  for (const m of line.matchAll(TOKEN_RE)) {
    const kind: CodeToken["kind"] = m[1] ? "comment" : m[2] ? "tag" : m[3] ? "str" : m[4] ? "num" : m[5] ? "name" : m[6] ? "op" : "punct";
    out.push({ text: m[0], start: m.index!, end: m.index! + m[0].length, kind });
  }
  return out;
}
const code = (toks: CodeToken[]) => toks.filter((t) => t.kind !== "comment");

/** A line with some tokens replaced (positions from tokenize). */
export function replaceTokens(line: string, toks: CodeToken[], fills: Map<number, string>): string {
  let s = line;
  [...fills.keys()].sort((a, b) => b - a).forEach((i) => { s = s.slice(0, toks[i].start) + fills.get(i)! + s.slice(toks[i].end); });
  return s;
}

// ---------- snippets ----------
export function langOf(lessonId: string): CodeLang {
  if (/^web-html|^web-how/.test(lessonId)) return "html";
  if (/^css-/.test(lessonId)) return "css";
  if (/^js-|^web-project/.test(lessonId)) return "js";
  return "py";
}
const ASCII_CODE = /^[\x20-\x7E]+$/;
const LOOKS_CODE = /[=(){}<>[\]:;"']/;
const stripComment = (line: string) => { const c = tokenize(line).find((t) => t.kind === "comment"); return { code: (c ? line.slice(0, c.start) : line).replace(/\s+$/, ""), comment: c?.text.replace(/^(#|\/\/)\s*/, "").trim() }; };
const unquote = (s: string) => s.replace(/^["'](.*)["']$/, "$1");

function parses(lines: string[]) { try { parse(lines.join("\n")); return true; } catch { return false; } }
function runOutput(lines: string[]): string | undefined { const r = runPython(lines.join("\n")); return r.ok && r.output ? r.output : undefined; }

/** Code examples in a lesson's sections, grouped by section, plus REPL-style lines ("expr  # value") turned into prints. */
export function lessonSnippets(lessonId: string, lesson: Lesson): Snippet[] {
  const lang = langOf(lessonId);
  const out: Snippet[] = [];
  const seen = new Set<string>();
  const add = (s: Snippet) => { const k = s.lines.join("\n"); if (!seen.has(k)) { seen.add(k); out.push(s); } };
  for (const lines of CODE_SNIPPETS[lessonId] ?? []) add({ lines, lang: "py", output: runOutput(lines) });
  for (const section of lesson.sections) {
    const raw = (section.steps ?? []).filter((l) => ASCII_CODE.test(l) && LOOKS_CODE.test(l));
    if (!raw.length) continue;
    if (lang !== "py") {
      const lines = raw.map((l) => stripComment(l).code).filter((l) => l.trim());
      if (lines.length) add({ lines, lang });
      continue;
    }
    const plain: string[] = [];
    for (const l of raw) {
      const { code: c, comment } = stripComment(l);
      if (comment && c.trim() && !/^\s/.test(c)) {
        // "len(fruits)    # 3": as a program, print(len(fruits)), kept when it really prints the value in the comment.
        const printed = [...plain, `print(${c.trim()})`], got = runOutput(printed);
        if (got !== undefined && got.split("\n").pop() === unquote(comment)) add({ lines: [...plain.filter((p) => !p.trim().startsWith("print(")), `print(${c.trim()})`], lang: "py", output: undefined });
        if (!/^\w+\s*=/.test(c.trim())) continue;
      }
      if (c.trim()) plain.push(c);
    }
    if (plain.length && parses(plain)) add({ lines: plain, lang: "py", output: runOutput(plain) });
  }
  return out.map((s) => (s.lang === "py" && s.output === undefined ? { ...s, output: runOutput(s.lines) } : s));
}

// ---------- distractors ----------
const FUNCS_PY = ["print", "input", "len", "int", "str", "range", "max", "sum"];
const KEYWORD_SWAPS: Record<string, string[]> = {
  if: ["for", "while"], for: ["if", "while"], while: ["for", "if"], elif: ["else", "if"], else: ["elif", "if"], in: ["on", "at"],
  def: ["return", "class"], return: ["print", "def"], True: ["False", "true"], False: ["True", "false"], and: ["or", "not"], or: ["and", "not"],
  const: ["let", "var"], let: ["const", "var"], function: ["def", "return"], console: ["print", "document"], log: ["print", "write"],
};
const PUNCT_SWAPS: Record<string, string[]> = {
  "(": ["[", "{"], ")": ["]", "}"], "[": ["(", "{"], "]": [")", "}"], "{": ["(", "["], "}": [")", "]"],
  ":": [";", "."], ";": [":", ","], ",": [".", ";"], ".": [",", ":"],
};
const ARITH = ["+", "-", "*", "/"], COMPARE = ["==", ">=", "<=", ">", "<", "!="], ASSIGN = ["=", "==", ":"];

/** Wrong but believable pieces to put next to `tok` (never the token itself). */
export function distractorsFor(tok: CodeToken, others: string[], lang: CodeLang): string[] {
  const t = tok.text;
  let pool: string[] = [];
  if (tok.kind === "num") { const n = Number(t.replace(/[a-z%]+$/, "")), unit = t.slice(String(n).length); pool = [n + 1, n > 0 ? n - 1 : n + 2, n * 10].map((x) => `${x}${unit}`); }
  else if (tok.kind === "str") pool = [unquote(t.replace(/^[fF]/, "")), ...others.filter((o) => /^["']/.test(o))];
  else if (tok.kind === "op") pool = ARITH.includes(t) ? ARITH : COMPARE.includes(t) ? COMPARE : t === "=" ? ASSIGN : t === "+=" ? ["-=", "="] : ["=", "+"];
  else if (tok.kind === "punct") pool = PUNCT_SWAPS[t] ?? [";", ":"];
  else if (tok.kind === "name") pool = KEYWORD_SWAPS[t] ?? (lang === "py" && FUNCS_PY.includes(t) ? FUNCS_PY : others.filter((o) => /^[A-Za-z_]/.test(o) && !KEYWORD_SWAPS[o]));
  else if (tok.kind === "tag") { const name = /^<\/?([A-Za-z0-9]+)/.exec(t)?.[1] ?? ""; const other = ({ h1: "h2", h2: "h1", p: "div", a: "p", html: "body", head: "header", body: "main" } as Record<string, string>)[name] ?? "p"; pool = [t.replace(/^<\//, "<"), t.replace(/^<(?!\/)/, "</"), t.replace(name, other)]; }
  return [...new Set(pool)].filter((x) => x && x !== t);
}

const blankable = (t: CodeToken, stage: CodeStage, lang: CodeLang) => {
  if (t.kind === "comment" || t.kind === "tag") return t.kind === "tag" && stage > 1;
  if (stage === 1) {
    // Gentle start: the function name (print), a number, a text value or an arithmetic sign.
    if (t.kind === "name") return lang === "py" ? FUNCS_PY.includes(t.text) : !!KEYWORD_SWAPS[t.text];
    return t.kind === "num" || t.kind === "str" || (t.kind === "op" && ARITH.includes(t.text));
  }
  return t.text !== "." && t.text !== ",";
};

/** A seeded, stable shuffle (the same lesson always builds the same exercise). */
function seeded<T>(a: readonly T[], seed: number): T[] {
  const r = [...a]; let s = seed || 1;
  for (let i = r.length - 1; i > 0; i--) { s = (s * 1103515245 + 12345) & 0x7fffffff; const j = s % (i + 1); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}

// ---------- generators ----------
export function outputExercise(id: string, s: Snippet): CodeEx | null {
  if (s.lang !== "py" || !s.output) return null;
  const r = runPython(s.lines.join("\n"));
  if (!r.ok || !r.prints.length) return null;
  const right = r.output, lines = right.split("\n"), last = r.prints[r.prints.length - 1], k = lines.length - 1;
  const swapLast = (x: string) => [...lines.slice(0, k), x].join("\n");
  const wrong: string[] = [];
  const arg = last.args.length === 1 ? last.args[0] : null;
  if (arg) {
    const v = arg.value;
    if (arg.src && !/^["']/.test(arg.src) && arg.src !== last.text) wrong.push(swapLast(arg.src.replace(/^[fF](["'])/, "$1")));
    if (v.k === "str") {
      wrong.push(swapLast(`"${v.v}"`));
      // Another text from the same code (the other branch of an if, another list item).
      s.lines.flatMap((l) => tokenize(l)).filter((t) => t.kind === "str" && !/^[fF]/.test(t.text)).map((t) => unquote(t.text)).filter((x) => x !== v.v && x.trim()).forEach((x) => wrong.push(swapLast(x)));
    }
    if (v.k === "int") { const m = /^(\d+)\s*\+\s*(\d+)$/.exec(arg.src); if (m) wrong.push(swapLast(m[1] + m[2])); wrong.push(swapLast(String(v.v + 1)), swapLast(String(v.v - 1)), swapLast(`${v.v}.0`)); }
    if (v.k === "float") wrong.push(swapLast(Number.isInteger(v.v) ? String(v.v) : String(Math.floor(v.v))), swapLast(String(v.v * 2)));
    if (v.k === "bool") wrong.push(swapLast(v.v ? "False" : "True"));
  }
  if (lines.length > 1) wrong.push([...lines].reverse().join("\n"), lines.slice(1).join("\n"), lines.join(" "));
  if (arg?.src) wrong.push(swapLast(`print(${arg.src})`));
  // The most telling mistakes come first (the code itself instead of its result, quotes printed), so they always make it.
  const picked = [...new Set(wrong)].filter((w) => w !== right && w.trim()).slice(0, 3);
  if (!picked.length) return null;
  const options = seeded([right, ...picked], hash(id) + 7);
  return { type: "output", id, lang: "py", code: s.lines, options, answer: options.indexOf(right) };
}

export function fillExercise(id: string, s: Snippet, stage: CodeStage, blanks = stage === 1 ? 1 : 2): CodeEx | null {
  return fillWith(id, s, stage, blanks) ?? (blanks > 1 ? fillWith(id, s, stage, 1) : null);
}
function fillWith(id: string, s: Snippet, stage: CodeStage, blanks: number): CodeEx | null {
  const seed = hash(id);
  const all = s.lines.flatMap((l) => tokenize(l).map((t) => t.text));
  // Prefer the line that prints (or the last line), then the others.
  const order = seeded(s.lines.map((_, i) => i), seed).sort((a, b) => Number(/print|console\.log/.test(s.lines[b])) - Number(/print|console\.log/.test(s.lines[a])));
  for (const line of order) {
    const toks = tokenize(s.lines[line]);
    const cands = toks.map((t, i) => ({ t, i })).filter(({ t }) => blankable(t, stage, s.lang) && distractorsFor(t, all, s.lang).length);
    if (cands.length < blanks) continue;
    // Names, values and signs teach more than brackets: brackets are blanked only when nothing else is left.
    const chosen = seeded(cands, seed + line).sort((a, b) => Number(a.t.kind === "punct") - Number(b.t.kind === "punct")).slice(0, blanks).sort((a, b) => a.i - b.i);
    const answers = chosen.map((c) => c.t.text);
    const extra = seeded([...new Set(chosen.flatMap((c) => distractorsFor(c.t, all, s.lang).slice(0, 3)))].filter((x) => !answers.includes(x)), seed).slice(0, blanks === 1 ? 2 : 3);
    if (!extra.length) continue;
    return { type: "fill", id, lang: s.lang, code: s.lines, line, tokens: toks, blanks: chosen.map((c) => c.i), bank: seeded([...answers, ...extra], seed + 3), output: s.output };
  }
  return null;
}

export function buildExercise(id: string, s: Snippet): CodeEx | null {
  const seed = hash(id), all = s.lines.flatMap((l) => tokenize(l).map((t) => t.text));
  const order = seeded(s.lines.map((_, i) => i), seed).sort((a, b) => Number(/print|console\.log/.test(s.lines[b])) - Number(/print|console\.log/.test(s.lines[a])));
  for (const line of order) {
    const toks = code(tokenize(s.lines[line]));
    if (toks.length < 3 || toks.length > 10 || /:$/.test(s.lines[line].trim())) continue;
    const texts = toks.map((t) => t.text);
    const pool = toks.flatMap((t) => (t.kind === "punct" ? [] : distractorsFor(t, all, s.lang))).filter((x) => !texts.includes(x));
    const extra = seeded([...new Set(pool)], seed).slice(0, toks.length > 5 ? 1 : 2);
    return { type: "build", id, lang: s.lang, code: s.lines, line, indent: /^\s*/.exec(s.lines[line])![0], tokens: texts, extra, output: s.output };
  }
  return null;
}

export function runExercise(id: string, s: Snippet, stage: CodeStage): CodeEx | null {
  if (s.lang !== "py" || !s.output) return null;
  const seed = hash(id);
  const slots: Extract<CodeEx, { type: "run" }>["slots"] = [];
  const WORDS = ["Salam", "Kabul", "Barfi", "Herat"];
  s.lines.forEach((l, line) => tokenize(l).forEach((t) => {
    let choices: string[] = [];
    if (t.kind === "num") { const n = Number(t.text); choices = [t.text, String(n + 5), String(n * 2), String(n === 0 ? 1 : 0)]; }
    else if (t.kind === "str" && !/^[fF]/.test(t.text)) { const q = t.text[0]; choices = [t.text, ...seeded(WORDS, seed + line).map((w) => `${q}${w}${q}`)]; }
    else if (t.kind === "op" && ARITH.includes(t.text)) choices = [t.text, ...ARITH.filter((x) => x !== t.text)];
    choices = [...new Set(choices)].slice(0, 4);
    if (choices.length > 1) slots.push({ line, start: t.start, end: t.end, choices });
  }));
  if (!slots.length) return null;
  const nums = slots.filter((x) => /^\d/.test(x.choices[0]));
  const pick = seeded(nums.length ? nums : slots, seed).slice(0, stage === 3 ? 2 : 1).sort((a, b) => a.line - b.line || a.start - b.start);
  return { type: "run", id, lang: "py", code: s.lines, slots: pick };
}

// ---------- grading ----------
const sameOutput = (lines: string[], output: string | undefined) => { if (output === undefined) return false; const r = runPython(lines.join("\n")); return r.ok && r.output === output; };
const squash = (s: string) => s.replace(/\s+/g, "");

export function gradeFill(ex: Extract<CodeEx, { type: "fill" }>, chosen: readonly string[]): boolean {
  if (chosen.length !== ex.blanks.length) return false;
  if (ex.blanks.every((b, k) => ex.tokens[b].text === chosen[k])) return true;
  if (ex.lang !== "py") return false;
  // Another piece that makes the code print exactly the same is right too.
  const line = replaceTokens(ex.code[ex.line], ex.tokens, new Map(ex.blanks.map((b, k) => [b, chosen[k]])));
  return sameOutput(ex.code.map((l, i) => (i === ex.line ? line : l)), ex.output);
}

export function gradeBuild(ex: Extract<CodeEx, { type: "build" }>, chosen: readonly string[]): boolean {
  if (chosen.length === ex.tokens.length && chosen.every((c, i) => c === ex.tokens[i])) return true;
  if (ex.lang !== "py" || !chosen.length) return false;
  const line = ex.indent + joinTokens(chosen);
  if (squash(line) === squash(ex.code[ex.line])) return true;
  return sameOutput(ex.code.map((l, i) => (i === ex.line ? line : l)), ex.output);
}

/** Tokens back into one line of code with natural spacing (no space inside brackets or before , : ). */
export function joinTokens(toks: readonly string[]): string {
  let s = "";
  toks.forEach((t, i) => {
    const prev = toks[i - 1];
    const tight = i === 0 || /^[)\]},:;.]$/.test(t) || /^[([{.]$/.test(prev) || (t === "(" && /^[A-Za-z_]\w*$/.test(prev)) || (t === "[" && /^[A-Za-z_\])]\w*$/.test(prev));
    s += (tight ? "" : " ") + t;
  });
  return s;
}

export const runSlots = (ex: Extract<CodeEx, { type: "run" }>, values: readonly string[]) =>
  ex.code.map((l, line) => ex.slots.map((s, k) => ({ ...s, k })).filter((s) => s.line === line).sort((a, b) => b.start - a.start)
    .reduce((acc, s) => acc.slice(0, s.start) + values[s.k] + acc.slice(s.end), l));

// ---------- per lesson ----------
/** How far into its section this unit is: the first units ask only gentle questions. */
export function codeStage(unitInSection: number, sectionIndex: number): CodeStage {
  const early = sectionIndex === 0 ? 2 : 1; // the very first section eases in over two units
  return unitInSection < early ? 1 : unitInSection < early + 1 ? 2 : 3;
}

/** The extra code exercises for one lesson: graded ones (at most three) and the mini runner. */
export function codeExercises(lessonId: string, lesson: Lesson, stage: CodeStage): CodeEx[] {
  const snippets = lessonSnippets(lessonId, lesson);
  if (!snippets.length) return [];
  const runnable = snippets.filter((s) => s.lang === "py" && s.output);
  const fillable = snippets.filter((s) => s.lang !== "py" || parses(s.lines));
  const id = (k: string) => `${lessonId}#code-${k}`;
  const out: CodeEx[] = [];
  const add = (e: CodeEx | null) => { if (e) out.push(e); return !!e; };
  const first = (list: Snippet[], f: (s: Snippet, i: number) => CodeEx | null) => { for (let i = 0; i < list.length; i++) if (add(f(list[i], i))) return list[i]; return null; };
  const used = first(runnable, (s) => outputExercise(id("output"), s));
  // Snippets that run come first (their output is shown as the goal), and a different one from "tap the output" if there is one.
  const rest = (list: Snippet[]) => [...list.filter((s) => s !== used && s.output), ...list.filter((s) => s !== used && !s.output), ...list.filter((s) => s === used)];
  first(rest(fillable), (s) => fillExercise(id("fill"), s, stage));
  if (stage === 3) first(rest(seeded(fillable, hash(lessonId))), (s) => buildExercise(id("build"), s));
  first(runnable, (s) => runExercise(id("run"), s, stage));
  return out;
}
