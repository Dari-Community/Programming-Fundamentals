// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { SvgBarfi as Barfi, SvgKid as Kid, Barfi as ArtBarfi, Kid as ArtKid, Mascot, MascotReaction, outfit, accessoryById, ACCESSORIES, SLOTS, REACTION_MS, type LiveState } from ".";
import { SHOP, accessoryOf } from "../lib/shop";
import { liveCount } from "./engine";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const STATES: LiveState[] = ["idle", "correct", "wrong", "combo", "streak", "complete", "wave", "think", "curious", "sleepy", "searching", "loading", "talk"];

describe("accessories", () => {
  it("wears the teal scarf by default, one accessory per slot, last one wins, unknown ids ignored", () => {
    expect(outfit().neck?.id).toBe("scarf-teal");
    const o = outfit(["pakol", "scarf-red", "scarf-atlas", "no-such-thing"]);
    expect(o.head?.id).toBe("pakol");
    expect(o.neck?.id).toBe("scarf-atlas");
    expect(outfit(["neck-none"]).neck?.svg).toBe("");
  });
  it("every accessory has a known slot, a unique id and names in both languages", () => {
    const ids = new Set<string>();
    for (const a of ACCESSORIES) {
      expect(SLOTS).toContain(a.slot);
      expect(ids.has(a.id)).toBe(false); ids.add(a.id);
      expect(a.name.fa && a.name.ps).toBeTruthy();
      expect(a.svg).not.toMatch(/<script|<image|on\w+=/i);
    }
  });
  it("every outfit sold in the gem shop is an accessory Barfi can wear, in the same slot", () => {
    const outfits = SHOP.filter((x) => x.kind === "outfit");
    expect(outfits.length).toBeGreaterThan(0);
    for (const item of outfits) {
      const a = accessoryById(accessoryOf(item.id));
      expect(a, item.id).toBeTruthy();
      expect(a!.slot).toBe(item.value);
      expect(a!.svg.length).toBeGreaterThan(0);
    }
  });
});

describe("live characters", () => {
  let el: HTMLDivElement, root: Root;
  beforeEach(() => { vi.useFakeTimers(); el = document.createElement("div"); document.body.append(el); root = createRoot(el); });
  afterEach(() => { act(() => root.unmount()); el.remove(); vi.useRealTimers(); });

  it("draws Barfi and every guide in every state, and unregisters them on unmount", () => {
    act(() => root.render(<>{STATES.map((s) => <Barfi key={s} state={s} accessories={["pakol", "glasses-round"]} />)}
      {(["ali", "gulnaz", "aryan", "aida"] as const).map((w) => <Kid key={w} who={w} state="talk" />)}</>));
    expect(el.querySelectorAll(".lv-barfi")).toHaveLength(STATES.length);
    expect(el.querySelectorAll(".lv-kid")).toHaveLength(4);
    expect(el.querySelectorAll(".lv-barfi .lv-lid")).toHaveLength(STATES.length * 2);
    expect(el.querySelector(".lv-barfi .lv-slot-head")).not.toBeNull();
    expect(liveCount()).toBe(STATES.length + 4);
    act(() => root.render(<></>));
    expect(liveCount()).toBe(0);
  });

  // jsdom has no WebGL, so every character here takes the no-3D path: its artwork standing still.
  const settle = async () => { for (let i = 0; i < 4; i++) await act(async () => { await Promise.resolve(); }); };
  const MOTION = ["cheer", "sad", "dance", "talking", "sleepy", "bob", "hop"];

  it("picks the character from an image path: real 3D for that character, or its picture standing still", async () => {
    act(() => root.render(<><Mascot src="/img/char-gulnaz.webp" /><Mascot src="/img/barfi-think.webp" state="think" /></>));
    await settle();
    expect(el.querySelector(".art-kid-gulnaz .live3d")?.getAttribute("data-who")).toBe("gulnaz");
    expect(el.querySelector(".art-kid-gulnaz img")?.getAttribute("src")).toMatch(/char-gulnaz\.webp$/);
    expect(el.querySelector(".art-barfi")?.getAttribute("data-state")).toBe("think");
    expect(el.querySelector(".art-barfi .live3d")?.getAttribute("data-mood")).toBe("think");
    expect(el.querySelector(".art-barfi img")?.getAttribute("src")).toMatch(/barfi-think\.webp$/);
    expect(el.querySelectorAll(".char-lid")).toHaveLength(0);
  });

  it("each state plays its 3D mood, and the still picture never carries a CSS motion class", async () => {
    act(() => root.render(<><ArtBarfi state="correct" /><ArtBarfi state="wrong" /><ArtBarfi state="complete" /><ArtBarfi /><ArtKid who="ali" state="talk" /></>));
    await settle();
    const arts = [...el.querySelectorAll<HTMLElement>(".art-barfi")];
    expect(arts.map((a) => a.querySelector("img")!.getAttribute("src")!.replace(/^.*\//, ""))).toEqual(["barfi-celebrate.webp", "barfi-think.webp", "barfi-celebrate.webp", "barfi-wave.webp"]);
    expect(arts.map((a) => a.querySelector(".live3d")!.getAttribute("data-mood"))).toEqual(["cheer", "sad", "celebrate", "idle"]);
    for (const a of el.querySelectorAll<HTMLElement>(".char-art")) for (const m of MOTION) expect(a.classList.contains(m)).toBe(false);
    expect(el.querySelector(".art-kid-ali .live3d")?.getAttribute("data-who")).toBe("ali");
    expect(el.querySelector(".lv-barfi, .lv-kid")).toBeNull();
  });

  it("a reaction calls onDone after its short beat and keeps its mood (the 3D clip settles into idle itself)", () => {
    const done = vi.fn();
    act(() => root.render(<MascotReaction kind="combo" onDone={done} />));
    expect(el.querySelector(".mascot-reaction")?.getAttribute("data-state")).toBe("combo");
    for (const ms of Object.values(REACTION_MS)) expect(ms).toBeLessThanOrEqual(1200);
    act(() => { vi.advanceTimersByTime(REACTION_MS.combo); });
    expect(el.querySelector(".mascot-reaction .live3d")?.getAttribute("data-mood")).toBe("cheer");
    expect(done).toHaveBeenCalledTimes(1);
  });

  it("a tap on Barfi plays a 3D cheer, not a CSS hop", () => {
    act(() => root.render(<ArtBarfi />));
    const a = el.querySelector(".art-barfi") as HTMLElement;
    act(() => { a.dispatchEvent(new Event("pointerdown", { bubbles: true })); });
    expect(a.querySelector(".live3d")?.getAttribute("data-mood")).toBe("cheer");
    expect(a.classList.contains("hop")).toBe(false);
  });

  it("`still` shows the picture only, with no 3D stage", () => {
    act(() => root.render(<ArtBarfi still />));
    expect(el.querySelector(".art-barfi .live3d")).toBeNull();
    expect(el.querySelector(".art-barfi img")).not.toBeNull();
  });

  it("a tap on the drawn Barfi plays the tap reaction and clears it", () => {
    act(() => root.render(<Barfi />));
    const lv = el.querySelector(".lv") as HTMLElement;
    act(() => { lv.dispatchEvent(new Event("pointerdown", { bubbles: true })); });
    expect(lv.dataset.tap).toBe("a");
    act(() => { vi.advanceTimersByTime(1000); });
    expect(lv.dataset.tap).toBeUndefined();
  });
});
