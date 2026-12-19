// Warms up the next lesson card while the learner reads the current one: its pictures are fetched and decoded,
// and its code and mixed-direction text are prepared, so "Continue" swaps cards without a stutter.
// Only one card ahead is kept, so a long session never piles up memory.
import { useEffect } from "react";
import type { Step } from "../exercises/common";
import { mascotImg } from "../components/ui";
import { bidiRuns, isCodeExample } from "./bidi";
import { tokenize } from "./highlight";

let held: HTMLImageElement[] = [];
/** How many pictures are held for the next card (never more than one card's worth). */
export const warmedImages = () => held.length;

/** Fetches and decodes these pictures, letting go of whatever the previous call held. */
function warmImages(urls: string[]) {
  held = urls.filter(Boolean).map((src) => {
    const img = new Image();
    img.decoding = "async";
    img.src = src;
    img.decode?.().catch(() => {});
    return img;
  });
}

const srcs = (html: string) => [...html.matchAll(/<img[^>]+src="([^"]+)"/g)].map((m) => m[1]);

/** The texts and pictures a step shows (what the browser has to lay out and decode when it appears). */
export function stepAssets(step: Step | undefined): { images: string[]; texts: string[]; code: string[] } {
  const out = { images: [] as string[], texts: [] as string[], code: [] as string[] };
  if (!step) return out;
  switch (step.kind) {
    case "intro": out.texts.push(step.lesson.title, step.lesson.lead); break;
    case "concept": step.lesson.concept.forEach((c) => out.texts.push(c.term, c.meaning)); break;
    case "section": {
      const s = step.section;
      out.texts.push(s.title, s.text, s.exampleTitle ?? "");
      if (isCodeExample(s.steps)) out.code.push(...s.steps); else out.texts.push(...(s.steps ?? []));
      break;
    }
    case "tryit": out.images.push(...srcs(step.html)); break;
    case "question": {
      const q = step.q;
      out.texts.push(q.prompt, q.intro ?? "", q.success ?? "", q.retry ?? "", ...(q.type === "mcq" ? q.options : []));
      // A correct answer shows Barfi's reaction in the feedback; exams show Barfi waving.
      out.images.push(mascotImg("wave"));
      break;
    }
    default: break;
  }
  return out;
}

/** Prepares the card after the current one (pictures decoded, text split, code highlighted). */
export function useWarmNext(next: Step | undefined, extraImages: string[] = []) {
  useEffect(() => {
    if (!next) { held = []; return; }
    const run = () => {
      const a = stepAssets(next);
      warmImages([...extraImages, ...a.images]);
      a.texts.forEach((t) => t && bidiRuns(t));
      a.code.forEach((l) => tokenize(l));
    };
    // In the browser's idle time, so the current card's own animation keeps every frame.
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    if (w.requestIdleCallback) { const id = w.requestIdleCallback(run, { timeout: 600 }); return () => w.cancelIdleCallback?.(id); }
    const id = setTimeout(run, 120);
    return () => clearTimeout(id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [next]);
}
