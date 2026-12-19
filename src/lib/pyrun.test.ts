import { describe, expect, it } from "vitest";
import { runPython } from "./pyrun";
import { CODE_SNIPPETS } from "../content/codeSnippets";

const out = (code: string) => { const r = runPython(code); if (!r.ok) throw new Error(`${r.error?.kind}: ${r.error?.message}`); return r.output; };
const err = (code: string) => runPython(code).error?.kind;

describe("pyrun: the beginner Python runner", () => {
  it("prints numbers, text and several values", () => {
    expect(out('print("Salam!")\nprint(2 + 3)')).toBe("Salam!\n5");
    expect(out('print("a", 1, True, None)')).toBe("a 1 True None");
    expect(out("print()")).toBe("");
  });
  it("follows Python number rules", () => {
    expect(out("print(7 / 2)")).toBe("3.5");
    expect(out("print(6 / 2)")).toBe("3.0");
    expect(out("print((10 + 20) / 2)")).toBe("15.0");
    expect(out("print(7 // 2, -7 // 2, 7 % 3, -7 % 3)")).toBe("3 -4 1 2");
    expect(out("print(2 ** 10, 2 ** -1)")).toBe("1024 0.5");
    expect(out("print(0.1 + 0.2)")).toBe("0.30000000000000004");
    expect(out("print(-3 + +2, 2 * 3 + 1, 2 * (3 + 1))")).toBe("-1 7 8");
  });
  it("handles strings, f-strings and conversions", () => {
    expect(out('first = "Hello "\nname = "Belawrin"\nprint(first + name)')).toBe("Hello Belawrin");
    expect(out('name = "Aziz"\nage = 20\nprint(f"{name} will be {age + 1} next year")')).toBe("Aziz will be 21 next year");
    expect(out('print(f"{{x}} {1 + 1}")')).toBe("{x} 2");
    expect(out('print(int("5") + 1, str(5) + "1", float("2.5"), len("Kabul"))')).toBe("6 51 2.5 5");
    expect(out('print("ab" * 3, "Hi".upper(), " x ".strip())')).toBe("ababab HI x");
    expect(out("print('it\\'s')")).toBe("it's");
  });
  it("runs variables, conditions, loops and functions", () => {
    expect(out("score = 0\nscore = score + 10\nscore += 5\nprint(score)")).toBe("15");
    expect(out('score = 75\nif score >= 90:\n    print("A")\nelif score >= 70:\n    print("B")\nelse:\n    print("C")')).toBe("B");
    expect(out("for i in range(5):\n    print(i)")).toBe("0\n1\n2\n3\n4");
    expect(out("n = 1\nwhile n <= 3:\n    print(n)\n    n += 1")).toBe("1\n2\n3");
    expect(out("for i in range(10):\n    if i == 2:\n        break\n    print(i)")).toBe("0\n1");
    expect(out("def area(w, h):\n    return w * h\nprint(area(3, 4))")).toBe("12");
    expect(out("def f(n):\n    if n <= 1:\n        return 1\n    return n * f(n - 1)\nprint(f(5))")).toBe("120");
    expect(out("if 5 > 3: print('yes')")).toBe("yes");
  });
  it("handles lists", () => {
    expect(out('fruits = ["apple", "grape"]\nfruits.append("pomegranate")\nprint(len(fruits), fruits[0], fruits[-1])')).toBe("3 apple pomegranate");
    expect(out('print([1, "a", True])')).toBe("[1, 'a', True]");
    expect(out("print(sum([1, 2, 3]), max(4, 9, 2), min([5, 3]), 8 in [3, 8])")).toBe("6 9 3 True");
    expect(out("a = [1, 2]\na[0] = 5\nprint(a)")).toBe("[5, 2]");
  });
  it("reports Python errors with their names and lines", () => {
    expect(err('print("5" + 1)')).toBe("TypeError");
    expect(runPython('print("5" + 1)').error?.message).toBe('can only concatenate str (not "int") to str');
    expect(err("print(x)")).toBe("NameError");
    expect(err("print(1 / 0)")).toBe("ZeroDivisionError");
    expect(err('print("Salam"')).toBe("SyntaxError");
    expect(err("print([1][3])")).toBe("IndexError");
    expect(err('int("abc")')).toBe("ValueError");
    expect(err("if True:\nprint(1)")).toBe("IndentationError");
    expect(runPython("a = 1\nprint(b)").error?.line).toBe(2);
    expect(runPython('print("ok")\nprint(x)').output).toBe("ok");
  });
  it("never evaluates JavaScript or reaches outside the sandbox", () => {
    for (const code of ['import os', 'input("Name?")', "__import__('os')", "print(constructor)", 'print(globalThis)', "x = (1).constructor"]) {
      const r = runPython(code);
      expect(r.ok).toBe(false);
    }
    expect(err("print(alert)")).toBe("NameError");
    expect(err("eval('1')")).toBe("NameError");
  });
  it("stops runaway programs with limits instead of hanging", () => {
    expect(err("while True:\n    pass")).toBe("Limit");
    expect(err("for i in range(100000):\n    print(i)")).toBe("Limit");
    expect(err('s = "x"\nwhile True:\n    s = s + s')).toBe("Limit");
    expect(err("def f(n):\n    return f(n)\nf(1)")).toBe("RecursionError");
    expect(err("print(10 ** 100)")).toBe("Limit");
  });
  it("runs every curated lesson snippet with output", () => {
    for (const [lesson, list] of Object.entries(CODE_SNIPPETS)) for (const lines of list) {
      const r = runPython(lines.join("\n"));
      expect(r.ok, `${lesson}: ${lines.join(" / ")} → ${r.error?.message}`).toBe(true);
      expect(r.output.length, lesson).toBeGreaterThan(0);
    }
  });
});
