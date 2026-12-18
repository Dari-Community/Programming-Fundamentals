// @vitest-environment jsdom
// Letter tracing on screen: the help each level shows, a correct trace finishing the step as a right answer, and a
// miss that only replays the demo (never a wrong answer, so no energy is lost).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";

vi.mock("../lib/speech", async (orig) => ({ ...(await orig<typeof import("../lib/speech")>()), say: () => {} }));

import { TraceStep } from "./Trace";
import { strokesOf, type Pt } from "../lib/strokes";
import { viewOf } from "../lib/trace";
import type { Step } from "./common";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const answers: boolean[] = [];
const common = {
  frame: (body: ReactNode, footer: ReactNode) => <div>{body}{footer}</div>,
  guide: { image: "x.webp" } as never, speech: true, quitting: false, broke: 0, onAnswer: (ok: boolean) => answers.push(ok), onNext: () => {},
} as unknown as import("./common").StepProps;
const step = (letter: string, level: 1 | 2 | 3): Extract<Step, { kind: "question" }> =>
  ({ kind: "question", id: "t#0", q: { type: "trace", prompt: "✍️", letter, level, speak: letter.toUpperCase(), emoji: "🦁" } });

describe("tracing step", () => {
  let el: HTMLDivElement, root: Root;
  beforeEach(() => { vi.useFakeTimers(); answers.length = 0; el = document.createElement("div"); document.body.append(el); root = createRoot(el); });
  afterEach(() => { act(() => root.unmount()); el.remove(); vi.useRealTimers(); });

  const box = () => el.querySelector<SVGSVGElement>("[data-testid=trace-box]")!;
  /** Draw a path given in box units: the drawing area is 300 × 300 pixels at (0, 0). */
  function draw(letter: string, pts: readonly Pt[]) {
    const svg = box(), v = viewOf(strokesOf(letter));
    svg.getBoundingClientRect = () => ({ left: 0, top: 0, width: 300, height: 300, right: 300, bottom: 300, x: 0, y: 0, toJSON() {} });
    const at = ([x, y]: Pt) => ({ clientX: ((x - v.x) / v.size) * 300, clientY: ((y - v.y) / v.size) * 300 });
    const fire = (type: string, p: Pt) => {
      const e = new MouseEvent(type, { bubbles: true, cancelable: true, ...at(p) });
      Object.defineProperty(e, "pointerId", { value: 1 });
      act(() => { svg.dispatchEvent(e); });
    };
    fire("pointerdown", pts[0]);
    for (const p of pts.slice(1)) fire("pointermove", p);
    fire("pointerup", pts[pts.length - 1]);
  }
  const dense = (s: readonly Pt[]) => s.flatMap((p, i) => (i ? Array.from({ length: 8 }, (_, k) => [s[i - 1][0] + ((p[0] - s[i - 1][0]) * (k + 1)) / 8, s[i - 1][1] + ((p[1] - s[i - 1][1]) * (k + 1)) / 8] as Pt) : [p]));

  it("level 1 shows the grey letter, a numbered start dot, arrows and the dotted guide", () => {
    act(() => root.render(<TraceStep {...common} step={step("L", 1)} />));
    expect(box().dataset.level).toBe("1");
    expect(el.querySelectorAll(".trace-shape.l1").length).toBe(1);
    expect(el.querySelector(".trace-start text")!.textContent).toBe("1");
    expect(el.querySelectorAll(".trace-arrow").length).toBe(2);
    expect(el.querySelector(".trace-guide")).not.toBeNull();
    expect(el.querySelector(".trace-watch")).not.toBeNull(); // the demo can be replayed
  });

  it("level 2 shows a faint outline and the start dot only; level 3 an empty box with its lines", () => {
    act(() => root.render(<TraceStep {...common} step={step("L", 2)} />));
    expect(el.querySelectorAll(".trace-shape.l2").length).toBe(1);
    expect(el.querySelector(".trace-start circle")).not.toBeNull();
    expect(el.querySelector(".trace-start text")).toBeNull();
    expect(el.querySelector(".trace-arrow")).toBeNull();
    expect(el.querySelector(".trace-guide")).toBeNull();
    act(() => root.render(<TraceStep key="3" {...common} step={step("L", 3)} />));
    expect(el.querySelector(".trace-shape")).toBeNull();
    expect(el.querySelector(".trace-start")).toBeNull();
    expect(el.querySelectorAll(".trace-line").length).toBeGreaterThan(0);
    expect(el.querySelector(".trace-watch")).toBeNull();
  });

  it("a correct trace, stroke by stroke, finishes the step as one right answer", () => {
    act(() => root.render(<TraceStep {...common} step={step("T", 2)} />));
    const [down, across] = strokesOf("T");
    draw("T", dense(down));
    expect(answers).toEqual([]);
    expect(el.querySelectorAll(".trace-done").length).toBe(1);
    draw("T", dense(across));
    expect(answers).toEqual([true]);
    expect(box().classList.contains("finished")).toBe(true);
  });

  it("a miss is never a wrong answer: the stroke is cleared and the demo plays again", () => {
    act(() => root.render(<TraceStep {...common} step={step("L", 3)} />));
    draw("L", dense([[80, 20], [20, 80]]));
    expect(answers).toEqual([]);
    expect(box().classList.contains("missed")).toBe(true);
    act(() => { vi.advanceTimersByTime(300); });
    expect(el.querySelector(".trace-finger")).not.toBeNull(); // the demo
    expect(el.querySelector(".trace-watch")).not.toBeNull(); // and it can be watched again
    draw("L", dense(strokesOf("L")[0]));
    expect(answers).toEqual([true]);
  });

  it("stops the page from scrolling while the finger is on the box", () => {
    act(() => root.render(<TraceStep {...common} step={step("L", 1)} />));
    const e = new Event("touchmove", { bubbles: true, cancelable: true });
    box().dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
  });
});
