// A tiny, safe Python interpreter for the beginner subset the coding lessons use, so "Run" works offline in
// the app with no download: print, numbers, strings (with f-strings), + - * / // % **, comparisons, and/or/not,
// variables, lists (index, len, append), if/elif/else, for … in range(…)/list, while, def/return.
// It never calls eval or Function: source is tokenized and walked by hand, with hard limits on steps, output,
// string and list size and call depth, so a learner's snippet can never hang or flood the screen.

export type PyValue =
  | { k: "int"; v: number } | { k: "float"; v: number } | { k: "str"; v: string } | { k: "bool"; v: boolean }
  | { k: "none" } | { k: "list"; v: PyValue[] } | { k: "func"; name: string; params: string[]; body: Stmt[] }
  | { k: "builtin"; name: string } | { k: "method"; name: string; self: PyValue };

export class PyError extends Error {
  constructor(public kind: string, message: string, public line = 0) { super(message); }
}

export interface PrintCall { line: number; args: { src: string; value: PyValue }[]; text: string }
export interface RunResult { ok: boolean; output: string; error?: { kind: string; message: string; line: number }; prints: PrintCall[] }

export const LIMITS = { steps: 5000, output: 2000, str: 2000, list: 1000, depth: 30 };

// ---------- tokens ----------
type Tok = { t: "num" | "str" | "fstr" | "name" | "op" | "end"; v: string; pos: number };
const OPS = ["**=", "//=", "==", "!=", ">=", "<=", "+=", "-=", "*=", "/=", "%=", "**", "//", "+", "-", "*", "/", "%", "(", ")", "[", "]", ",", ":", "=", "<", ">", ".", "{", "}"];

function tokenize(src: string, line: number): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === " " || c === "\t") { i++; continue; }
    if (c === "#") break;
    const start = i;
    if (/[0-9]/.test(c) || (c === "." && /[0-9]/.test(src[i + 1] ?? ""))) {
      const m = /^(\d+\.?\d*|\.\d+)/.exec(src.slice(i))!;
      i += m[0].length; out.push({ t: "num", v: m[0], pos: start }); continue;
    }
    if (/[A-Za-z_]/.test(c)) {
      const m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(src.slice(i))!;
      const q = src[i + m[0].length];
      if ((m[0] === "f" || m[0] === "F") && (q === '"' || q === "'")) {
        i += 1; const s = readString(src, i, line); i = s.end; out.push({ t: "fstr", v: s.raw, pos: start }); continue;
      }
      i += m[0].length; out.push({ t: "name", v: m[0], pos: start }); continue;
    }
    if (c === '"' || c === "'") { const s = readString(src, i, line); i = s.end; out.push({ t: "str", v: unescape(s.raw), pos: start }); continue; }
    const op = OPS.find((o) => src.startsWith(o, i));
    if (!op) throw new PyError("SyntaxError", `invalid character '${c}'`, line);
    i += op.length; out.push({ t: "op", v: op, pos: start });
  }
  out.push({ t: "end", v: "", pos: src.length });
  return out;
}

function readString(src: string, i: number, line: number): { raw: string; end: number } {
  const q = src[i];
  let j = i + 1, raw = "";
  while (j < src.length && src[j] !== q) { if (src[j] === "\\" && j + 1 < src.length) { raw += src[j] + src[j + 1]; j += 2; } else raw += src[j++]; }
  if (j >= src.length) throw new PyError("SyntaxError", "unterminated string literal", line);
  return { raw, end: j + 1 };
}
const unescape = (s: string) => s.replace(/\\(.)/g, (_, ch: string) => ({ n: "\n", t: "\t", "\\": "\\", "'": "'", '"': '"' } as Record<string, string>)[ch] ?? `\\${ch}`);

// ---------- syntax tree ----------
type Expr =
  | { e: "lit"; v: PyValue } | { e: "name"; n: string } | { e: "fstr"; parts: (string | Expr)[] }
  | { e: "bin"; op: string; a: Expr; b: Expr } | { e: "un"; op: string; a: Expr }
  | { e: "cmp"; ops: string[]; items: Expr[] } | { e: "bool"; op: "and" | "or"; a: Expr; b: Expr }
  | { e: "list"; items: Expr[] } | { e: "index"; a: Expr; i: Expr } | { e: "attr"; a: Expr; n: string }
  | { e: "call"; f: Expr; args: { src: string; x: Expr }[] };
