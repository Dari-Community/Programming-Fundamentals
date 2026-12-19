// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { Barfi, Kid, Mascot, MascotReaction, outfit, accessoryById, ACCESSORIES, SLOTS, REACTION_MS, type LiveState } from ".";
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

  it("picks the character from an image path", () => {
    act(() => root.render(<><Mascot src="/img/char-gulnaz.webp" /><Mascot src="/img/barfi-think.webp" /></>));
    expect(el.querySelector(".lv-kid-gulnaz")).not.toBeNull();
    expect(el.querySelector(".lv-barfi")?.getAttribute("data-state")).toBe("think");
  });

  it("a reaction is short and settles back to idle", () => {
    const done = vi.fn();
    act(() => root.render(<MascotReaction kind="combo" onDone={done} />));
    expect(el.querySelector(".lv")?.getAttribute("data-state")).toBe("combo");
    for (const ms of Object.values(REACTION_MS)) expect(ms).toBeLessThanOrEqual(1200);
    act(() => { vi.advanceTimersByTime(REACTION_MS.combo); });
    expect(el.querySelector(".lv")?.getAttribute("data-state")).toBe("idle");
    expect(done).toHaveBeenCalledTimes(1);
  });

  it("a tap plays the tap reaction and clears it", () => {
    act(() => root.render(<Barfi />));
    const lv = el.querySelector(".lv") as HTMLElement;
    act(() => { lv.dispatchEvent(new Event("pointerdown", { bubbles: true })); });
    expect(lv.dataset.tap).toBe("a");
    act(() => { vi.advanceTimersByTime(1000); });
    expect(lv.dataset.tap).toBeUndefined();
  });
});
