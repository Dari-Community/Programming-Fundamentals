// Closing small popups (the path's lesson / unit-test popover) when the page moves under them.

/** How far the page may move (in px) before an open popup closes; small jumps (a focused button scrolled into view) do not count. */
export const SCROLL_SLACK = 8;

/**
 * Calls `close` once the page scrolls more than SCROLL_SLACK px from where it was when the popup opened, when any
 * other scroller scrolls, or when the window is resized or rotated. Returns a function that stops watching.
 */
export function closeOnScroll(close: () => void, win: Window = window): () => void {
  const startY = win.scrollY, startX = win.scrollX;
  const onScroll = (e: Event) => {
    const t = e.target;
    // The page itself scrolls on the document (or window); anything else is an inner scroller.
    const isPage = (t as Node | null)?.nodeType !== 1 || t === win.document.documentElement || t === win.document.body;
    if (!isPage || Math.abs(win.scrollY - startY) > SCROLL_SLACK || Math.abs(win.scrollX - startX) > SCROLL_SLACK) close();
  };
  const onResize = () => close();
  win.addEventListener("scroll", onScroll, { capture: true, passive: true });
  win.addEventListener("resize", onResize);
  return () => {
    win.removeEventListener("scroll", onScroll, { capture: true });
    win.removeEventListener("resize", onResize);
  };
}
