import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { CourseMeta, Lesson } from "../content/schema";
import {
  buildExercise, codeExercises, codeStage, fillExercise, gradeBuild, gradeFill, joinTokens, lessonSnippets, outputExercise,
  replaceTokens, runExercise, runSlots, tokenize, type CodeEx, type Snippet,
} from "./codeExercises";
import { runPython } from "./pyrun";

const root = new URL("../../content/courses/code/", import.meta.url);
const course = JSON.parse(readFileSync(new URL("course.json", root), "utf8")) as CourseMeta;
const lesson = (id: string, lang = "fa") => JSON.parse(readFileSync(new URL(`lessons/${id}/${lang}.json`, root), "utf8")) as Lesson;
const stageOf = (unitId: string) => {
  const s = course.sections!.findIndex((x) => x.units.includes(unitId));
  return codeStage(course.sections![s].units.indexOf(unitId), s);
};
const all = course.units.flatMap((u) => u.lessons.map((id) => ({ id, unit: u.id, stage: stageOf(u.id) })));
const py = (lines: string[]): Snippet => ({ lines, lang: "py", output: runPython(lines.join("\n")).output });

describe("code tokens", () => {
  it("splits code into tappable pieces with positions", () => {
    expect(tokenize('print("Salam!")').map((t) => t.text)).toEqual(["print", "(", '"Salam!"', ")"]);
    expect(tokenize("if score >= 50:").map((t) => t.kind)).toEqual(["name", "name", "op", "num", "punct"]);
    expect(tokenize("<h1>Barfi</h1>").map((t) => t.text)).toEqual(["<h1>", "Barfi", "</h1>"]);
    expect(tokenize("x = 1  # one").pop()?.kind).toBe("comment");
    const toks = tokenize("print(2 + 3)");
    expect(replaceTokens("print(2 + 3)", toks, new Map([[3, "-"]]))).toBe("print(2 - 3)");
  });
  it("joins tokens back with natural spacing", () => {
    expect(joinTokens(["print", "(", "2", "+", "3", ")"])).toBe("print(2 + 3)");
    expect(joinTokens(["colors", "[", "0", "]"])).toBe("colors[0]");
    expect(joinTokens(["tasks", ".", "append", "(", '"run"', ")"])).toBe('tasks.append("run")');
  });
});

describe("tap the output", () => {
  it("offers the real output and believable wrong ones", () => {
    const ex = outputExercise("t#o", py(["print(2 + 3)"])) as Extract<CodeEx, { type: "output" }>;
    expect(ex.options[ex.answer]).toBe("5");
    expect(ex.options).toContain("2 + 3");
    expect(new Set(ex.options).size).toBe(ex.options.length);
    const s = outputExercise("t#s", py(['print("Salam!")'])) as Extract<CodeEx, { type: "output" }>;
    expect(s.options[s.answer]).toBe("Salam!");
    expect(s.options).toContain('"Salam!"');
  });
  it("is stable for the same lesson", () => {
    expect(outputExercise("a#o", py(["print(7 / 2)"]))).toEqual(outputExercise("a#o", py(["print(7 / 2)"])));
  });
});

describe("fill the missing token", () => {
  const ex = fillExercise("f#1", py(["print(2 + 3)"]), 1) as Extract<CodeEx, { type: "fill" }>;
  it("blanks one gentle token early and puts the answer in the bank", () => {
    expect(ex.blanks).toHaveLength(1);
    const answer = ex.tokens[ex.blanks[0]].text;
    expect(["print", "2", "+", "3"]).toContain(answer);
    expect(ex.bank).toContain(answer);
    expect(ex.bank.length).toBeGreaterThanOrEqual(2);
    expect(gradeFill(ex, [answer])).toBe(true);
  });
  it("marks a wrong piece wrong", () => {
    const answer = ex.tokens[ex.blanks[0]].text;
    const wrong = ex.bank.find((b) => b !== answer && runPython(replaceTokens(ex.code[0], ex.tokens, new Map([[ex.blanks[0], b]]))).output !== "5")!;
    expect(gradeFill(ex, [wrong])).toBe(false);
    expect(gradeFill(ex, [])).toBe(false);
  });
  it("accepts another piece that prints the same", () => {
    const e = fillExercise("f#2", py(["a = 2", "print(a * 2)"]), 1) as Extract<CodeEx, { type: "fill" }>;
    const swapped = { ...e, line: 1, tokens: tokenize("print(a * 2)"), blanks: [3] }; // "*" → "+" also prints 4
    expect(gradeFill(swapped, ["+"])).toBe(true);
    expect(gradeFill(swapped, ["-"])).toBe(false);
  });
  it("blanks two tokens in later units", () => {
    const two = fillExercise("f#3", py(["price = 100", "discount = 20", "print(price - discount)"]), 2) as Extract<CodeEx, { type: "fill" }>;
    expect(two.blanks).toHaveLength(2);
    expect(gradeFill(two, two.blanks.map((b) => two.tokens[b].text))).toBe(true);
  });
  it("works for code without a runner (HTML)", () => {
    const html = fillExercise("h#1", { lines: ["<h1>Barfi</h1>"], lang: "html" }, 2) as Extract<CodeEx, { type: "fill" }>;
    expect(html).toBeTruthy();
    expect(gradeFill(html, html.blanks.map((b) => html.tokens[b].text))).toBe(true);
  });
});

