// @vitest-environment jsdom
// The combo drop shows Barfi only as the real 3D model; without it there is no Barfi at all (no flat artwork).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

const h = vi.hoisted(() => ({ ready: false, quiet: false }));
vi.mock("../three/CharacterStage", () => ({
  characterReady: () => Promise.resolve(h.ready),
  CharacterStage: ({ className = "" }: { className?: string }) => <span className={`char-stage ${className}`} data-testid="stage" />,
}));
vi.mock("../lib/fx", () => ({ burst: () => {}, reducedMotion: () => h.quiet }));

import { ComboBlast } from "./Combo";
import { useStore } from "../store";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root, el: HTMLDivElement;
beforeEach(() => {
  (window as unknown as { requestIdleCallback(cb: () => void): number }).requestIdleCallback = (cb: () => void) => { cb(); return 1; };
  el = document.createElement("div"); document.body.appendChild(el); root = createRoot(el);
  useStore.setState({ language: "fa" });
});
afterEach(() => { act(() => root.unmount()); el.remove(); h.ready = false; h.quiet = false; });

async function comboAt(count: number) {
  await act(async () => { root.render(<ComboBlast blast={null} />); });
  await act(async () => { await Promise.resolve(); });
  await act(async () => { root.render(<ComboBlast blast={{ key: 1, count, energy: true, bonus: 3 }} />); });
}

describe("combo drop", () => {
  it("no 3D model: no Barfi drop at all, the count, word, bonus and energy still show", async () => {
    h.ready = false;
    await comboAt(5);
    expect(el.querySelector(".combo-drop")).not.toBeNull();
    expect(el.querySelector(".combo-drop.no-barfi")).not.toBeNull();
    expect(el.querySelector(".char-stage")).toBeNull();
    expect(el.querySelector(".cd-moves")).toBeNull();
    expect(el.querySelector(".combo-drop img, .combo-drop .char-art")).toBeNull();
    expect(el.querySelector(".cd-num")?.textContent).toContain("x");
    expect(el.querySelector(".cd-word")?.textContent).toBeTruthy();
    expect(el.querySelector(".cd-bonus")).not.toBeNull();
    expect(el.querySelector(".cd-energy")).not.toBeNull();
    expect(el.querySelector("[role=status]")?.textContent).toBeTruthy();
  });

  it("3D model present: the Barfi drop renders the 3D stage", async () => {
    h.ready = true;
    await comboAt(10);
    expect(el.querySelector(".combo-drop.has-barfi")).not.toBeNull();
    expect(el.querySelector(".cd-moves .char-stage.cd-barfi")).not.toBeNull();
    expect(el.querySelector(".cd-badge")).not.toBeNull();
  });

  it("reduced motion: no Barfi drop even with the model", async () => {
    h.ready = true; h.quiet = true;
    await comboAt(5);
    expect(el.querySelector(".combo-drop.calm.no-barfi")).not.toBeNull();
    expect(el.querySelector(".char-stage")).toBeNull();
  });
});
