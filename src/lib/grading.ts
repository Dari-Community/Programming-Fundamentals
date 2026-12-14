import type { Question } from "../content/schema";
import { norm } from "./text";

export function isCorrect(q: Question, value: string): boolean {
  if (q.type === "mcq") return Number(value) === q.answer;
  if (q.type === "tf") return String(q.answer) === value;
  return q.answer.some((a) => norm(a) === norm(value));
}
