// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, useEffect, useState, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { ArrangeStep } from "./Arrange";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// The session re-renders every second (energy regeneration, the guide's animation). The word bank must keep its
// order through those re-renders, or the chips jump away from the learner's finger.
function Harness() {
  const [tick, setTick] = useState(0);
  useEffect(() => { const id = setInterval(() => setTick((n) => n + 1), 1000); return () => clearInterval(id); }, []);
  return <ArrangeStep
    frame={(body: ReactNode, footer: ReactNode) => <div data-tick={tick}>{body}{footer}</div>}
    guide={{ image: "x.webp" } as never} speech quitting={false} broke={0} onAnswer={() => {}} onNext={() => {}}
    kicker="k" hint="روی گزینه‌ها به ترتیب درست بزن." source="بسیار تشکر."
    // A new array on every render, the way the session passes it.
    tiles={["Thank", "you", "very", "much."].slice()} need={4} answer={["Thank", "you", "very", "much."]}
    isRight={() => true} ltr energy={5} outOfEnergy={() => {}} />;
}

describe("ArrangeStep", () => {
  let el: HTMLDivElement, root: Root;
  beforeEach(() => { vi.useFakeTimers(); el = document.createElement("div"); document.body.append(el); root = createRoot(el); });
  afterEach(() => { act(() => root.unmount()); el.remove(); vi.useRealTimers(); });
  const bank = () => [...el.querySelectorAll(".bank button")].map((b) => b.textContent);

  it("keeps the chip order through 5 s of re-renders", () => {
    act(() => root.render(<Harness />));
    const first = bank();
    expect([...first].sort()).toEqual(["Thank", "much.", "very", "you"].sort());
    for (let s = 1; s <= 5; s++) {
      act(() => { vi.advanceTimersByTime(1000); });
      expect(el.querySelector("[data-tick]")!.getAttribute("data-tick")).toBe(String(s)); // it really re-rendered
      expect(bank()).toEqual(first);
    }
  });

  it("shows the sentence to build above the answer line", () => {
    act(() => root.render(<Harness />));
    const src = el.querySelector("[data-testid=arrange-source]");
    expect(src?.textContent).toBe("بسیار تشکر.");
    expect(src?.nextElementSibling?.classList.contains("answer-line")).toBe(true);
  });
});
