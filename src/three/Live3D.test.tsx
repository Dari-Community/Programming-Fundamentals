// @vitest-environment jsdom
// Where 3D can't run, a moment shows its picture standing still (never moved with CSS) or nothing.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

const h = vi.hoisted(() => ({ ready: false, states: [] as string[], fail: "" }));
vi.mock("./CharacterStage", () => ({
  characterState: () => Promise.resolve(h.states.length ? h.states.shift() : h.ready ? "3d" : "still"),
  CharacterStage: ({ mood, onFail }: { mood: string; onFail?: (w: string) => void }) => {
    if (h.fail) { const w = h.fail; h.fail = ""; queueMicrotask(() => onFail?.(w)); }
    return <span className="char-stage" data-testid="stage" data-mood={mood} />;
  },
}));
import { Live3D, StillArt } from "./Live3D";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root, el: HTMLDivElement;
beforeEach(() => { el = document.createElement("div"); document.body.appendChild(el); root = createRoot(el); });
afterEach(() => { act(() => root.unmount()); el.remove(); h.ready = false; h.states = []; h.fail = ""; vi.useRealTimers(); });

describe("Live3D", () => {
  it("draws the 3D stage with the moment's mood when 3D can run", async () => {
    h.ready = true;
    await act(async () => { root.render(<Live3D who="barfi" moment="lessonComplete" still={<StillArt src="/img/barfi-celebrate.webp" />} />); });
    expect(el.querySelector("[data-testid=stage]")?.getAttribute("data-mood")).toBe("celebrate");
    expect(el.querySelector("img")).toBeNull();
  });
  it("shows the still picture, with no motion classes, when 3D can't run", async () => {
    await act(async () => { root.render(<Live3D who="ali" moment="hint" still={<StillArt src="/img/char-saad.webp" />} />); });
    const img = el.querySelector("img")!;
    expect(img.className.trim()).toBe("char-still");
    expect(el.querySelector(".char-art, .char-body, .char-lid")).toBeNull();
  });
  it("shows nothing for a wrong answer without 3D", async () => {
    await act(async () => { root.render(<Live3D who="barfi" moment="wrong" />); });
    expect(el.querySelector("img, .char-stage")).toBeNull();
  });
  it("a failed download waits (no picture) and draws 3D once a retry works", async () => {
    vi.useFakeTimers();
    h.states = ["retry", "3d"];
    await act(async () => { root.render(<Live3D who="aryan" moment="hint" still={<StillArt src="/img/char-zaid.webp" />} />); });
    expect(el.querySelector("img")).toBeNull();
    expect(el.querySelector(".char-stage.is-wait")).not.toBeNull();
    await act(async () => { await vi.advanceTimersByTimeAsync(1100); });
    expect(el.querySelector("[data-testid=stage]")).not.toBeNull();
    expect(el.querySelector("img")).toBeNull();
  });
  it("a busy moment or a lost context tries again instead of showing the picture", async () => {
    vi.useFakeTimers();
    h.ready = true; h.fail = "lost";
    await act(async () => { root.render(<Live3D who="ali" moment="hint" still={<StillArt src="/img/char-saad.webp" />} />); });
    await act(async () => { await Promise.resolve(); });
    expect(el.querySelector("img")).toBeNull();
    await act(async () => { await vi.advanceTimersByTimeAsync(1100); });
    expect(el.querySelector("[data-testid=stage]")).not.toBeNull();
    expect(el.querySelector("img")).toBeNull();
  });
  it("no WebGL on the stage shows the still picture", async () => {
    h.ready = true; h.fail = "webgl";
    await act(async () => { root.render(<Live3D who="ali" moment="hint" still={<StillArt src="/img/char-saad.webp" />} />); });
    await act(async () => { await Promise.resolve(); });
    expect(el.querySelector("img.char-still")).not.toBeNull();
  });
});
