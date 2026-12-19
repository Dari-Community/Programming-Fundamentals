// Drawing for share cards (1080×1920, the Stories format) and certificates (landscape A4). Plain canvas 2D calls and
// no app imports, so the app (in the browser, offline) and scripts (Node, for sample images) draw the same pixels.
// Text is drawn with the app's bundled Vazirmatn font; the canvas shapes Dari and Pashto (joined letters, ligatures,
// right-to-left order) the same way the browser shapes the rest of the app.
import { cardText, formatDate, formatRange, isRtl, num, type CardLang } from "./text.ts";

export const CARD_W = 1080, CARD_H = 1920;
/** A4 landscape in CSS pixels (96 dpi); draw at a scale for print-quality output. */
export const CERT_W = 1123, CERT_H = 794;
export const FONT_FAMILY = '"Vazirmatn Variable", Vazirmatn, Tahoma, sans-serif';

type Ctx = CanvasRenderingContext2D;
type Img = CanvasImageSource & { width: number; height: number };
export interface CardAssets { mascot?: Img | null; logo?: Img | null; icon?: Img | null }

export type CardData =
  | { kind: "streak"; lang: CardLang; name: string; days: number; course?: string }
  | { kind: "unit"; lang: CardLang; name: string; unitTitle: string; unitNumber: number; course: string };

/**
 * A week of learning, shaped like WeeklyRecap in src/lib/weeklyRecap.ts (learning-heatmap work). Defined here so the
 * share cards compile on their own, and loose enough for both shapes: `accuracy` is a whole percent (a 0–1 fraction
 * or null is accepted), `topTopic` a title or { title, unit }, and `goal` the days the daily goal was reached
 * ({ met, of } or a number) or that module's next-week goal object, in which case `activeDays` fills the tile.
 */
export interface WeeklyRecap {
  lessons: number; minutes: number; accuracy: number | null;
  topTopic: string | { title?: string; unit?: string } | null;
  goal: number | { met: number; of: number } | { kind: string; [k: string]: unknown };
  weekStart: string; weekEnd: string;
  activeDays?: number; xp?: number;
}
export type WeeklyRecapCard = WeeklyRecap & { lang?: CardLang; name?: string };

export interface CertData {
  lang: CardLang; name: string;
  /** Track name in the app language, and in English. */
  track: string; trackEn: string;
  /** Day earned, YYYY-MM-DD. */
  day: string; id: string;
}

// Barfi's colours (see styles.css: --blue, --green-d, --gold, --orange) and the launch poster's yellow.
const C = { skyTop: "#5ea2e6", skyBottom: "#244f8f", navy: "#25336b", ink: "#2a3a63", yellow: "#ffd34d", coral: "#ef7d7f", teal: "#2f9c95", purple: "#7a4fb3", gold: "#c9962a", goldL: "#f2cf6b", cream: "#fffaf0", blue: "#2a5c99" };

/** True when the text has Arabic-script letters (Dari, Pashto), so it reads right to left. */
export const hasRtl = (s: string) => /[\u0600-\u06FF\uFB50-\uFEFF]/.test(s);

