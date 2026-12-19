// A small hand-written highlighter for the short code examples in lessons (Python, JavaScript, HTML/CSS snippets):
// comments, strings and called function names. Anything else stays plain text.

export type TokenKind = "plain" | "comment" | "string" | "fn";
export interface Token { kind: TokenKind; text: string }

const cache = new Map<string, Token[]>();
const CACHE_MAX = 120;

/** The line's tokens (cached, so a code card prepared ahead of time renders from the cache). */
export function tokenize(line: string): Token[] {
  const hit = cache.get(line);
  if (hit) return hit;
  const out = scan(line);
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!);
  cache.set(line, out);
  return out;
}

function scan(line: string): Token[] {
  const out: Token[] = [];
  const push = (kind: TokenKind, text: string) => {
    if (!text) return;
    const last = out[out.length - 1];
    if (last && last.kind === kind && kind === "plain") last.text += text; else out.push({ kind, text });
  };
  let i = 0;
  while (i < line.length) {
    const c = line[i];
    if (c === "#" || (c === "/" && line[i + 1] === "/")) { push("comment", line.slice(i)); break; }
    if (c === '"' || c === "'" || c === "`") {
      let j = i + 1;
      while (j < line.length && line[j] !== c) j += line[j] === "\\" ? 2 : 1;
      push("string", line.slice(i, Math.min(j + 1, line.length)));
      i = j + 1;
      continue;
    }
    const id = /^[A-Za-z_$][\w$]*/.exec(line.slice(i));
    if (id) {
      const after = line.slice(i + id[0].length);
      push(/^\s*\(/.test(after) ? "fn" : "plain", id[0]);
      i += id[0].length;
      continue;
    }
    push("plain", c);
    i++;
  }
  return out;
}
