// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { CodeStep } from "./Code";
import { buildExercise, fillExercise, outputExercise, runExercise, type CodeEx } from "../lib/codeExercises";
import { runPython } from "../lib/pyrun";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const py = (lines: string[]) => ({ lines, lang: "py" as const, output: runPython(lines.join("\n")).output });

describe("CodeStep", () => {
  let el: HTMLDivElement, root: Root, answers: boolean[];
  beforeEach(() => { vi.useFakeTimers(); answers = []; el = document.createElement("div"); document.body.append(el); root = createRoot(el); });
  afterEach(() => { act(() => root.unmount()); el.remove(); vi.useRealTimers(); });
  const show = (ex: CodeEx) => act(() => root.render(<CodeStep ex={ex}
    frame={(body: ReactNode, footer: ReactNode) => <div>{body}<footer>{footer}</footer></div>}
    guide={{ image: "x.webp" } as never} speech={false} quitting={false} broke={0} onAnswer={(ok) => answers.push(ok)} onNext={() => {}} />));
  const click = (b: Element | null | undefined) => act(() => { (b as HTMLButtonElement).click(); });
  const checkBtn = () => el.querySelector("footer button")!;

  it("keeps code left to right inside the right-to-left page", () => {
    show(outputExercise("t#o", py(["print(2 + 3)"]))!);
    expect(el.querySelector(".cx-code")?.getAttribute("dir")).toBe("ltr");
    el.querySelectorAll(".cx-choice pre").forEach((p) => expect(p.getAttribute("dir")).toBe("ltr"));
  });

  it("tap the output: grades the picked option", () => {
    const ex = outputExercise("t#o", py(["print(2 + 3)"])) as Extract<CodeEx, { type: "output" }>;
    show(ex);
    click(el.querySelectorAll(".cx-choice")[ex.answer]);
    click(checkBtn());
    expect(answers).toEqual([true]);
  });

  it("fill the blank: tapping a chip fills the blank, tapping the blank empties it", () => {
    const ex = fillExercise("f#1", py(["print(2 + 3)"]), 1) as Extract<CodeEx, { type: "fill" }>;
    show(ex);
    const answer = ex.tokens[ex.blanks[0]].text;
    const chip = [...el.querySelectorAll(".cx-bank button")].find((b) => b.textContent === answer);
    click(chip);
    expect(el.querySelector(".cx-blank")?.textContent).toBe(answer);
    click(el.querySelector(".cx-blank"));
    expect(el.querySelector(".cx-blank.empty")).toBeTruthy();
    click([...el.querySelectorAll(".cx-bank button")].find((b) => b.textContent === answer));
    click(checkBtn());
    expect(answers).toEqual([true]);
  });

  it("build the line: works with taps alone (no dragging needed)", () => {
    const ex = buildExercise("b#1", py(['name = "Zahra"', 'print("Salam " + name)'])) as Extract<CodeEx, { type: "build" }>;
    show(ex);
    const used = new Set<Element>();
    for (const t of ex.tokens) {
      const b = [...el.querySelectorAll(".cx-bank button:not(:disabled)")].find((x) => x.textContent === t && !used.has(x))!;
      used.add(b); click(b);
    }
    expect([...el.querySelectorAll(".cx-drop button")].map((b) => b.textContent)).toEqual(ex.tokens);
    click(checkBtn());
    expect(answers).toEqual([true]);
  });

  it("mini runner: changing a chip and pressing Run shows the new output, without grading", () => {
    const ex = runExercise("r#1", py(["savings = 100", "print(savings)"]), 1) as Extract<CodeEx, { type: "run" }>;
    show(ex);
    click([...el.querySelectorAll(".cx-bank button")].find((b) => b.textContent === ex.slots[0].choices[1]));
    click(el.querySelector(".cx-run"));
    expect(el.querySelector(".cx-out pre")?.textContent).toBe(ex.slots[0].choices[1]);
    expect(answers).toEqual([]);
  });

  it("mini runner: shows a friendly error", () => {
    const ex: CodeEx = { type: "run", id: "r#2", lang: "py", code: ["print(10 / 2)"], slots: [{ line: 0, start: 11, end: 12, choices: ["2", "0"] }] };
    show(ex);
    click([...el.querySelectorAll(".cx-bank button")].find((b) => b.textContent === "0"));
    click(el.querySelector(".cx-run"));
    expect(el.querySelector(".cx-err")?.textContent).toContain("ZeroDivisionError");
  });
});
