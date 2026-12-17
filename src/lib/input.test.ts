import { describe, expect, it } from "vitest";
import { digitOf, optionForKey, isTyping } from "./keys";
import { classifySwipe, fromEdge } from "./swipe";

describe("answer keys", () => {
  it("reads Latin, Persian and Arabic-Indic digits", () => {
    expect(digitOf("3")).toBe(3);
    expect(digitOf("۳")).toBe(3);
    expect(digitOf("٣")).toBe(3);
    expect(digitOf("a")).toBeNull();
    expect(digitOf("Enter")).toBeNull();
  });
  it("maps 1–9 onto the options that exist", () => {
    expect(optionForKey("1", 3)).toBe(0);
    expect(optionForKey("۲", 3)).toBe(1);
    expect(optionForKey("٣", 3)).toBe(2);
    expect(optionForKey("4", 3)).toBeNull();
    expect(optionForKey("0", 3)).toBeNull();
    expect(optionForKey("9", 12)).toBe(8);
  });
  it("knows when the learner is typing", () => {
    expect(isTyping({ tagName: "INPUT", type: "text" } as unknown as EventTarget)).toBe(true);
    expect(isTyping({ tagName: "TEXTAREA" } as unknown as EventTarget)).toBe(true);
    expect(isTyping({ tagName: "INPUT", type: "checkbox" } as unknown as EventTarget)).toBe(false);
    expect(isTyping({ tagName: "BUTTON" } as unknown as EventTarget)).toBe(false);
    expect(isTyping(null)).toBe(false);
  });
});

describe("flashcard swipes", () => {
  it("in right-to-left pages, left means knew it and right means again", () => {
    expect(classifySwipe(-120, 10, "rtl")).toBe("knew");
    expect(classifySwipe(120, 10, "rtl")).toBe("again");
  });
  it("mirrors in left-to-right pages", () => {
    expect(classifySwipe(120, 10, "ltr")).toBe("knew");
    expect(classifySwipe(-120, 10, "ltr")).toBe("again");
  });
  it("ignores short and mostly vertical moves", () => {
    expect(classifySwipe(30, 0, "rtl")).toBeNull();
    expect(classifySwipe(90, 80, "rtl")).toBeNull();
  });
  it("leaves the screen edges to the system back gesture", () => {
    expect(fromEdge(10, 400)).toBe(true);
    expect(fromEdge(390, 400)).toBe(true);
    expect(fromEdge(200, 400)).toBe(false);
  });
});