// ---- helpers -------------------------------------------------------------------------------------------------------
const font = (weight: number, size: number) => `${weight} ${Math.round(size)}px ${FONT_FAMILY}`;
function setDir(ctx: Ctx, rtl: boolean) {
  try { (ctx as Ctx & { direction: CanvasDirection }).direction = rtl ? "rtl" : "ltr"; } catch { /* old WebViews: the text's own direction still orders it */ }
}
interface TextOpts { weight?: number; size: number; color: string; rtl: boolean; align?: CanvasTextAlign; maxWidth?: number; shadow?: string }
/** Draw one line, shrinking it until it fits maxWidth. Returns the size used. */
function line(ctx: Ctx, s: string, x: number, y: number, o: TextOpts): number {
  let size = o.size;
  ctx.save();
  setDir(ctx, o.rtl);
  ctx.textAlign = o.align ?? "center";
  ctx.textBaseline = "alphabetic";
  ctx.font = font(o.weight ?? 700, size);
  if (o.maxWidth) while (size > 10 && ctx.measureText(s).width > o.maxWidth) { size *= 0.94; ctx.font = font(o.weight ?? 700, size); }
  if (o.shadow) { ctx.shadowColor = o.shadow; ctx.shadowBlur = size * 0.18; ctx.shadowOffsetY = size * 0.05; }
  ctx.fillStyle = o.color;
  ctx.fillText(s, x, y);
  ctx.restore();
  return size;
}
/** Split text into lines no wider than maxWidth (words in reading order; the canvas lays each line out). */
function wrap(ctx: Ctx, s: string, weight: number, size: number, maxWidth: number, rtl: boolean): string[] {
  ctx.save(); setDir(ctx, rtl); ctx.font = font(weight, size);
  const words = s.split(/\s+/).filter(Boolean), out: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (cur && ctx.measureText(next).width > maxWidth) { out.push(cur); cur = w; } else cur = next;
  }
  if (cur) out.push(cur);
  ctx.restore();
  return out;
}
function rrect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r); ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h); ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r); ctx.arcTo(x, y, x + r, y, r); ctx.closePath();
}
function mulberry(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** The eight-pointed star (two squares, one turned 45°) found in Afghan tile work and carpets. */
function star8(ctx: Ctx, cx: number, cy: number, r: number, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = rot + (i * Math.PI) / 8 - Math.PI / 2, rr = i % 2 === 0 ? r : r * 0.72;
    const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}
function drawImageFit(ctx: Ctx, img: Img | null | undefined, cx: number, top: number, h: number) {
  if (!img || !img.width || !img.height) return 0;
  const w = (img.width / img.height) * h;
  ctx.save(); ctx.imageSmoothingEnabled = true; try { ctx.imageSmoothingQuality = "high"; } catch { /* optional */ }
  ctx.drawImage(img, cx - w / 2, top, w, h); ctx.restore();
  return w;
}

// ---- share card ----------------------------------------------------------------------------------------------------
function cardBackground(ctx: Ctx, seed: number) {
  const g = ctx.createLinearGradient(0, 0, 0, CARD_H);
  g.addColorStop(0, C.skyTop); g.addColorStop(1, C.skyBottom);
  ctx.fillStyle = g; ctx.fillRect(0, 0, CARD_W, CARD_H);
  // Faint tile pattern of eight-pointed stars.
  ctx.save(); ctx.globalAlpha = 0.07; ctx.fillStyle = "#ffffff";
  for (let y = 60; y < CARD_H; y += 150) for (let x = (y / 150) % 2 ? 75 : 0; x <= CARD_W + 75; x += 150) { star8(ctx, x, y, 26); ctx.fill(); }
  ctx.restore();
  // A soft light behind Barfi.
  const glow = ctx.createRadialGradient(540, 1180, 40, 540, 1180, 560);
  glow.addColorStop(0, "rgba(255,255,255,0.42)"); glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow; ctx.fillRect(0, 0, CARD_W, CARD_H);
  // Confetti, kept out of the middle column where the words are.
  const rand = mulberry(seed), cols = [C.yellow, C.coral, C.teal, "#ffffff", C.purple];
  for (let i = 0; i < 70; i++) {
    const x = rand() * CARD_W, y = 240 + rand() * 1260;
    if (x > 170 && x < 910) continue;
    const s = 8 + rand() * 14;
    ctx.save(); ctx.globalAlpha = 0.85; ctx.fillStyle = cols[Math.floor(rand() * cols.length)];
    if (rand() < 0.5) { ctx.beginPath(); ctx.arc(x, y, s / 2, 0, Math.PI * 2); ctx.fill(); }
    else { ctx.translate(x, y); ctx.rotate(rand() * Math.PI); ctx.fillRect(-s / 2, -s / 5, s, s / 2.5); }
    ctx.restore();
  }
}

function brandRow(ctx: Ctx, lang: CardLang, logo: Img | null | undefined, y: number) {
  const t = cardText(lang), rtl = isRtl(lang);
  ctx.save(); ctx.font = font(800, 46); setDir(ctx, rtl);
  const tw = ctx.measureText(t.brand).width; ctx.restore();
  const logoS = 78, gap = 18, total = logoS + gap + tw, left = (CARD_W - total) / 2;
  // Logo on the reading side: right in Dari/Pashto, left in English.
  const logoX = rtl ? left + tw + gap : left, textX = rtl ? left + tw : left + logoS + gap;
  ctx.save(); ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(logoX + logoS / 2, y, logoS / 2, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  if (logo) ctx.drawImage(logo, logoX + 7, y - logoS / 2 + 7, logoS - 14, logoS - 14);
  line(ctx, t.brand, textX, y + 16, { weight: 800, size: 46, color: "#ffffff", rtl, align: rtl ? "right" : "left" });
}

function pill(ctx: Ctx, s: string, y: number, rtl: boolean) {
  ctx.save(); setDir(ctx, rtl); ctx.font = font(800, 50);
  const w = Math.min(900, ctx.measureText(s).width + 110), h = 100; ctx.restore();
  ctx.save(); ctx.shadowColor = "rgba(20,40,90,.28)"; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
  ctx.fillStyle = C.yellow; rrect(ctx, (CARD_W - w) / 2, y, w, h, h / 2); ctx.fill(); ctx.restore();
  line(ctx, s, CARD_W / 2, y + 67, { weight: 800, size: 50, color: C.ink, rtl, maxWidth: w - 70 });
}

function nameCard(ctx: Ctx, s: string, y: number, rtl: boolean) {
  const w = 900, h = 132, x = (CARD_W - w) / 2;
  ctx.save(); ctx.shadowColor = "rgba(20,40,90,.30)"; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10;
  ctx.fillStyle = "#ffffff"; rrect(ctx, x, y, w, h, 40); ctx.fill(); ctx.restore();
  // A small chunky base under the card, like the app's pressed buttons.
  ctx.save(); ctx.globalCompositeOperation = "destination-over"; ctx.fillStyle = "#c9d6ea"; rrect(ctx, x, y + 9, w, h, 40); ctx.fill(); ctx.restore();
  line(ctx, s, CARD_W / 2, y + 84, { weight: 800, size: 52, color: C.ink, rtl, maxWidth: w - 80 });
}

/** The bottom of every share card: an ad for the app. A white banner with the Barfi app icon, "Get the Barfi app", the
 * tagline, and a green free-download Android button. */
function footer(ctx: Ctx, lang: CardLang, icon?: Img | null) {
  const t = cardText(lang), rtl = isRtl(lang);
  const x = 70, y = 1636, w = CARD_W - 140, h = 236, pad = 30, is = 150;
  ctx.save();
  ctx.shadowColor = "rgba(10,25,60,.35)"; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10;
  rrect(ctx, x, y, w, h, 44); ctx.fillStyle = "#ffffff"; ctx.fill();
  ctx.restore();
  // icon on the reading side
  const ix = rtl ? x + w - pad - is : x + pad, iy = y + (h - is) / 2;
  if (icon) { ctx.save(); ctx.shadowColor = "rgba(0,0,0,.18)"; ctx.shadowBlur = 12; ctx.shadowOffsetY = 4; rrect(ctx, ix, iy, is, is, 34); ctx.clip(); ctx.drawImage(icon, ix, iy, is, is); ctx.restore(); }
  // words and button beside it
  const tx = rtl ? ix - 28 : ix + is + 28, align: CanvasTextAlign = rtl ? "right" : "left", tw = w - is - pad * 2 - 28;
  line(ctx, t.adTitle, tx, y + 72, { weight: 900, size: 46, color: C.navy, rtl, align, maxWidth: tw });
  line(ctx, t.tagline, tx, y + 118, { weight: 600, size: 27, color: "#5b6478", rtl, align, maxWidth: tw });
  ctx.save(); ctx.font = font(800, 30); const bw = Math.min(tw, ctx.measureText(t.adCta).width + 110); ctx.restore();
  const bx = rtl ? tx - bw : tx, by = y + 146, bh = 62;
  rrect(ctx, bx, by, bw, bh, 31); ctx.fillStyle = "#2fa84f"; ctx.fill();
  // a small download arrow at the start of the button
  const ax = rtl ? bx + bw - 40 : bx + 40, ay = by + bh / 2;
  ctx.save(); ctx.strokeStyle = "#fff"; ctx.lineWidth = 5; ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.beginPath(); ctx.moveTo(ax, ay - 14); ctx.lineTo(ax, ay + 8); ctx.moveTo(ax - 10, ay - 1); ctx.lineTo(ax, ay + 9); ctx.lineTo(ax + 10, ay - 1); ctx.moveTo(ax - 13, ay + 16); ctx.lineTo(ax + 13, ay + 16); ctx.stroke(); ctx.restore();
  line(ctx, t.adCta, rtl ? bx + (bw - 40) / 2 : bx + 40 + (bw - 40) / 2, by + 41, { weight: 800, size: 28, color: "#ffffff", rtl, maxWidth: bw - 70 });
}

/** Barfi's flame (the app's streak icon), drawn as vector so the card needs no extra image. */
function flame(ctx: Ctx, cx: number, top: number, h: number) {
  const s = h / 60;
  ctx.save(); ctx.translate(cx - 32 * s, top - 2 * s); ctx.scale(s, s);
  const p = new Path2D("M32 4c4 10 16 16 16 32 0 12-7 20-16 20s-16-8-16-19c0-8 4-13 8-17 0 6 2 10 5 11-1-9 1-19 3-27z");
  ctx.save(); ctx.translate(0, 2.5); ctx.fillStyle = "#c23a0e"; ctx.fill(p); ctx.restore();
  const g = ctx.createLinearGradient(0, 4, 0, 56); g.addColorStop(0, "#ffb347"); g.addColorStop(1, "#ff4e1a");
  ctx.fillStyle = g; ctx.fill(p);
  const inner = new Path2D("M32 30c3 5 8 8 8 15 0 6-4 9-8 9s-8-3-8-9c0-4 2-6 4-8 0 3 1 4 2 5 0-4 1-8 2-12z");
  const g2 = ctx.createLinearGradient(0, 30, 0, 54); g2.addColorStop(0, "#fff7a8"); g2.addColorStop(1, "#ffc21a");
  ctx.fillStyle = g2; ctx.fill(inner);
  ctx.restore();
}
/** A gold trophy for unit cards. */
function trophy(ctx: Ctx, cx: number, top: number, h: number) {
  const s = h / 60;
  ctx.save(); ctx.translate(cx - 32 * s, top - 4 * s); ctx.scale(s, s);
  ctx.lineCap = "round"; ctx.lineWidth = 4.5; ctx.strokeStyle = "#c27c0e";
  ctx.beginPath(); ctx.moveTo(18, 14); ctx.lineTo(10, 14); ctx.lineTo(10, 20); ctx.quadraticCurveTo(10, 29, 19, 29); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(46, 14); ctx.lineTo(54, 14); ctx.lineTo(54, 20); ctx.quadraticCurveTo(54, 29, 45, 29); ctx.stroke();
  const g = ctx.createLinearGradient(0, 8, 0, 60); g.addColorStop(0, "#ffe680"); g.addColorStop(1, "#f5a623");
  const cup = new Path2D("M16 8h32v14c0 10-7 17-16 17S16 32 16 22z");
  ctx.save(); ctx.translate(0, 2.5); ctx.fillStyle = "#c27c0e"; ctx.fill(cup); ctx.restore();
  ctx.fillStyle = g; ctx.fill(cup);
  ctx.fillStyle = "#c27c0e"; ctx.fillRect(28, 38, 8, 9); rrect(ctx, 20, 47, 24, 9, 3); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.globalAlpha = 0.55; ctx.fillRect(20, 11, 3, 9);
  ctx.globalAlpha = 1; star8(ctx, 32, 21, 6); ctx.fill();
  ctx.restore();
}

export function drawShareCard(ctx: Ctx, d: CardData, a: CardAssets = {}) {
  const t = cardText(d.lang), rtl = isRtl(d.lang);
  ctx.save();
  cardBackground(ctx, d.kind === "streak" ? d.days : d.unitNumber + 1000);
  brandRow(ctx, d.lang, a.logo, 150);
  if (d.kind === "streak") {
    pill(ctx, t.streakKicker, 268, rtl);
    flame(ctx, CARD_W / 2, 410, 140);
    const n = num(d.lang, d.days);
    line(ctx, n, CARD_W / 2, 830, { weight: 900, size: n.length > 2 ? 250 : 290, color: "#ffffff", rtl, shadow: "rgba(15,35,80,.35)" });
    line(ctx, t.streakLabel, CARD_W / 2, 935, { weight: 900, size: 88, color: "#ffffff", rtl, maxWidth: 900, shadow: "rgba(15,35,80,.3)" });
    drawImageFit(ctx, a.mascot, CARD_W / 2, 975, 480);
    nameCard(ctx, t.streakLine(d.name.trim()), 1482, rtl);
  } else {
    pill(ctx, t.unitKicker, 268, rtl);
    trophy(ctx, CARD_W / 2, 408, 140);
    const titleRtl = hasRtl(d.unitTitle);
    const lines = wrap(ctx, d.unitTitle, 900, 92, 900, titleRtl).slice(0, 2);
    const size = lines.length > 1 ? 84 : 96;
    lines.forEach((l, i) => line(ctx, l, CARD_W / 2, 680 + i * (size * 1.25), { weight: 900, size, color: "#ffffff", rtl: titleRtl, maxWidth: 940, shadow: "rgba(15,35,80,.3)" }));
    const subY = 680 + (lines.length - 1) * size * 1.25 + 95;
    line(ctx, t.unitSub(d.course, num(d.lang, d.unitNumber)), CARD_W / 2, subY, { weight: 700, size: 50, color: "rgba(255,255,255,.9)", rtl, maxWidth: 900 });
    drawImageFit(ctx, a.mascot, CARD_W / 2, Math.max(subY + 40, 940), Math.min(500, 1462 - Math.max(subY + 40, 940)));
    nameCard(ctx, t.unitLine(d.name.trim()), 1482, rtl);
  }
  footer(ctx, d.lang, a.icon);
  ctx.restore();
}

function statTile(ctx: Ctx, x: number, y: number, w: number, h: number, value: string, label: string, accent: string, rtl: boolean) {
  ctx.save(); ctx.shadowColor = "rgba(20,40,90,.28)"; ctx.shadowBlur = 26; ctx.shadowOffsetY = 8;
  ctx.fillStyle = "#ffffff"; rrect(ctx, x, y, w, h, 36); ctx.fill(); ctx.restore();
  ctx.save(); rrect(ctx, x, y, w, h, 36); ctx.clip(); ctx.fillStyle = accent; ctx.fillRect(x, y, w, 14); ctx.restore();
  line(ctx, value, x + w / 2, y + 148, { weight: 900, size: 104, color: C.ink, rtl, maxWidth: w - 40 });
  line(ctx, label, x + w / 2, y + 214, { weight: 700, size: 38, color: "#6b7487", rtl, maxWidth: w - 40 });
}

/** The weekly recap story: the week's dates, Barfi waving, four numbers and the most practised topic. */
export function drawWeeklyRecap(ctx: Ctx, d: WeeklyRecapCard, a: CardAssets = {}) {
  const lang = d.lang ?? "fa", t = cardText(lang), rtl = isRtl(lang), n = (v: number) => num(lang, v);
  const raw = d.accuracy ?? 0;
  const acc = Math.round(Math.max(0, Math.min(100, raw > 0 && raw <= 1 ? raw * 100 : raw)));
  const days = typeof d.goal === "number" ? { met: d.goal, of: 7, label: t.recapGoal }
    : "met" in d.goal && typeof d.goal.met === "number" ? { met: d.goal.met, of: Number(d.goal.of) || 7, label: t.recapGoal }
    : { met: d.activeDays ?? 0, of: 7, label: t.recapDays };
  const topic = typeof d.topTopic === "string" ? d.topTopic : d.topTopic?.title ?? d.topTopic?.unit ?? "";
  ctx.save();
  cardBackground(ctx, 77);
  brandRow(ctx, lang, a.logo, 150);
  pill(ctx, t.recapKicker, 268, rtl);
  line(ctx, formatRange(d.weekStart, d.weekEnd, lang), CARD_W / 2, 470, { weight: 800, size: 52, color: "#ffffff", rtl, maxWidth: 940, shadow: "rgba(15,35,80,.3)" });
  drawImageFit(ctx, a.mascot, CARD_W / 2, 505, 360);
  const w = 430, h = 250, gx = 40, x1 = CARD_W / 2 - w - gx / 2, x2 = CARD_W / 2 + gx / 2;
  // Reading order: first tile on the right in Dari/Pashto, on the left in English.
  const [first, second] = rtl ? [x2, x1] : [x1, x2];
  statTile(ctx, first, 900, w, h, n(Math.max(0, Math.round(d.lessons))), t.recapLessons, C.teal, rtl);
  statTile(ctx, second, 900, w, h, n(Math.max(0, Math.round(d.minutes))), t.recapMinutes, C.coral, rtl);
  statTile(ctx, first, 1190, w, h, d.accuracy === null ? "–" : lang === "en" ? `${acc}%` : `${n(acc)}٪`, t.recapAccuracy, C.yellow, rtl);
  statTile(ctx, second, 1190, w, h, lang === "en" ? `${days.met}/${days.of}` : `${n(days.met)}/${n(days.of)}`, days.label, C.purple, rtl);
  if (topic.trim()) nameCard(ctx, `${t.recapTop} ${topic.trim()}`, 1482, rtl);
  else nameCard(ctx, t.recapLine((d.name ?? "").trim()), 1482, rtl);
  footer(ctx, lang, a.icon);
  ctx.restore();
}

/** One entry point for every Stories template. */
export type ShareTemplate = "streak" | "unit" | "weeklyRecap";
export type TemplateData<K extends ShareTemplate> = K extends "weeklyRecap" ? WeeklyRecapCard : Extract<CardData, { kind: K }> | Omit<Extract<CardData, { kind: K }>, "kind">;
export function drawShareTemplate<K extends ShareTemplate>(ctx: Ctx, kind: K, data: TemplateData<K>, a: CardAssets = {}) {
  if (kind === "weeklyRecap") drawWeeklyRecap(ctx, data as WeeklyRecapCard, a);
  else drawShareCard(ctx, { ...(data as object), kind } as CardData, a);
}

// ---- certificate ---------------------------------------------------------------------------------------------------
/** Barfi's head as vector shapes (for the seal; no image needed). Centred on (cx, cy), about `s` wide. */
function barfiHead(ctx: Ctx, cx: number, cy: number, s: number) {
  const u = s / 2, outline = "#3b4252";
  ctx.save(); ctx.translate(cx, cy); ctx.lineJoin = "round"; ctx.lineCap = "round";
  ctx.lineWidth = u * 0.05; ctx.strokeStyle = outline;
  // ears
  for (const sx of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(sx * u * 0.62, -u * 0.55, u * 0.27, u * 0.25, sx * -0.35, 0, Math.PI * 2); ctx.fillStyle = "#d9dee8"; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(sx * u * 0.62, -u * 0.53, u * 0.14, u * 0.12, sx * -0.35, 0, Math.PI * 2); ctx.fillStyle = "#9aa3b5"; ctx.fill();
  }
  // head
  ctx.beginPath(); ctx.ellipse(0, 0, u * 0.86, u * 0.74, 0, 0, Math.PI * 2); ctx.fillStyle = "#eef1f7"; ctx.fill(); ctx.stroke();
  // muzzle
  ctx.beginPath(); ctx.ellipse(0, u * 0.32, u * 0.42, u * 0.3, 0, 0, Math.PI * 2); ctx.fillStyle = "#ffffff"; ctx.fill();
  // spots
  ctx.fillStyle = "#8a93a6";
  for (const [x, y, rx, ry, r] of [[-0.18, -0.5, 0.07, 0.045, 0.3], [0.18, -0.5, 0.07, 0.045, -0.3], [0, -0.58, 0.05, 0.04, 0], [-0.5, -0.12, 0.06, 0.04, 0.8], [0.5, -0.12, 0.06, 0.04, -0.8], [-0.62, 0.12, 0.045, 0.035, 0.4], [0.62, 0.12, 0.045, 0.035, -0.4]]) {
    ctx.beginPath(); ctx.ellipse(x * u, y * u, rx * u, ry * u, r, 0, Math.PI * 2); ctx.fill();
  }
  // eyes
  for (const sx of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(sx * u * 0.3, -u * 0.08, u * 0.15, u * 0.17, 0, 0, Math.PI * 2); ctx.fillStyle = "#2f3a52"; ctx.fill();
    ctx.beginPath(); ctx.arc(sx * u * 0.3 + u * 0.05, -u * 0.14, u * 0.055, 0, Math.PI * 2); ctx.fillStyle = "#ffffff"; ctx.fill();
  }
  // nose
  ctx.beginPath(); ctx.moveTo(-u * 0.12, u * 0.16); ctx.quadraticCurveTo(0, u * 0.1, u * 0.12, u * 0.16); ctx.quadraticCurveTo(u * 0.04, u * 0.3, 0, u * 0.3); ctx.quadraticCurveTo(-u * 0.04, u * 0.3, -u * 0.12, u * 0.16); ctx.closePath();
  ctx.fillStyle = "#f08a8a"; ctx.fill();
  // smile
  ctx.beginPath(); ctx.moveTo(0, u * 0.3); ctx.lineTo(0, u * 0.38);
  ctx.moveTo(-u * 0.2, u * 0.36); ctx.quadraticCurveTo(-u * 0.1, u * 0.48, 0, u * 0.38); ctx.quadraticCurveTo(u * 0.1, u * 0.48, u * 0.2, u * 0.36);
  ctx.lineWidth = u * 0.045; ctx.stroke();
  ctx.restore();
}

/** The round Barfi seal: a scalloped gold edge, a navy ring of eight-pointed stars and a kilim zigzag, Barfi inside. */
export function drawSeal(ctx: Ctx, cx: number, cy: number, r: number) {
  ctx.save();
  // scalloped gold edge
  ctx.beginPath();
  const bumps = 40;
  for (let i = 0; i <= bumps * 2; i++) {
    const a = (i / (bumps * 2)) * Math.PI * 2, rr = i % 2 === 0 ? r : r * 0.955;
    const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r); g.addColorStop(0, C.goldL); g.addColorStop(0.5, "#e0ad3c"); g.addColorStop(1, "#b07d18");
  ctx.fillStyle = g; ctx.fill();
  // navy ring
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.9, 0, Math.PI * 2); ctx.fillStyle = C.navy; ctx.fill();
  ctx.lineWidth = r * 0.012; ctx.strokeStyle = C.goldL;
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.875, 0, Math.PI * 2); ctx.stroke();
  // ring of stars with small dots between them
  const n = 12;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2, x = cx + Math.cos(a) * r * 0.775, y = cy + Math.sin(a) * r * 0.775;
    star8(ctx, x, y, r * 0.068, a); ctx.fillStyle = C.goldL; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, r * 0.022, 0, Math.PI * 2); ctx.fillStyle = C.navy; ctx.fill();
    const b = a + Math.PI / n, bx = cx + Math.cos(b) * r * 0.775, by = cy + Math.sin(b) * r * 0.775;
    ctx.beginPath(); ctx.arc(bx, by, r * 0.022, 0, Math.PI * 2); ctx.fillStyle = C.coral; ctx.fill();
  }
  // kilim zigzag band
  const zr0 = r * 0.6, zr1 = r * 0.67, teeth = 36;
  ctx.beginPath();
  for (let i = 0; i <= teeth * 2; i++) {
    const a = (i / (teeth * 2)) * Math.PI * 2, rr = i % 2 === 0 ? zr1 : zr0;
    const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.lineWidth = r * 0.018; ctx.strokeStyle = C.goldL; ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.685, 0, Math.PI * 2); ctx.lineWidth = r * 0.01; ctx.stroke();
  // inner disc and Barfi
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.58, 0, Math.PI * 2); ctx.fillStyle = C.cream; ctx.fill();
  ctx.lineWidth = r * 0.02; ctx.strokeStyle = C.gold; ctx.stroke();
  barfiHead(ctx, cx, cy + r * 0.04, r * 0.82);
  ctx.restore();
}


