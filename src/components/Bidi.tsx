// Lesson text that mixes right-to-left words with English or code: each LTR piece sits in its own isolated box
// (dir="ltr", unicode-bidi: isolate), so punctuation and brackets stay where the sentence put them.
import { bidiRuns } from "../lib/bidi";

export function Bidi({ text }: { text: string | undefined | null }) {
  if (!text) return null;
  const runs = bidiRuns(text);
  if (runs.length === 1 && runs[0].ltr) return <bdi dir="ltr" className="ltr-run whole">{text}</bdi>;
  return <>{runs.map((r, i) => (r.ltr ? <bdi key={i} dir="ltr" className="ltr-run">{r.text}</bdi> : r.text))}</>;
}
