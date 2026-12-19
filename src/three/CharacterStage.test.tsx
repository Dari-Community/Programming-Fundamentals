// @vitest-environment jsdom
// A character stage never draws flat 2D art: without WebGL or a model it stays empty and says it cannot draw.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

const h = vi.hoisted(() => ({ webgl: false, glb: null as ArrayBuffer | null, netFail: 0 }));
vi.mock("./support", () => ({
  hasWebGL: () => h.webgl,
  isLowEnd: () => false,
  isIOS: () => false,
  loadGlb: () => (h.netFail-- > 0 ? Promise.reject(new Error("Load failed")) : Promise.resolve(h.glb)),
  watchVisible: () => () => {},
}));
const parse = vi.fn(() => Promise.resolve({}));
vi.mock("./characterScene", () => ({ parseCharacter: parse, createCharacter: vi.fn() }));

import { CharacterStage, characterReady, characterState, resetCharacterReady } from "./CharacterStage";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root, el: HTMLDivElement;
beforeEach(() => { el = document.createElement("div"); document.body.appendChild(el); root = createRoot(el); resetCharacterReady(); parse.mockClear(); });
afterEach(() => { act(() => root.unmount()); el.remove(); h.webgl = false; h.glb = null; h.netFail = 0; });

const GLB = new Uint8Array([0x67, 0x6c, 0x54, 0x46, 2, 0, 0, 0, 12, 0, 0, 0]).buffer;

describe("CharacterStage", () => {
  it("without WebGL draws nothing (no 2D character) and reports it cannot draw", async () => {
    const onFail = vi.fn();
    await act(async () => { root.render(<CharacterStage who="barfi" mood="cheer" onFail={onFail} />); });
    expect(el.querySelector(".char-stage")).not.toBeNull();
    expect(el.querySelector(".char-stage")!.children.length).toBe(0);
    expect(el.querySelector("img, svg, .char-art")).toBeNull();
    expect(onFail).toHaveBeenCalledWith("webgl");
  });

  it("with WebGL but no model draws nothing and reports it cannot draw", async () => {
    h.webgl = true;
    const onFail = vi.fn();
    await act(async () => { root.render(<CharacterStage who="barfi" mood="dance" onFail={onFail} />); });
    await act(async () => { await Promise.resolve(); });
    expect(el.querySelector("img, svg, .char-art")).toBeNull();
    expect(onFail).toHaveBeenCalledWith("missing");
  });
});

describe("characterReady", () => {
  it("is false without WebGL", async () => {
    h.glb = GLB;
    expect(await characterReady("barfi")).toBe(false);
  });
  it("is false without a model", async () => {
    h.webgl = true;
    expect(await characterReady("barfi")).toBe(false);
  });
  it("is true when WebGL works and the model loads", async () => {
    h.webgl = true; h.glb = GLB;
    expect(await characterReady("barfi")).toBe(true);
    expect(parse).toHaveBeenCalledOnce();
  });
  it("is false when the model fails to parse", async () => {
    h.webgl = true; h.glb = GLB;
    parse.mockImplementationOnce(() => Promise.reject(new Error("bad")));
    expect(await characterReady("barfi")).toBe(false);
  });
  it("a failed download is not remembered: the next ask downloads again and draws 3D", async () => {
    h.webgl = true; h.glb = GLB; h.netFail = 1;
    expect(await characterState("ali")).toBe("retry");
    expect(await characterState("ali")).toBe("3d");
    expect(await characterState("ali")).toBe("3d");
  });
  it("a failed parse is tried again on the next ask", async () => {
    h.webgl = true; h.glb = GLB;
    parse.mockImplementationOnce(() => Promise.reject(new Error("decode")));
    expect(await characterState("aryan")).toBe("retry");
    expect(await characterState("aryan")).toBe("3d");
  });
  it("no model or no WebGL is final", async () => {
    expect(await characterState("gulnaz")).toBe("still");
    h.webgl = true; resetCharacterReady();
    expect(await characterState("gulnaz")).toBe("still");
  });
});