/** Draw a certificate at `scale` × the 1123×794 A4 layout (scale 3 ≈ 290 dpi). */
// The certificate: cream paper, red silk ribbons with gold edges in two corners, a gold double frame, the Laal
// Community and Barfi logos (as they are), a red and gold title, the name large in deep red, a gold rosette seal with
// red ribbons, the certificate id and the date. A faint Laal mark and Barfi's face sit in the paper as watermarks.
const R = { red: "#9b1c22", redD: "#6e0f14", redL: "#d43a3a", gold: "#c9962a", goldD: "#9c6f16", goldL: "#f3d27a", ink: "#1f1f24", grey: "#55555c", paper: "#fffaf6", paper2: "#fbece6" };

function goldGrad(ctx: Ctx, x0: number, y0: number, x1: number, y1: number) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, R.goldD); g.addColorStop(0.35, R.goldL); g.addColorStop(0.55, R.gold); g.addColorStop(0.8, R.goldL); g.addColorStop(1, R.goldD);
  return g;
}

/** A band of red silk: a ribbon along a curve whose width swells in the middle, shaded across its width (a fold
 * catching the light), with a gold edge along one side. */
function silk(ctx: Ctx, pts: [number, number][], width: number, shade: [string, string, string], edge = true) {
  const [p0, p1, p2, p3] = pts;
  const at = (t: number): [number, number] => {
    const u = 1 - t;
    return [u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]];
  };
  const N = 40, a: [number, number][] = [], b: [number, number][] = [];
  for (let k = 0; k <= N; k++) {
    const t = k / N, [x, y] = at(t), [x2, y2] = at(Math.min(1, t + 0.01)), [x1, y1] = at(Math.max(0, t - 0.01));
    let nx = -(y2 - y1), ny = x2 - x1; const len = Math.hypot(nx, ny) || 1; nx /= len; ny /= len;
    const w = width * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, t * 1.15))) / 2 * (1 + 0.18 * Math.sin(t * 9));
    a.push([x + nx * w, y + ny * w]); b.push([x - nx * w, y - ny * w]);
  }
  ctx.save();
  const mid = at(0.5), m2 = a[N / 2];
  const g = ctx.createLinearGradient(mid[0], mid[1], m2[0] + (m2[0] - mid[0]), m2[1] + (m2[1] - mid[1]));
  g.addColorStop(0, shade[0]); g.addColorStop(0.45, shade[1]); g.addColorStop(0.75, shade[2]); g.addColorStop(1, shade[0]);
  ctx.beginPath(); ctx.moveTo(...a[0]); for (const q of a) ctx.lineTo(...q); for (const q of b.slice().reverse()) ctx.lineTo(...q); ctx.closePath();
  ctx.shadowColor = "rgba(80,0,0,.25)"; ctx.shadowBlur = 10; ctx.fillStyle = g; ctx.fill(); ctx.shadowBlur = 0;
  // a soft highlight down the middle of the fold
  ctx.beginPath(); for (let k = 4; k <= N - 4; k++) { const q = at(k / N), r = a[k]; const h: [number, number] = [q[0] * 0.55 + r[0] * 0.45, q[1] * 0.55 + r[1] * 0.45]; if (k === 4) ctx.moveTo(...h); else ctx.lineTo(...h); }
  ctx.lineWidth = width * 0.12; ctx.strokeStyle = "rgba(255,170,160,.28)"; ctx.lineCap = "round"; ctx.stroke();
  if (edge) { ctx.beginPath(); ctx.moveTo(...a[0]); for (const q of a) ctx.lineTo(...q); ctx.lineWidth = 2.5; ctx.strokeStyle = goldGrad(ctx, p0[0], p0[1], p3[0], p3[1]); ctx.stroke(); }
  ctx.restore();
}

