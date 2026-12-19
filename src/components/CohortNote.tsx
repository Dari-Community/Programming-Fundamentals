// The line above the league table when it shows the learner's cohort (a small group of similar level).
import { Art } from "./ui";
import { useBT } from "../i18n/buddies";
import { fd } from "../lib/text";
import "../buddies.css";

export function CohortNote({ size }: { size: number }) {
  const b = useBT();
  return <p className="cohort-note"><Art name="target" className="art-lead" /><span><strong>{b.cohort(fd(size))}</strong> · {b.cohortSub}</span></p>;
}
