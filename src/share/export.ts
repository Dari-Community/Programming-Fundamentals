// Turning a card or certificate into a file and handing it to the phone: the Android share sheet (Capacitor Share with
// the file), the browser's share sheet with files (Web Share API level 2), or a plain download. Works offline: the
// font and pictures are part of the app.
import { drawShareTemplate, drawCertificate, CARD_W, CARD_H, CERT_W, CERT_H, FONT_FAMILY, type CardData, type CertData, type ShareTemplate, type TemplateData, type WeeklyRecap } from "./render";
import type { CardLang } from "./text";
import { jpegToPdf } from "./pdf";
import { img } from "../content";
import { isNative } from "../lib/platform";

const images = new Map<string, Promise<HTMLImageElement | null>>();
function loadImg(file: string): Promise<HTMLImageElement | null> {
  if (!images.has(file)) images.set(file, new Promise((resolve) => {
    const el = new Image();
    el.decoding = "async";
    el.onload = () => resolve(el);
    el.onerror = () => resolve(null);
    el.src = img(file);
  }));
  return images.get(file)!;
}

/** Wait (briefly) for the bundled Vazirmatn weights the drawings use, so the canvas never falls back to another font. */
async function fontsReady() {
  const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
  if (!fonts?.load) return;
  const sample = "برفی پښتو Barfi 123 ۱۲۳";
  const loads = [400, 500, 600, 700, 800, 900].map((w) => fonts.load(`${w} 40px ${FONT_FAMILY}`, sample).catch(() => []));
  await Promise.race([Promise.all(loads), new Promise((r) => setTimeout(r, 2500))]);
}

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  c.setAttribute("dir", "rtl");
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("canvas unavailable");
  return { c, ctx };
}

/**
 * Draw a Stories template (1080×1920) on a new canvas: renderShareCard("streak", { lang, name, days }),
 * renderShareCard("unit", {…}), renderShareCard("weeklyRecap", { lessons, minutes, accuracy, topTopic, goal, weekStart, weekEnd }).
 */
export async function renderShareCard<K extends ShareTemplate>(kind: K, data: TemplateData<K>): Promise<HTMLCanvasElement> {
  await fontsReady();
  // A static pose: celebrating for milestones, waving for the weekly recap.
  const [mascot, logo, icon] = await Promise.all([loadImg(kind === "weeklyRecap" ? "barfi-wave.webp" : "barfi-celebrate.webp"), loadImg("barfi-logo.webp"), loadImg("barfi-icon.png")]);
  const { c, ctx } = canvas(CARD_W, CARD_H);
  drawShareTemplate(ctx, kind, data, { mascot, logo, icon });
  return c;
}
/** The weekly recap story (the learning-heatmap work looks this up by name). */
export const renderWeeklyRecap = (recap: WeeklyRecap, opts: { lang?: string; name?: string } = {}) =>
  renderShareCard("weeklyRecap", { ...recap, lang: (["fa", "ps", "en"].includes(opts.lang ?? "") ? opts.lang : "fa") as CardLang, name: opts.name });
export const renderCard = (d: CardData) => renderShareCard(d.kind, d as TemplateData<typeof d.kind>);

/** Scale 3 ≈ 290 dpi on A4: sharp in print, about 3369×2382 pixels. */
export async function renderCertificate(d: CertData, scale = 3): Promise<HTMLCanvasElement> {
  await fontsReady();
  const [logo, laal, icon] = await Promise.all([loadImg("barfi-logo.webp"), loadImg("laal-logo.webp"), loadImg("barfi-icon.png")]);
  const { c, ctx } = canvas(Math.round(CERT_W * scale), Math.round(CERT_H * scale));
  drawCertificate(ctx, d, { logo, laal, icon }, scale);
  return c;
}

export const toBlob = (c: HTMLCanvasElement, type = "image/png", q?: number) =>
  new Promise<Blob>((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), type, q));

export async function certificatePdf(c: HTMLCanvasElement, id: string): Promise<Blob> {
  const jpeg = new Uint8Array(await (await toBlob(c, "image/jpeg", 0.92)).arrayBuffer());
  return new Blob([jpegToPdf(jpeg, c.width, c.height, { title: `Barfi certificate ${id}` }) as BlobPart], { type: "application/pdf" });
}

async function base64(b: Blob): Promise<string> {
  const buf = new Uint8Array(await b.arrayBuffer());
  let s = "";
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(s);
}
const cancelled = (e: unknown) => /cancel|abort/i.test(String((e as Error)?.message ?? e)) || (e as Error)?.name === "AbortError";

export type ShareOutcome = "shared" | "cancelled" | "downloaded" | "saved" | "failed";

/** Share the file with the phone's share sheet; where there is none, download it instead. */
export async function shareFile(blob: Blob, filename: string, text: string): Promise<ShareOutcome> {
  if (isNative()) {
    try {
      const [{ Filesystem, Directory }, { Share }] = await Promise.all([import("@capacitor/filesystem"), import("@capacitor/share")]);
      const { uri } = await Filesystem.writeFile({ path: `share/${filename}`, data: await base64(blob), directory: Directory.Cache, recursive: true });
      await Share.share({ files: [uri], text, dialogTitle: "Barfi" });
      return "shared";
    } catch (e) { return cancelled(e) ? "cancelled" : "failed"; }
  }
  try {
    const file = new File([blob], filename, { type: blob.type });
    const nav = navigator as Navigator & { canShare?(d: ShareData): boolean };
    if (typeof nav.share === "function" && nav.canShare?.({ files: [file] })) {
      await nav.share({ files: [file], text });
      return "shared";
    }
  } catch (e) { if (cancelled(e)) return "cancelled"; }
  return download(blob, filename);
}

/** Keep a copy: Documents/Barfi on Android, a download in the browser. */
export async function saveFile(blob: Blob, filename: string): Promise<ShareOutcome> {
  if (isNative()) {
    try {
      const { Filesystem, Directory } = await import("@capacitor/filesystem");
      await Filesystem.writeFile({ path: `Barfi/${filename}`, data: await base64(blob), directory: Directory.Documents, recursive: true });
      return "saved";
    } catch {
      // No storage access on this phone: the share sheet still offers "Save to device" / Files.
      return shareFile(blob, filename, "");
    }
  }
  return download(blob, filename);
}

function download(blob: Blob, filename: string): ShareOutcome {
  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename; a.rel = "noopener";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
    return "downloaded";
  } catch { return "failed"; }
}
