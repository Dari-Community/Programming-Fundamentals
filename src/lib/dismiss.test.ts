// @vitest-environment jsdom
// The path's lesson / unit-test popover closes when the page scrolls, and never draws over the top bar or bottom nav.
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { closeOnScroll, SCROLL_SLACK } from "./dismiss";

const scrollTo = (y: number) => {
  Object.defineProperty(window, "scrollY", { value: y, configurable: true });
  window.dispatchEvent(new Event("scroll"));
};

describe("popover closes on scroll", () => {
  it("closes once the page scrolls past the slack", () => {
    scrollTo(100);
    const close = vi.fn();
    const stop = closeOnScroll(close);
    scrollTo(100 + SCROLL_SLACK - 2);
    expect(close).not.toHaveBeenCalled();
    scrollTo(100 + SCROLL_SLACK + 40);
    expect(close).toHaveBeenCalled();
    stop();
  });

  it("closes when an inner scroller scrolls, or the window resizes", () => {
    const close = vi.fn();
    const stop = closeOnScroll(close);
    const box = document.createElement("div");
    document.body.appendChild(box);
    box.dispatchEvent(new Event("scroll"));
    expect(close).toHaveBeenCalledTimes(1);
    window.dispatchEvent(new Event("resize"));
    expect(close).toHaveBeenCalledTimes(2);
    stop();
  });

  it("stops watching once the popover is gone", () => {
    scrollTo(0);
    const close = vi.fn();
    closeOnScroll(close)();
    scrollTo(500);
    window.dispatchEvent(new Event("resize"));
    expect(close).not.toHaveBeenCalled();
  });

  it("sits below the sticky unit header, top bar and bottom nav", () => {
    const css = readFileSync(`${process.cwd()}/src/styles.css`, "utf8");
    const z = (sel: RegExp) => Number(css.match(sel)?.[1]);
    const popover = z(/\.popover \{[^}]*z-index: (\d+)/);
    expect(popover).toBeLessThan(z(/\.mobile-only \{[^}]*z-index: (\d+)/));
    expect(popover).toBeLessThan(z(/\.bottomnav \{[^}]*z-index: (\d+)/));
    expect(popover).toBeLessThan(z(/top: 64px; z-index: (\d+)/));
    expect(popover).toBeGreaterThan(z(/\.chapter-divider \{[^}]*z-index: (\d+)/));
  });
});