describe("build the line", () => {
  const ex = buildExercise("b#1", py(['name = "Zahra"', 'print("Salam " + name)'])) as Extract<CodeEx, { type: "build" }>;
  it("asks for the tokens of one line plus a distractor or two", () => {
    expect(ex.tokens.length).toBeGreaterThanOrEqual(3);
    expect(ex.extra.length).toBeGreaterThanOrEqual(1);
    expect(ex.extra.every((x) => !ex.tokens.includes(x))).toBe(true);
  });
  it("grades the order", () => {
    expect(gradeBuild(ex, ex.tokens)).toBe(true);
    expect(gradeBuild(ex, [...ex.tokens].reverse())).toBe(false);
    expect(gradeBuild(ex, ex.tokens.slice(1))).toBe(false);
    expect(gradeBuild(ex, [])).toBe(false);
  });
});

describe("mini runner", () => {
  it("swaps chip values into the code and runs it", () => {
    const ex = runExercise("r#1", py(["savings = 100", "print(savings)"]), 1) as Extract<CodeEx, { type: "run" }>;
    expect(ex.slots).toHaveLength(1);
    expect(ex.slots[0].choices[0]).toBe("100");
    const code = runSlots(ex, [ex.slots[0].choices[1]]);
    expect(runPython(code.join("\n")).output).toBe(ex.slots[0].choices[1]);
  });
});

describe("every coding lesson", () => {
  it("starts gently: the first units only ask for the output and one-token fills", () => {
    expect(stageOf("chapter-01")).toBe(1);
    expect(stageOf("chapter-02")).toBe(1);
    expect(stageOf("py-01")).toBe(1);
    expect(stageOf("py-02")).toBe(2);
    expect(stageOf("py-03")).toBe(3);
    for (const l of all.filter((x) => x.stage === 1)) for (const e of codeExercises(l.id, lesson(l.id), 1)) {
      expect(e.type).not.toBe("build");
      if (e.type === "fill") expect(e.blanks).toHaveLength(1);
    }
  });
  it("gets interactive code exercises in every Python lesson", () => {
    for (const l of all.filter((x) => x.unit.startsWith("py-"))) {
      const types = codeExercises(l.id, lesson(l.id), l.stage).map((e) => e.type);
      expect(types, l.id).toContain("output");
      expect(types, l.id).toContain("run");
    }
  });
  it("builds only solvable exercises, in both app languages", () => {
    let count = 0;
    for (const lang of ["fa", "ps"]) for (const l of all) {
      const list = codeExercises(l.id, lesson(l.id, lang), l.stage);
      expect(list.filter((e) => e.type !== "run").length, l.id).toBeLessThanOrEqual(3);
      for (const e of list) {
        count++;
        if (e.type === "output") { expect(e.options[e.answer]).toBe(runPython(e.code.join("\n")).output); expect(e.options.length).toBeGreaterThanOrEqual(2); }
        if (e.type === "fill") { expect(gradeFill(e, e.blanks.map((b) => e.tokens[b].text)), l.id).toBe(true); e.blanks.forEach((b) => expect(e.bank).toContain(e.tokens[b].text)); }
        if (e.type === "build") expect(gradeBuild(e, e.tokens), l.id).toBe(true);
        if (e.type === "run") expect(runPython(runSlots(e, e.slots.map((s) => s.choices[0])).join("\n")).ok, l.id).toBe(true);
        if (!/^[\x20-\x7E\n]*$/.test(e.code.join("\n"))) throw new Error(`non-code text in ${l.id}`);
      }
    }
    expect(count).toBeGreaterThan(100);
  }, 60_000);
  it("reads REPL-style examples (expr  # value) as programs", () => {
    const s = lessonSnippets("py-collections", lesson("py-collections"));
    expect(s.some((x) => x.output === "3" && x.lines.at(-1) === "print(len(fruits))")).toBe(true);
  });
});