/** Silk ribbons flowing across a corner. flip: mirrored to the opposite corner (bottom right). */
function cornerSilk(ctx: Ctx, W: number, H: number, flip: boolean) {
  ctx.save();
  if (flip) { ctx.translate(W, H); ctx.scale(-1, -1); }
  silk(ctx, [[-30, 330], [10, 190], [90, 210], [140, 120]], 80, [R.redD, R.redL, R.red]);
  silk(ctx, [[60, 150], [150, 40], [220, 120], [380, -30]], 90, [R.redD, R.red, R.redL]);
  silk(ctx, [[-40, 170], [40, 60], [120, 90], [230, -30]], 70, [R.red, R.redL, R.redD]);
  ctx.beginPath(); ctx.moveTo(-10, 300); ctx.bezierCurveTo(40, 160, 160, 130, 300, -10);
  ctx.lineWidth = 3; ctx.strokeStyle = goldGrad(ctx, 0, 300, 300, -10); ctx.stroke();
  ctx.restore();
}

/** A gold rule with a small diamond at its centre (and diamonds at the ends when `ends`). */
function goldRule(ctx: Ctx, cx: number, y: number, w: number, ends = false) {
  ctx.save();
  const g = ctx.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
  g.addColorStop(0, "rgba(201,150,42,0)"); g.addColorStop(0.2, R.gold); g.addColorStop(0.8, R.gold); g.addColorStop(1, "rgba(201,150,42,0)");
  ctx.fillStyle = g; ctx.fillRect(cx - w / 2, y - 1, w, 2);
  const dia = (x: number, s: number) => { ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s, y); ctx.closePath(); ctx.fillStyle = R.gold; ctx.fill(); };
  if (ends) { dia(cx - w / 2 + 6, 5); dia(cx + w / 2 - 6, 5); } else dia(cx, 6);
  ctx.restore();
}

