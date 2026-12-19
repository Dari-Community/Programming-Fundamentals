// The weekly recap as a 1080×1920 story image. The share-cards module's 'weeklyRecap' template is used when it is
// there (it exports renderWeeklyRecap); until then this simple card is drawn here, in the same format.
import type { WeeklyRecap } from "./weeklyRecap";
import type { RecapText } from "../i18n/recap";

export const STORY_W = 1080, STORY_H = 1920;
type Renderer = (recap: WeeklyRecap, opts: { lang: string }) => Promise<HTMLCanvasElement | Blob> | HTMLCanvasElement | Blob;
type ShareFn = (blob: Blob, filename: string, text: string) => Promise<unknown>;

// Resolved at build time: an empty object when the share-cards module is not in this build.
const shareModules = import.meta.glob<Record<string, unknown>>("../share/export.ts");
async function shareModule(): Promise<Record<string, unknown> | null> {
  const load = Object.values(shareModules)[0];
  try { return load ? await load() : null; } catch { return null; }
}

export interface RecapLabels { text: RecapText; range: string; topic: string; num(v: number): string }

/** Our own simple story card (used until the share-cards template exists). */
export async function drawRecapImage(r: WeeklyRecap, l: RecapLabels, logoUrl?: string): Promise<HTMLCanvasElement> {
  const c = document.createElement("canvas");
  c.width = STORY_W; c.height = STORY_H;
  const g = c.getContext("2d")!;
  try { await document.fonts?.load?.("900 80px 'Vazirmatn Variable'"); } catch { /* system font */ }
  const font = (w: number, px: number) => `${w} ${px}px 'Vazirmatn Variable', Vazirmatn, Tahoma, sans-serif`;
  const rtl = l.text.dir === "rtl";
  g.direction = l.text.dir;
  const bg = g.createLinearGradient(0, 0, STORY_W, STORY_H);
  bg.addColorStop(0, "#1f7a3d"); bg.addColorStop(1, "#0f3d24");
  g.fillStyle = bg; g.fillRect(0, 0, STORY_W, STORY_H);
  // Heatmap squares as decoration.
  const greens = ["#c6e9c9", "#8fd49a", "#4cb466", "#2e9148", "#1a6b33"];
  for (let i = 0; i < 7; i++) for (let j = 0; j < 14; j++) {
    g.globalAlpha = 0.13; g.fillStyle = greens[(i * 3 + j * 5) % 5];
    g.beginPath(); g.roundRect(60 + j * 70, 1590 + i * 40, 56, 30, 6); g.fill();
  }
  g.globalAlpha = 1;
  if (logoUrl) {
    try {
      const img = new Image(); img.src = logoUrl; await img.decode();
      g.drawImage(img, STORY_W / 2 - 90, 150, 180, 180);
    } catch { /* no logo */ }
  }
  g.textAlign = "center"; g.fillStyle = "#fff";
  g.font = font(900, 84); g.fillText(l.text.title, STORY_W / 2, 440);
  g.font = font(700, 44); g.fillStyle = "rgba(255,255,255,.8)"; g.fillText(l.range, STORY_W / 2, 515);
  const stats: [string, string][] = [
    [l.num(r.lessons), l.text.lessons], [l.num(r.minutes), l.text.minutes],
    [r.accuracy == null ? l.text.noAccuracy : `${l.num(r.accuracy)}${rtl ? "٪" : "%"}`, l.text.accuracy], [l.num(r.activeDays), l.text.days],
  ];
  stats.forEach(([v, k], i) => {
    const col = rtl ? 1 - (i % 2) : i % 2, row = Math.floor(i / 2);
    const x = 90 + col * 470, y = 600 + row * 300;
    g.fillStyle = "rgba(255,255,255,.12)"; g.beginPath(); g.roundRect(x, y, 430, 260, 36); g.fill();
    g.fillStyle = "#fff"; g.font = font(900, 110); g.fillText(v, x + 215, y + 145);
    g.fillStyle = "rgba(255,255,255,.85)"; g.font = font(700, 40); g.fillText(k, x + 215, y + 215);
  });
  const box = (y: number, h: number, label: string, value: string) => {
    g.fillStyle = "rgba(255,255,255,.95)"; g.beginPath(); g.roundRect(90, y, 900, h, 36); g.fill();
    g.fillStyle = "#2e9148"; g.font = font(800, 36); g.fillText(label, STORY_W / 2, y + 70);
    g.fillStyle = "#153321"; g.font = font(900, 48);
    wrap(g, value, 820).slice(0, 2).forEach((line, i) => g.fillText(line, STORY_W / 2, y + 140 + i * 62));
  };
  box(1220, 200, l.text.topTopic, l.topic);
  box(1450, 230, l.text.goalTitle, l.text.goal(r.goal, l.num));
  g.fillStyle = "#fff"; g.font = font(900, 56); g.fillText(l.text.brand, STORY_W / 2, 1830);
  return c;
}

function wrap(g: CanvasRenderingContext2D, text: string, max: number): string[] {
  const words = text.split(" "), lines: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (g.measureText(next).width > max && line) { lines.push(line); line = w; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

const toBlob = (c: HTMLCanvasElement) => new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("no image"))), "image/png"));

/** The recap image: the share-cards template when present, otherwise our own card. */
export async function recapImage(r: WeeklyRecap, l: RecapLabels, lang: string, logoUrl?: string): Promise<Blob> {
  const mod = await shareModule();
  const render = mod?.renderWeeklyRecap as Renderer | undefined;
  if (typeof render === "function") {
    try { const out = await render(r, { lang }); return out instanceof Blob ? out : await toBlob(out); } catch { /* fall back */ }
  }
  return toBlob(await drawRecapImage(r, l, logoUrl));
}

/** Share the image (share sheet where the device has one, otherwise a download). */
export async function shareRecap(blob: Blob, filename: string, text: string): Promise<void> {
  const mod = await shareModule();
  const share = mod?.shareFile as ShareFn | undefined;
  if (typeof share === "function") { await share(blob, filename, text); return; }
  const file = new File([blob], filename, { type: blob.type || "image/png" });
  if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], text }); return; } catch (e) { if ((e as Error)?.name === "AbortError") return; }
  }
  const url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