export type Stmt =
  | { s: "expr"; x: Expr; line: number } | { s: "assign"; target: Expr; x: Expr; line: number } | { s: "aug"; op: string; target: Expr; x: Expr; line: number }
  | { s: "if"; branches: { cond: Expr | null; body: Stmt[] }[]; line: number } | { s: "while"; cond: Expr; body: Stmt[]; line: number }
  | { s: "for"; name: string; iter: Expr; body: Stmt[]; line: number } | { s: "def"; name: string; params: string[]; body: Stmt[]; line: number }
  | { s: "return"; x: Expr | null; line: number } | { s: "pass" | "break" | "continue"; line: number };

class Parser {
  i = 0;
  constructor(private toks: Tok[], private src: string, private line: number) {}
  peek(o = 0) { return this.toks[this.i + o]; }
  next() { return this.toks[this.i++]; }
  is(v: string) { const t = this.peek(); return (t.t === "op" || t.t === "name") && t.v === v; }
  eat(v: string) { if (!this.is(v)) throw new PyError("SyntaxError", `expected '${v}'`, this.line); return this.next(); }
  atEnd() { return this.peek().t === "end"; }
  expr(): Expr { return this.or(); }
  or(): Expr { let a = this.and(); while (this.is("or")) { this.next(); a = { e: "bool", op: "or", a, b: this.and() }; } return a; }
  and(): Expr { let a = this.not(); while (this.is("and")) { this.next(); a = { e: "bool", op: "and", a, b: this.not() }; } return a; }
  not(): Expr { if (this.is("not")) { this.next(); return { e: "un", op: "not", a: this.not() }; } return this.cmp(); }
  cmp(): Expr {
    const first = this.add(); const ops: string[] = [], items = [first];
    for (;;) {
      const t = this.peek();
      if (t.t === "op" && ["==", "!=", "<", ">", "<=", ">="].includes(t.v)) { this.next(); ops.push(t.v); }
      else if (this.is("in")) { this.next(); ops.push("in"); }
      else if (this.is("not") && this.peek(1).v === "in") { this.next(); this.next(); ops.push("not in"); }
      else break;
      items.push(this.add());
    }
    return ops.length ? { e: "cmp", ops, items } : first;
  }
  add(): Expr { let a = this.mul(); while (this.is("+") || this.is("-")) { const op = this.next().v; a = { e: "bin", op, a, b: this.mul() }; } return a; }
  mul(): Expr { let a = this.unary(); while (["*", "/", "//", "%"].some((o) => this.is(o))) { const op = this.next().v; a = { e: "bin", op, a, b: this.unary() }; } return a; }
  unary(): Expr { if (this.is("-") || this.is("+")) { const op = this.next().v; return { e: "un", op, a: this.unary() }; } return this.pow(); }
  pow(): Expr { const a = this.postfix(); if (this.is("**")) { this.next(); return { e: "bin", op: "**", a, b: this.unary() }; } return a; }
  postfix(): Expr {
    let a = this.atom();
    for (;;) {
      if (this.is("(")) {
        this.next(); const args: { src: string; x: Expr }[] = [];
        while (!this.is(")")) {
          const from = this.peek().pos; const x = this.expr();
          args.push({ src: this.src.slice(from, this.peek().pos).trim(), x });
          if (!this.is(")")) this.eat(",");
        }
        this.eat(")"); a = { e: "call", f: a, args };
      } else if (this.is("[")) { this.next(); const i = this.expr(); this.eat("]"); a = { e: "index", a, i }; }
      else if (this.is(".")) { this.next(); const n = this.next(); if (n.t !== "name") throw new PyError("SyntaxError", "invalid syntax", this.line); a = { e: "attr", a, n: n.v }; }
      else return a;
    }
  }
  atom(): Expr {
    const t = this.next();
    if (t.t === "num") return { e: "lit", v: /[.]/.test(t.v) ? { k: "float", v: Number(t.v) } : { k: "int", v: Number(t.v) } };
    if (t.t === "str") {
      let v = t.v; while (this.peek().t === "str") v += this.next().v; // "a" "b" joins like Python
      return { e: "lit", v: { k: "str", v } };
    }
    if (t.t === "fstr") return { e: "fstr", parts: parseF(t.v, this.line) };
    if (t.t === "name") {
      if (t.v === "True" || t.v === "False") return { e: "lit", v: { k: "bool", v: t.v === "True" } };
      if (t.v === "None") return { e: "lit", v: { k: "none" } };
      if (KEYWORDS.has(t.v)) throw new PyError("SyntaxError", "invalid syntax", this.line);
      return { e: "name", n: t.v };
    }
    if (t.t === "op" && t.v === "(") { const x = this.expr(); this.eat(")"); return x; }
    if (t.t === "op" && t.v === "[") {
      const items: Expr[] = [];
      while (!this.is("]")) { items.push(this.expr()); if (!this.is("]")) this.eat(","); }
      this.eat("]"); return { e: "list", items };
    }
    throw new PyError("SyntaxError", "invalid syntax", this.line);
  }
}
const KEYWORDS = new Set(["if", "elif", "else", "for", "while", "def", "return", "in", "not", "and", "or", "pass", "break", "continue", "import", "from", "class", "try", "except", "with", "as", "lambda", "global", "del", "yield", "raise"]);

