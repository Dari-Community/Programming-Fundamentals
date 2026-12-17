// @vitest-environment jsdom
// Listening exercises have no separate speaker button: the whole prompt card plays the sound when tapped,
// or with Enter / Space when it has focus. Autoplay at the start stays as it was.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";

const said: string[] = [];
vi.mock("../lib/speech", async (orig) => ({ ...(await orig<typeof import("../lib/speech")>()), say: (text: string) => { said.push(text); } }));

import { ListenStep } from "./Listen";
import { QuestionStep } from "./Question";
import { SpeakStep } from "./Speak";
import { FlashStep } from "./Flash";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const common = {
  frame: (body: ReactNode, footer: ReactNode) => <div>{body}{footer}</div>,
  guide: { image: "x.webp" } as never, speech: true, quitting: false, broke: 0, onAnswer: () => {}, onNext: () => {},
} as unknown as import("./common").StepProps;
const phrase = { text: "Where is the bus station?", meaning: "ایستگاه بس کجاست؟" };

describe("tap the card to listen", () => {
  let el: HTMLDivElement, root: Root;
  beforeEach(() => { vi.useFakeTimers(); said.length = 0; el = document.createElement("div"); document.body.append(el); root = createRoot(el); });
  afterEach(() => { act(() => root.unmount()); el.remove(); vi.useRealTimers(); });
  const card = () => el.querySelector<HTMLElement>("[data-say]")!;
  const key = (k: string) => act(() => { card().dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true })); });

  it("listening: no speaker button; autoplay once, then a tap anywhere on the card or Enter / Space replays", () => {
    act(() => root.render(<ListenStep {...common} phrase={phrase} />));
    expect(el.querySelector(".say:not(.slow)")).toBeNull();
    act(() => { vi.advanceTimersByTime(400); });
    expect(said).toEqual([phrase.text]); // autoplay, as before
    const c = card();
    expect(c.getAttribute("role")).toBe("button");
    expect(c.tabIndex).toBe(0);
    expect(c.getAttribute("aria-label")).toMatch(/برای شنیدن بزن/);
    expect(c.getAttribute("aria-label")).toMatch(/Tap to listen/);
    act(() => { (c.querySelector("strong") ?? c).dispatchEvent(new MouseEvent("click", { bubbles: true })); });
    key("Enter");
    key(" ");
    key("a");
    expect(said).toEqual([phrase.text, phrase.text, phrase.text, phrase.text]);
  });

  it("a question with sound plays from its card", () => {
    const step = { kind: "question", q: { type: "mcq", prompt: "?", speak: "apple", options: ["سیب", "نان"], answer: 0 } } as const;
    act(() => root.render(<QuestionStep {...common} step={step as never} />));
    expect(el.querySelector(".say")).toBeNull();
    act(() => { vi.advanceTimersByTime(300); });
    act(() => { card().click(); });
    expect(said).toEqual(["apple", "apple"]);
  });

  it("speaking: the sentence card plays the model sentence", () => {
    act(() => root.render(<SpeakStep {...common} phrase={phrase} />));
    expect(el.querySelector(".say")).toBeNull();
    act(() => { card().click(); });
    expect(said).toEqual([phrase.text]);
  });

  it("flashcards: tapping an English card flips it and plays the word", () => {
    act(() => root.render(<FlashStep {...common} id="f1" front="apple" back="🍎 سیب" english onRate={() => {}} index={1} total={3} />));
    expect(el.querySelector(".say")).toBeNull();
    act(() => { card().click(); });
    expect(said).toEqual(["apple"]);
  });

  it("a card without sound is not a button", () => {
    const step = { kind: "question", q: { type: "mcq", prompt: "?", options: ["a", "b"], answer: 0 } } as const;
    act(() => root.render(<QuestionStep {...common} step={step as never} />));
    expect(el.querySelector("[data-say]")).toBeNull();
    expect(el.querySelector(".bubble")!.getAttribute("role")).toBeNull();
  });
});