/** Corner flourish for the gold frame: two curls. */
function goldCurl(ctx: Ctx, x: number, y: number, sx: number, sy: number) {
  ctx.save(); ctx.translate(x, y); ctx.scale(sx, sy);
  ctx.strokeStyle = R.gold; ctx.lineWidth = 2.2; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(0, 46); ctx.bezierCurveTo(0, 14, 14, 0, 46, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(10, 40); ctx.bezierCurveTo(10, 22, 22, 10, 40, 10); ctx.stroke();
  ctx.beginPath(); ctx.arc(22, 22, 7, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 60); ctx.bezierCurveTo(-6, 70, 6, 78, 10, 70); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(60, 0); ctx.bezierCurveTo(70, -6, 78, 6, 70, 10); ctx.stroke();
  ctx.restore();
}

/** "Laal | لعل", Latin on the left, always in that order. */
function laalWord(ctx: Ctx, x: number, y: number, size: number, color: string) {
  line(ctx, "|", x, y, { weight: 500, size, color, rtl: false });
  line(ctx, "Laal", x - size * 0.35, y, { weight: 800, size, color, rtl: false, align: "right" });
  line(ctx, "لعل", x + size * 0.35, y, { weight: 800, size, color, rtl: false, align: "left" });
}

/** An image inside a rounded square (the Barfi app icon). */
function roundedImage(ctx: Ctx, img: Img, x: number, y: number, s: number, r: number) {
  ctx.save(); rrect(ctx, x, y, s, s, r); ctx.clip(); ctx.drawImage(img, x, y, s, s); ctx.restore();
}

/** An image scaled to height h, centred on cx (keeps its own proportions). */
function imageH(ctx: Ctx, img: Img, cx: number, top: number, h: number) {
  const iw = (img as { width: number }).width, ih = (img as { height: number }).height;
  const w = (iw / ih) * h;
  ctx.drawImage(img, cx - w / 2, top, w, h);
  return w;
}

/** The gold rosette with a red centre holding both logos, and two red ribbon tails. */
function rosette(ctx: Ctx, cx: number, cy: number, r: number, a: { laal?: Img | null; icon?: Img | null }) {
  ctx.save();
  // ribbon tails
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + s * r * 0.25, cy + r * 0.55); ctx.lineTo(cx + s * r * 0.95, cy + r * 1.75); ctx.lineTo(cx + s * r * 0.62, cy + r * 1.58);
    ctx.lineTo(cx + s * r * 0.45, cy + r * 1.9); ctx.lineTo(cx - s * r * 0.15, cy + r * 0.7); ctx.closePath();
    const g = ctx.createLinearGradient(cx, cy, cx + s * r, cy + r * 1.9); g.addColorStop(0, R.redD); g.addColorStop(0.6, R.red); g.addColorStop(1, R.redD);
    ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = R.gold; ctx.stroke();
  }
  // scalloped gold edge
  const n = 36;
  ctx.beginPath();
  for (let i = 0; i <= n * 2; i++) { const ang = (i / (n * 2)) * Math.PI * 2, rr = i % 2 ? r * 0.93 : r; ctx.lineTo(cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr); }
  ctx.closePath(); ctx.fillStyle = goldGrad(ctx, cx - r, cy - r, cx + r, cy + r); ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.84, 0, Math.PI * 2); ctx.fillStyle = goldGrad(ctx, cx + r, cy - r, cx - r, cy + r); ctx.fill();
  // red centre
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
  const rg = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.25, r * 0.1, cx, cy, r * 0.72); rg.addColorStop(0, R.redL); rg.addColorStop(1, R.redD);
  ctx.fillStyle = rg; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = R.goldL; ctx.stroke();
  // laurel dots
  ctx.fillStyle = R.goldL;
  for (const s of [-1, 1]) for (let k = 0; k < 7; k++) { const ang = Math.PI / 2 + s * (0.5 + k * 0.17); ctx.beginPath(); ctx.ellipse(cx + Math.cos(ang) * r * 0.64, cy + Math.sin(ang) * r * 0.64, 2.6, 5, ang, 0, Math.PI * 2); ctx.fill(); }
  // logos
  if (a.laal) { const h = r * 0.62; imageH(ctx, a.laal, cx - r * 0.3, cy - h * 0.62, h); }
  ctx.fillStyle = R.goldL; ctx.fillRect(cx - 1, cy - r * 0.38, 2, r * 0.62);
  if (a.icon) roundedImage(ctx, a.icon, cx + r * 0.1, cy - r * 0.34, r * 0.42, r * 0.09);
  laalWord(ctx, cx - r * 0.3, cy + r * 0.38, r * 0.12, "#fff");
  line(ctx, "Barfi", cx + r * 0.31, cy + r * 0.38, { weight: 800, size: r * 0.14, color: "#fff", rtl: false });
  ctx.restore();
}