function parseF(raw: string, line: number): (string | Expr)[] {
  const parts: (string | Expr)[] = [];
  let i = 0, text = "";
  while (i < raw.length) {
    if (raw.startsWith("{{", i)) { text += "{"; i += 2; continue; }
    if (raw.startsWith("}}", i)) { text += "}"; i += 2; continue; }
    if (raw[i] === "{") {
      const close = raw.indexOf("}", i);
      if (close < 0) throw new PyError("SyntaxError", "f-string: expecting '}'", line);
      const inner = raw.slice(i + 1, close);
      if (/[:!]/.test(inner.replace(/(["']).*?\1/g, "").replace(/[=!<>]=/g, ""))) throw new PyError("Unsupported", "format specs are not supported here", line);
      if (text) parts.push(unescape(text)); text = "";
      const p = new Parser(tokenize(inner, line), inner, line); const x = p.expr();
      if (!p.atEnd()) throw new PyError("SyntaxError", "f-string: invalid syntax", line);
      parts.push(x); i = close + 1; continue;
    }
    text += raw[i++];
  }
  if (text) parts.push(unescape(text));
  return parts;
}

interface Line { indent: number; text: string; no: number }
function parseBlock(lines: Line[], at: { i: number }, indent: number): Stmt[] {
  const out: Stmt[] = [];
  while (at.i < lines.length) {
    const ln = lines[at.i];
    if (ln.indent < indent) break;
    if (ln.indent > indent) throw new PyError("IndentationError", "unexpected indent", ln.no);
    at.i++;
    const toks = tokenize(ln.text, ln.no);
    const p = new Parser(toks, ln.text, ln.no);
    const head = toks[0];
    const body = (): Stmt[] => {
      // "if x: print(x)" on one line, or an indented block below.
      const colon = p.eat(":"), rest = ln.text.slice(colon.pos + 1).trim();
      if (rest && !rest.startsWith("#")) return parseBlock([{ indent: 0, text: rest, no: ln.no }], { i: 0 }, 0);
      const next = lines[at.i];
      if (!next || next.indent <= indent) throw new PyError("IndentationError", "expected an indented block", ln.no);
      return parseBlock(lines, at, next.indent);
    };
    const done = () => { if (!p.atEnd()) throw new PyError("SyntaxError", "invalid syntax", ln.no); };
    if (head.t === "name" && head.v === "if") {
      p.next(); const branches = [{ cond: p.expr() as Expr | null, body: body() }];
      for (;;) {
        const n = lines[at.i]; if (!n || n.indent !== indent) break;
        const m = /^(elif|else)\b/.exec(n.text); if (!m) break;
        at.i++; const tk = tokenize(n.text, n.no); const q = new Parser(tk, n.text, n.no); q.next();
        const cond = m[1] === "elif" ? q.expr() : null;
        const colon = q.eat(":"), rest = n.text.slice(colon.pos + 1).trim();
        let b: Stmt[];
        if (rest && !rest.startsWith("#")) b = parseBlock([{ indent: 0, text: rest, no: n.no }], { i: 0 }, 0);
        else { const nx = lines[at.i]; if (!nx || nx.indent <= indent) throw new PyError("IndentationError", "expected an indented block", n.no); b = parseBlock(lines, at, nx.indent); }
        branches.push({ cond, body: b });
        if (m[1] === "else") break;
      }
      out.push({ s: "if", branches, line: ln.no }); continue;
    }
    if (head.t === "name" && (head.v === "elif" || head.v === "else")) throw new PyError("SyntaxError", "invalid syntax", ln.no);
    if (head.t === "name" && head.v === "while") { p.next(); const cond = p.expr(); out.push({ s: "while", cond, body: body(), line: ln.no }); continue; }
    if (head.t === "name" && head.v === "for") {
      p.next(); const n = p.next(); if (n.t !== "name") throw new PyError("SyntaxError", "invalid syntax", ln.no);
      p.eat("in"); const iter = p.expr(); out.push({ s: "for", name: n.v, iter, body: body(), line: ln.no }); continue;
    }
    if (head.t === "name" && head.v === "def") {
      p.next(); const n = p.next(); if (n.t !== "name") throw new PyError("SyntaxError", "invalid syntax", ln.no);
      p.eat("("); const params: string[] = [];
      while (!p.is(")")) { const a = p.next(); if (a.t !== "name") throw new PyError("Unsupported", "only simple parameters are supported here", ln.no); params.push(a.v); if (!p.is(")")) p.eat(","); }
      p.eat(")"); out.push({ s: "def", name: n.v, params, body: body(), line: ln.no }); continue;
    }
    if (head.t === "name" && head.v === "return") { p.next(); const x = p.atEnd() ? null : p.expr(); done(); out.push({ s: "return", x, line: ln.no }); continue; }
    if (head.t === "name" && (head.v === "pass" || head.v === "break" || head.v === "continue")) { p.next(); done(); out.push({ s: head.v, line: ln.no }); continue; }
    if (head.t === "name" && ["import", "from", "class", "try", "except", "with", "lambda", "global", "del", "yield", "raise"].includes(head.v)) throw new PyError("Unsupported", `'${head.v}' is not supported here`, ln.no);
    const x = p.expr();
    if (p.is("=")) { p.next(); checkTarget(x, ln.no); const v = p.expr(); done(); out.push({ s: "assign", target: x, x: v, line: ln.no }); continue; }
    const aug = p.peek();
    if (aug.t === "op" && /^(\*\*|\/\/|[+\-*/%])=$/.test(aug.v)) { p.next(); checkTarget(x, ln.no); const v = p.expr(); done(); out.push({ s: "aug", op: aug.v.slice(0, -1), target: x, x: v, line: ln.no }); continue; }
    done(); out.push({ s: "expr", x, line: ln.no });
  }
  return out;
}
function checkTarget(x: Expr, line: number) { if (x.e !== "name" && x.e !== "index") throw new PyError("SyntaxError", "cannot assign to expression", line); }

export function parse(code: string): Stmt[] {
  const lines: Line[] = [];
  code.replace(/\r/g, "").split("\n").forEach((text, k) => {
    const stripped = text.replace(/\s+$/, "");
    if (!stripped.trim() || stripped.trim().startsWith("#")) return;
    if (/^\s*\t/.test(stripped)) throw new PyError("Unsupported", "use spaces for indentation", k + 1);
    lines.push({ indent: stripped.length - stripped.trimStart().length, text: stripped.trim(), no: k + 1 });
  });
  if (!lines.length) return [];
  const at = { i: 0 };
  const body = parseBlock(lines, at, lines[0].indent);
  if (lines[0].indent !== 0) throw new PyError("IndentationError", "unexpected indent", lines[0].no);
  if (at.i < lines.length) throw new PyError("IndentationError", "unindent does not match any outer indentation level", lines[at.i].no);
  return body;
}

// ---------- values ----------
const int = (v: number): PyValue => { if (!Number.isSafeInteger(v)) throw new PyError("Limit", "number too big for this runner"); return { k: "int", v }; };
const float = (v: number): PyValue => { if (!Number.isFinite(v)) throw new PyError("OverflowError", "numerical result out of range"); return { k: "float", v }; };
const str = (v: string): PyValue => { if (v.length > LIMITS.str) throw new PyError("Limit", "text too long for this runner"); return { k: "str", v }; };
const NONE: PyValue = { k: "none" };
export const typeName = (x: PyValue) => ({ int: "int", float: "float", str: "str", bool: "bool", none: "NoneType", list: "list", func: "function", builtin: "builtin_function_or_method", method: "method" })[x.k];
const isNum = (x: PyValue): x is { k: "int" | "float" | "bool"; v: number } & PyValue => x.k === "int" || x.k === "float" || x.k === "bool";
const num = (x: PyValue) => (x.k === "bool" ? (x.v ? 1 : 0) : (x as { v: number }).v);

function floatRepr(v: number): string {
  if (Number.isInteger(v) && Math.abs(v) < 1e16) return v.toFixed(1);
  const s = String(v);
  return s.replace(/e\+?(-?)(\d)$/, "e$1+0$2").replace("e+-", "e-").replace(/e(\d)/, "e+$1");
}
export function toStr(x: PyValue): string {
  switch (x.k) {
    case "int": return String(x.v);
    case "float": return floatRepr(x.v);
    case "str": return x.v;
    case "bool": return x.v ? "True" : "False";
    case "none": return "None";
    case "list": return `[${x.v.map(repr).join(", ")}]`;
    case "func": return `<function ${x.name}>`;
    case "builtin": return `<built-in function ${x.name}>`;
    case "method": return `<method ${x.name}>`;
  }
}
export function repr(x: PyValue): string {
  if (x.k !== "str") return toStr(x);
  const q = x.v.includes("'") && !x.v.includes('"') ? '"' : "'";
  return q + x.v.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(new RegExp(q, "g"), `\\${q}`) + q;
}
const truthy = (x: PyValue): boolean => x.k === "none" ? false : x.k === "str" ? x.v.length > 0 : x.k === "list" ? x.v.length > 0 : isNum(x) ? num(x) !== 0 : true;

function eq(a: PyValue, b: PyValue): boolean {
  if (isNum(a) && isNum(b)) return num(a) === num(b);
  if (a.k === "str" && b.k === "str") return a.v === b.v;
  if (a.k === "none" && b.k === "none") return true;
  if (a.k === "list" && b.k === "list") return a.v.length === b.v.length && a.v.every((x, i) => eq(x, b.v[i]));
  return a === b;
}

// ---------- run ----------
const LIST_METHODS = new Set(["append", "pop"]), STR_METHODS = new Set(["upper", "lower", "strip", "title"]);
class Flow { constructor(public kind: "break" | "continue" | "return", public value: PyValue = NONE) {} }

export function runPython(code: string): RunResult {
  const out: string[] = [];
  const prints: PrintCall[] = [];
  let size = 0, steps = 0, depth = 0, line = 0;
  const globals = new Map<string, PyValue>();
  const tick = () => { if (++steps > LIMITS.steps) throw new PyError("Limit", "the program ran too long"); };
  const BUILTINS = new Set(["print", "len", "str", "int", "float", "abs", "max", "min", "sum", "range", "round", "bool", "type", "input"]);

  const typeErr = (op: string, a: PyValue, b: PyValue) => new PyError("TypeError", `unsupported operand type(s) for ${op}: '${typeName(a)}' and '${typeName(b)}'`, line);
  function bin(op: string, a: PyValue, b: PyValue): PyValue {
    if (isNum(a) && isNum(b)) {
      const x = num(a), y = num(b), f = a.k === "float" || b.k === "float";
      switch (op) {
        case "+": return f ? float(x + y) : int(x + y);
        case "-": return f ? float(x - y) : int(x - y);
        case "*": return f ? float(x * y) : int(x * y);
        case "/": if (y === 0) throw new PyError("ZeroDivisionError", "division by zero", line); return float(x / y);
        case "//": if (y === 0) throw new PyError("ZeroDivisionError", "integer division or modulo by zero", line); return f ? float(Math.floor(x / y)) : int(Math.floor(x / y));
        case "%": if (y === 0) throw new PyError("ZeroDivisionError", "integer modulo by zero", line); { const r = ((x % y) + y) % y; return f ? float(r) : int(r); }
        case "**": return !f && y >= 0 ? int(x ** y) : float(x ** y);
      }
    }
    if (op === "+" && a.k === "str") { if (b.k !== "str") throw new PyError("TypeError", `can only concatenate str (not "${typeName(b)}") to str`, line); return str(a.v + b.v); }
    if (op === "+" && a.k === "list" && b.k === "list") return mkList([...a.v, ...b.v]);
    if (op === "*") {
      const [s, n] = a.k === "int" || a.k === "bool" ? [b, a] : [a, b];
      if ((n.k === "int" || n.k === "bool") && s.k === "str") { const c = Math.max(0, num(n)); if (s.v.length * c > LIMITS.str) throw new PyError("Limit", "text too long for this runner", line); return str(s.v.repeat(c)); }
      if ((n.k === "int" || n.k === "bool") && s.k === "list") { const c = Math.max(0, num(n)); if (s.v.length * c > LIMITS.list) throw new PyError("Limit", "list too long for this runner", line); return mkList(Array.from({ length: c }, () => s.v).flat()); }
    }
    throw typeErr(op, a, b);
  }
  const mkList = (v: PyValue[]): PyValue => { if (v.length > LIMITS.list) throw new PyError("Limit", "list too long for this runner", line); return { k: "list", v }; };
  function compare(op: string, a: PyValue, b: PyValue): boolean {
    if (op === "==") return eq(a, b);
    if (op === "!=") return !eq(a, b);
    if (op === "in" || op === "not in") {
      let r: boolean;
      if (b.k === "str") { if (a.k !== "str") throw new PyError("TypeError", `'in <string>' requires string as left operand, not ${typeName(a)}`, line); r = b.v.includes(a.v); }
      else if (b.k === "list") r = b.v.some((x) => eq(x, a));
      else throw new PyError("TypeError", `argument of type '${typeName(b)}' is not iterable`, line);
      return op === "in" ? r : !r;
    }
    let c: number;
    if (isNum(a) && isNum(b)) c = num(a) - num(b);
    else if (a.k === "str" && b.k === "str") c = a.v < b.v ? -1 : a.v > b.v ? 1 : 0;
    else throw new PyError("TypeError", `'${op}' not supported between instances of '${typeName(a)}' and '${typeName(b)}'`, line);
    return op === "<" ? c < 0 : op === ">" ? c > 0 : op === "<=" ? c <= 0 : c >= 0;
  }
  function lookup(n: string, scope: Map<string, PyValue>): PyValue {
    const v = scope.get(n) ?? globals.get(n);
    if (v) return v;
    if (BUILTINS.has(n)) return { k: "builtin", name: n };
    throw new PyError("NameError", `name '${n}' is not defined`, line);
  }
  function listIndex(a: PyValue, i: PyValue): number {
    if (a.k !== "list" && a.k !== "str") throw new PyError("TypeError", `'${typeName(a)}' object is not subscriptable`, line);
    if (i.k !== "int" && i.k !== "bool") throw new PyError("TypeError", `${a.k === "str" ? "string" : "list"} indices must be integers, not ${typeName(i)}`, line);
    const n = a.v.length, k = num(i) < 0 ? num(i) + n : num(i);
    if (k < 0 || k >= n) throw new PyError("IndexError", `${a.k === "str" ? "string" : "list"} index out of range`, line);
    return k;
  }
  function iterate(x: PyValue): PyValue[] {
    if (x.k === "list") return [...x.v];
    if (x.k === "str") return [...x.v].map((c) => ({ k: "str", v: c }));
    throw new PyError("TypeError", `'${typeName(x)}' object is not iterable`, line);
  }
  function callBuiltin(name: string, args: PyValue[], srcs: string[]): PyValue {
    const one = () => { if (args.length !== 1) throw new PyError("TypeError", `${name}() takes exactly one argument (${args.length} given)`, line); return args[0]; };
    switch (name) {
      case "print": {
        const text = args.map(toStr).join(" ");
        size += text.length + 1;
        if (size > LIMITS.output) throw new PyError("Limit", "too much output for this runner", line);
        out.push(text); prints.push({ line, args: args.map((value, i) => ({ src: srcs[i], value })), text });
        return NONE;
      }
      case "len": { const a = one(); if (a.k === "str" || a.k === "list") return int(a.v.length); throw new PyError("TypeError", `object of type '${typeName(a)}' has no len()`, line); }
      case "str": return args.length ? str(toStr(one())) : str("");
      case "bool": return { k: "bool", v: args.length ? truthy(one()) : false };
      case "int": {
        if (!args.length) return int(0);
        const a = one();
        if (a.k === "str") { const t = a.v.trim().replace(/_/g, ""); if (!/^[+-]?\d+$/.test(t)) throw new PyError("ValueError", `invalid literal for int() with base 10: ${repr(a)}`, line); return int(Number(t)); }
        if (isNum(a)) return int(Math.trunc(num(a)));
        throw new PyError("TypeError", `int() argument must be a string or a number, not '${typeName(a)}'`, line);
      }
      case "float": {
        if (!args.length) return float(0);
        const a = one();
        if (a.k === "str") { const t = a.v.trim(); if (!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(t)) throw new PyError("ValueError", `could not convert string to float: ${repr(a)}`, line); return float(Number(t)); }
        if (isNum(a)) return float(num(a));
        throw new PyError("TypeError", `float() argument must be a string or a number, not '${typeName(a)}'`, line);
      }
      case "abs": { const a = one(); if (!isNum(a)) throw new PyError("TypeError", `bad operand type for abs(): '${typeName(a)}'`, line); return a.k === "float" ? float(Math.abs(a.v)) : int(Math.abs(num(a))); }
      case "round": {
        const a = args[0]; if (!a || !isNum(a)) throw new PyError("TypeError", "round() needs a number", line);
        const d = args[1] ? num(args[1]) : 0, m = 10 ** d, x = num(a) * m, r = Math.round(x), even = Math.abs(x % 1) === 0.5 ? (r % 2 === 0 ? r : r - 1) : r;
        return args[1] ? float(even / m) : int(even);
      }
      case "max": case "min": case "sum": {
        const items = args.length === 1 ? iterate(args[0]) : args;
        if (name === "sum") return items.reduce((acc, x) => bin("+", acc, x), int(0) as PyValue);
        if (!items.length) throw new PyError("ValueError", `${name}() arg is an empty sequence`, line);
        return items.reduce((acc, x) => (compare(name === "max" ? ">" : "<", x, acc) ? x : acc));
      }
      case "range": {
        const n = args.map((a) => { if (a.k !== "int" && a.k !== "bool") throw new PyError("TypeError", `'${typeName(a)}' object cannot be interpreted as an integer`, line); return num(a); });
        const [start, stop, step] = n.length === 1 ? [0, n[0], 1] : [n[0], n[1], n[2] ?? 1];
        if (!n.length || n.length > 3) throw new PyError("TypeError", "range expected 1 to 3 arguments", line);
        if (step === 0) throw new PyError("ValueError", "range() arg 3 must not be zero", line);
        const v: PyValue[] = [];
        for (let i = start; step > 0 ? i < stop : i > stop; i += step) { if (v.length >= LIMITS.list) throw new PyError("Limit", "range too long for this runner", line); v.push(int(i)); }
        return { k: "list", v };
      }
      case "type": return str(`<class '${typeName(one())}'>`);
      case "input": throw new PyError("Unsupported", "input() is not available in this runner", line);
    }
    throw new PyError("NameError", `name '${name}' is not defined`, line);
  }
  function callMethod(name: string, self: PyValue, args: PyValue[]): PyValue {
    if (self.k === "list" && name === "append") { if (args.length !== 1) throw new PyError("TypeError", "append() takes exactly one argument", line); if (self.v.length >= LIMITS.list) throw new PyError("Limit", "list too long for this runner", line); self.v.push(args[0]); return NONE; }
    if (self.k === "list" && name === "pop") { if (!self.v.length) throw new PyError("IndexError", "pop from empty list", line); const k = args[0] ? listIndex(self, args[0]) : self.v.length - 1; return self.v.splice(k, 1)[0]; }
    if (self.k === "str" && args.length === 0) {
      if (name === "upper") return str(self.v.toUpperCase());
      if (name === "lower") return str(self.v.toLowerCase());
      if (name === "strip") return str(self.v.trim());
      if (name === "title") return str(self.v.toLowerCase().replace(/(^|[^a-z])([a-z])/g, (_, p: string, c: string) => p + c.toUpperCase()));
    }
    throw new PyError("AttributeError", `'${typeName(self)}' object has no attribute '${name}'`, line);
  }
  function ev(x: Expr, scope: Map<string, PyValue>): PyValue {
    tick();
    switch (x.e) {
      case "lit": return x.v;
      case "name": return lookup(x.n, scope);
      case "fstr": return str(x.parts.map((p) => (typeof p === "string" ? p : toStr(ev(p, scope)))).join(""));
      case "list": return mkList(x.items.map((i) => ev(i, scope)));
      case "bool": { const a = ev(x.a, scope); return (x.op === "and" ? !truthy(a) : truthy(a)) ? a : ev(x.b, scope); }
      case "un": {
        const a = ev(x.a, scope);
        if (x.op === "not") return { k: "bool", v: !truthy(a) };
        if (!isNum(a)) throw new PyError("TypeError", `bad operand type for unary ${x.op}: '${typeName(a)}'`, line);
        return x.op === "-" ? (a.k === "float" ? float(-a.v) : int(-num(a))) : a.k === "float" ? a : int(num(a));
      }
      case "bin": return bin(x.op, ev(x.a, scope), ev(x.b, scope));
      case "cmp": {
        let a = ev(x.items[0], scope);
        for (let k = 0; k < x.ops.length; k++) { const b = ev(x.items[k + 1], scope); if (!compare(x.ops[k], a, b)) return { k: "bool", v: false }; a = b; }
        return { k: "bool", v: true };
      }
      case "index": { const a = ev(x.a, scope), i = ev(x.i, scope), k = listIndex(a, i); return a.k === "str" ? str(a.v[k]) : (a as { v: PyValue[] }).v[k]; }
      case "attr": {
        const self = ev(x.a, scope), ok = (self.k === "list" && LIST_METHODS.has(x.n)) || (self.k === "str" && STR_METHODS.has(x.n));
        if (!ok) throw new PyError("AttributeError", `'${typeName(self)}' object has no attribute '${x.n}'`, line);
        return { k: "method", name: x.n, self };
      }
      case "call": {
        const f = ev(x.f, scope), args = x.args.map((a) => ev(a.x, scope));
        if (f.k === "builtin") return callBuiltin(f.name, args, x.args.map((a) => a.src));
        if (f.k === "method") return callMethod(f.name, f.self, args);
        if (f.k === "func") {
          if (args.length !== f.params.length) throw new PyError("TypeError", `${f.name}() takes ${f.params.length} positional argument${f.params.length === 1 ? "" : "s"} but ${args.length} ${args.length === 1 ? "was" : "were"} given`, line);
          if (++depth > LIMITS.depth) throw new PyError("RecursionError", "maximum recursion depth exceeded", line);
          const local = new Map(f.params.map((p, i) => [p, args[i]]));
          const at = line;
          try { block(f.body, local); } catch (e) { if (e instanceof Flow && e.kind === "return") return e.value; throw e; } finally { depth--; line = at; }
          return NONE;
        }
        throw new PyError("TypeError", `'${typeName(f)}' object is not callable`, line);
      }
    }
  }
  function assign(target: Expr, v: PyValue, scope: Map<string, PyValue>) {
    if (target.e === "name") { scope.set(target.n, v); return; }
    if (target.e === "index") {
      const a = ev(target.a, scope), i = ev(target.i, scope);
      if (a.k !== "list") throw new PyError("TypeError", `'${typeName(a)}' object does not support item assignment`, line);
      a.v[listIndex(a, i)] = v;
    }
  }
  function block(body: Stmt[], scope: Map<string, PyValue>) {
    for (const st of body) {
      tick(); line = st.line;
      switch (st.s) {
        case "expr": ev(st.x, scope); break;
        case "assign": assign(st.target, ev(st.x, scope), scope); break;
        case "aug": assign(st.target, bin(st.op, ev(st.target, scope), ev(st.x, scope)), scope); break;
        case "if": for (const b of st.branches) if (!b.cond || truthy(ev(b.cond, scope))) { block(b.body, scope); break; } break;
        case "while":
          while (truthy(ev(st.cond, scope))) {
            try { block(st.body, scope); } catch (e) { if (e instanceof Flow && e.kind === "break") break; if (e instanceof Flow && e.kind === "continue") continue; throw e; }
            line = st.line;
          }
          break;
        case "for":
          for (const v of iterate(ev(st.iter, scope))) {
            scope.set(st.name, v);
            try { block(st.body, scope); } catch (e) { if (e instanceof Flow && e.kind === "break") break; if (e instanceof Flow && e.kind === "continue") continue; throw e; }
            line = st.line;
          }
          break;
        case "def": scope.set(st.name, { k: "func", name: st.name, params: st.params, body: st.body }); break;
        case "return": if (scope === globals) throw new PyError("SyntaxError", "'return' outside function", line); throw new Flow("return", st.x ? ev(st.x, scope) : NONE);
        case "pass": break;
        case "break": case "continue": throw new Flow(st.s);
      }
    }
  }
  try {
    block(parse(code), globals);
    return { ok: true, output: out.join("\n"), prints };
  } catch (e) {
    if (e instanceof Flow) return { ok: false, output: out.join("\n"), prints, error: { kind: "SyntaxError", message: `'${e.kind}' outside loop`, line } };
    if (e instanceof PyError) return { ok: false, output: out.join("\n"), prints, error: { kind: e.kind, message: e.message, line: e.line || line } };
    if (e instanceof RangeError) return { ok: false, output: out.join("\n"), prints, error: { kind: "Limit", message: "the program is too deep for this runner", line } };
    throw e;
  }
}
