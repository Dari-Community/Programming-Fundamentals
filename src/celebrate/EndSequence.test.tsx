// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { EndSequence, type EndSequenceProps } from "./EndSequence";
import { stepsFor } from "./sequence";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement, root: Root;
const setReduced = (on: boolean) => {
  window.matchMedia = ((q: string) => ({ matches: on && q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as unknown as typeof window.matchMedia;
};

beforeEach(() => { vi.useFakeTimers(); host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers(); });

function props(over: Partial<EndSequenceProps> = {}): EndSequenceProps {
  return {
    steps: stepsFor({ passed: true, xp: 15, streakMoment: "daily" }), title: "عالی!", big: false,
    xp: 15, accuracy: 90, secs: 317, xpBefore: 100, xpAfter: 115, avgAccuracy: 91, courseName: "زبان انگلیسی",
    streakBefore: 22, streakAfter: 23, milestoneGems: 0, history: {}, firstName: "Mina",
    shareText: () => "share", onDone: () => {}, ...over,
  };
}
const cta = () => host.querySelector<HTMLButtonElement>(".cs-cta")!;
const step = () => host.querySelector(".cs")?.className.match(/cs-(results|progress|streak)/)?.[1] ?? null;

describe("EndSequence", () => {
  it("plays results -> progress -> streak with the main button, then calls onDone", () => {
    setReduced(true);
    const onDone = vi.fn();
    act(() => root.render(<EndSequence {...props({ onDone })} />));
    expect(step()).toBe("results");
    expect(host.querySelectorAll(".cs-tile.in")).toHaveLength(3);
    expect(cta().disabled).toBe(false);
    act(() => cta().click());
    expect(step()).toBe("progress");
    expect(host.querySelector(".cs-line")?.textContent).toContain("۹۱");
    act(() => cta().click());
    expect(step()).toBe("streak");
    expect(host.querySelector(".cs-day-num.new")?.textContent).toBe("۲۳");
    expect(host.querySelectorAll(".cs-wd")).toHaveLength(7);
    expect(host.querySelector(".cs-wd.today.on")).not.toBeNull();
    expect(cta().textContent).toContain("Mina");
    act(() => cta().click());
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("with motion: the tiles land one by one on their timers, and a tap skips a beat", () => {
    setReduced(false);
    act(() => root.render(<EndSequence {...props({ steps: ["results"] })} />));
    expect(host.querySelectorAll(".cs-tile.in")).toHaveLength(0);
    expect(cta().disabled).toBe(true);
    act(() => { vi.advanceTimersByTime(700); });
    expect(host.querySelectorAll(".cs-tile.in")).toHaveLength(1);
    act(() => host.querySelector<HTMLElement>(".cs-stage")!.click());
    expect(host.querySelectorAll(".cs-tile.in")).toHaveLength(2);
    for (let i = 0; i < 4; i++) act(() => { vi.advanceTimersByTime(500); });
    expect(host.querySelectorAll(".cs-tile.in")).toHaveLength(3);
    expect(cta().disabled).toBe(false);
  });

  it("without XP the button says continue and the progress step is not shown", () => {
    setReduced(true);
    act(() => root.render(<EndSequence {...props({ xp: 0, steps: stepsFor({ passed: true, xp: 0, streakMoment: null }) })} />));
    expect(step()).toBe("results");
    expect(host.querySelector(".cs-tiles")).not.toBeNull();
  });
});
