import { describe, expect, it } from "vitest";
import { bidiRuns, isCodeExample, isCodeLine } from "./bidi";
import { tokenize } from "./highlight";

const ltr = (s: string) => bidiRuns(s).filter((r) => r.ltr).map((r) => r.text);

describe("bidiRuns", () => {
  it("isolates code inside a Dari question, leaving the question mark outside", () => {
    expect(ltr("خروجی print(2 + 3) چیست؟")).toEqual(["print(2 + 3)"]);
    expect(bidiRuns("خروجی print(2 + 3) چیست؟").map((r) => r.text).join("")).toBe("خروجی print(2 + 3) چیست؟");
  });
  it("keeps the English question mark inside and the Persian quotes outside", () => {
    expect(ltr("«How are you?» یعنی چه؟")).toEqual(["How are you?"]);
  });
  it("leaves sentence punctuation and spaces to the RTL text", () => {
    expect(ltr("در Python. بعد")).toEqual(["Python"]);
    expect(ltr("scores[0] برابر 90 است")).toEqual(["scores[0]"]);
  });
  it("does not take the closing bracket of the RTL sentence", () => {
    expect(ltr("تورفتگی (فاصلهٔ اول خط print)")).toEqual(["print"]);
  });
  it("treats text without RTL letters as one LTR run", () => {
    expect(bidiRuns("2 + 3")).toEqual([{ text: "2 + 3", ltr: true }]);
    expect(bidiRuns("چطور هستی؟")).toEqual([{ text: "چطور هستی؟", ltr: false }]);
  });
});

describe("code examples", () => {
  it("knows code lines, also with Dari comments and strings", () => {
    expect(isCodeLine('print("Salam!")')).toBe(true);
    expect(isCodeLine("# این خط هم یادداشت است")).toBe(true);
    expect(isCodeLine('name = input("نامت چیست؟")')).toBe(true);
    expect(isCodeLine("scores[0] برابر 90 است")).toBe(false);
    expect(isCodeExample(["# my first program", 'print("Salam!")', "print(2 + 3)"])).toBe(true);
    expect(isCodeExample(["محتوا", "padding"])).toBe(false);
  });
  it("tokenizes comments, strings and function names", () => {
    expect(tokenize('print("hi") # note')).toEqual([
      { kind: "fn", text: "print" }, { kind: "plain", text: "(" }, { kind: "string", text: '"hi"' },
      { kind: "plain", text: ") " }, { kind: "comment", text: "# note" },
    ]);
    expect(tokenize("x = 'a#b'").map((t) => t.kind)).toEqual(["plain", "string"]);
  });
});