export function drawCertificate(ctx: Ctx, d: CertData, a: { logo?: Img | null; laal?: Img | null; icon?: Img | null } = {}, scale = 1) {
  const L = d.lang, rtl = isRtl(L), t = cardText(L), en = cardText("en"), bi = L !== "en";
  const W = CERT_W, H = CERT_H, cx = W / 2;
  ctx.save(); ctx.scale(scale, scale);
  // paper
  const pg = ctx.createRadialGradient(cx, H * 0.45, 80, cx, H * 0.5, W * 0.7); pg.addColorStop(0, R.paper); pg.addColorStop(1, R.paper2);
  ctx.fillStyle = pg; ctx.fillRect(0, 0, W, H);
  // watermarks: the Laal mark on the left, Barfi's face on the right
  if (a.laal) { ctx.save(); ctx.globalAlpha = 0.06; imageH(ctx, a.laal, 120, 200, 180); imageH(ctx, a.laal, 210, 420, 110); imageH(ctx, a.laal, 1000, 60, 120); ctx.restore(); }
  if (a.logo) { ctx.save(); ctx.globalAlpha = 0.09; ctx.drawImage(a.logo, W - 270, 280, 230, 230); ctx.restore(); }
  // silk corners
  cornerSilk(ctx, W, H, false); cornerSilk(ctx, W, H, true);
  // gold double frame with curls
  ctx.lineWidth = 2.5; ctx.strokeStyle = goldGrad(ctx, 0, 0, W, H); ctx.strokeRect(26, 26, W - 52, H - 52);
  ctx.lineWidth = 1.2; ctx.strokeRect(36, 36, W - 72, H - 72);
  goldCurl(ctx, 40, 40, 1, 1); goldCurl(ctx, W - 40, 40, -1, 1); goldCurl(ctx, 40, H - 40, 1, -1); goldCurl(ctx, W - 40, H - 40, -1, -1);

  // logos: Laal Community | Barfi
  const top = 50;
  if (a.laal) imageH(ctx, a.laal, cx - 225, top + 2, 92);
  laalWord(ctx, cx - 115, top + 50, 30, R.redD);
  ctx.fillStyle = "#8a8a90"; ctx.fillRect(cx - 196, top + 70, 22, 1.3); ctx.fillRect(cx - 56, top + 70, 22, 1.3);
  line(ctx, "Community", cx - 115, top + 76, { weight: 600, size: 15, color: "#7a7a80", rtl: false });
  ctx.fillStyle = goldGrad(ctx, 0, top, 0, top + 90); ctx.fillRect(cx - 18, top + 4, 2, 86);
  if (a.icon) { ctx.save(); ctx.shadowColor = "rgba(0,0,0,.18)"; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3; roundedImage(ctx, a.icon, cx + 14, top + 6, 80, 18); ctx.restore(); }
  else if (a.logo) ctx.drawImage(a.logo, cx + 14, top + 6, 80, 80);
  line(ctx, "Barfi", cx + 162, top + 58, { weight: 800, size: 38, color: "#1f3d73", rtl: false });

  // title
  let y = 205;
  line(ctx, t.certTitle, cx, y, { weight: 900, size: 50, color: R.redD, rtl, maxWidth: 820 });
  y += 44;
  if (bi) {
    goldRule(ctx, cx - 300, y - 6, 210, true); goldRule(ctx, cx + 300, y - 6, 210, true);
    line(ctx, en.certTitle.toUpperCase(), cx, y, { weight: 800, size: 22, color: R.gold, rtl: false });
  } else goldRule(ctx, cx, y - 6, 520);
  // presented to
  y += 50;
  line(ctx, t.certGiven, cx, y, { weight: 700, size: 22, color: R.ink, rtl, maxWidth: 820 });
  if (bi) { y += 27; line(ctx, en.certGiven, cx, y, { weight: 400, size: 16, color: R.grey, rtl: false }); }
  // the name
  y += bi ? 80 : 90;
  const nameRtl = hasRtl(d.name);
  line(ctx, d.name.trim() || " ", cx, y, { weight: 900, size: 66, color: R.red, rtl: nameRtl, maxWidth: 720 });
  goldRule(ctx, cx, y + 26, 460);
  // what they finished
  y += 74;
  const did = wrap(ctx, t.certDid(d.track), 700, 22, 820, rtl);
  did.slice(0, 2).forEach((l, i) => line(ctx, l, cx, y + i * 32, { weight: 700, size: 22, color: R.ink, rtl, maxWidth: 840 }));
  y += (Math.min(2, did.length) - 1) * 32;
  if (bi) { y += 30; line(ctx, en.certDid(d.trackEn), cx, y, { weight: 400, size: 16, color: "#3d3d44", rtl: false, maxWidth: 840 }); }

  // bottom: the seal in the middle, the date on the reading side, the id on the other
  rosette(ctx, cx, 640, 78, a);
  const date = formatDate(d.day, L), dateEn = formatDate(d.day, "en");
  const dateX = rtl ? W - 290 : 290, idX = rtl ? 290 : W - 290, sideY = 628;
  const label = (s: string, x: number, yy: number) => line(ctx, s, x, yy, { weight: 700, size: 15, color: R.goldD, rtl: false });
  const rule = (x: number, yy: number) => { const g = ctx.createLinearGradient(x - 125, 0, x + 125, 0); g.addColorStop(0, "rgba(201,150,42,.2)"); g.addColorStop(0.5, R.gold); g.addColorStop(1, "rgba(201,150,42,.2)"); ctx.fillStyle = g; ctx.fillRect(x - 125, yy, 250, 1.5); };
  line(ctx, date.local, dateX, sideY, { weight: 800, size: 22, color: R.redD, rtl, maxWidth: 260 });
  if (bi) line(ctx, dateEn.gregorian, dateX, sideY + 26, { weight: 500, size: 15, color: R.grey, rtl: false });
  rule(dateX, sideY + 42);
  label(bi ? `${en.certDate} · ${t.certDate}` : en.certDate, dateX, sideY + 66);
  line(ctx, d.id, idX, sideY, { weight: 800, size: 22, color: R.redD, rtl: false });
  line(ctx, t.certApp, idX, sideY + 26, { weight: 600, size: 15, color: R.grey, rtl });
  rule(idX, sideY + 42);
  label(bi ? `${en.certId} · ${t.certId}` : en.certId, idX, sideY + 66);
  ctx.restore();
}
