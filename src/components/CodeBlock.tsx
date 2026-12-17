// A lesson's code example: dark card, left to right, line numbers in their own column (not selectable, not copied)
// and light highlighting from lib/highlight.ts.
import { tokenize } from "../lib/highlight";

export function CodeBlock({ lines, label }: { lines: readonly string[]; label?: string }) {
  return (
    <figure className="code-card" dir="ltr" aria-label={label}>
      <pre><code>{lines.map((line, i) => (
        <span key={i} className="code-row">
          <span className="code-ln" aria-hidden="true">{i + 1}</span>
          <span className="code-line">{line ? tokenize(line).map((tk, j) => (tk.kind === "plain" ? tk.text : <span key={j} className={`tk-${tk.kind}`}>{tk.text}</span>)) : " "}{"\n"}</span>
        </span>
      ))}</code></pre>
    </figure>
  );
}
