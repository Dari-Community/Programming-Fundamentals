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

function footer(ctx: Ctx, lang: CardLang) {
  const t = cardText(lang), rtl = isRtl(lang);
  line(ctx, t.tagline, CARD_W / 2, 1728, { weight: 600, size: 36, color: "rgba(255,255,255,.88)", rtl, maxWidth: 900 });
  line(ctx, "barfiaf.vercel.app", CARD_W / 2, 1792, { weight: 800, size: 42, color: C.yellow, rtl: false });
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
  footer(ctx, d.lang);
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
  footer(ctx, lang);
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

function cornerOrnament(ctx: Ctx, x: number, y: number, s: number) {
  ctx.save();
  star8(ctx, x, y, s); ctx.fillStyle = C.gold; ctx.fill();
  star8(ctx, x, y, s * 0.62, Math.PI / 8); ctx.fillStyle = C.cream; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, s * 0.24, 0, Math.PI * 2); ctx.fillStyle = C.coral; ctx.fill();
  ctx.restore();
}

/** Draw a certificate at `scale` × the 1123×794 A4 layout (scale 3 ≈ 290 dpi). */
export function drawCertificate(ctx: Ctx, d: CertData, a: { logo?: Img | null } = {}, scale = 1) {
  const L = d.lang, rtl = isRtl(L), t = cardText(L), en = cardText("en"), bi = L !== "en";
  const W = CERT_W, H = CERT_H, cx = W / 2;
  ctx.save(); ctx.scale(scale, scale);
  ctx.fillStyle = C.cream; ctx.fillRect(0, 0, W, H);
  // faint star tiles
  ctx.save(); ctx.globalAlpha = 0.045; ctx.fillStyle = C.navy;
  for (let y = 40; y < H; y += 70) for (let x = (y / 70) % 2 ? 35 : 0; x <= W + 35; x += 70) { star8(ctx, x, y, 12); ctx.fill(); }
  ctx.restore();
  // frame: navy outer, a band of tiny alternating stars, gold inner line
  ctx.lineWidth = 6; ctx.strokeStyle = C.navy; rrect(ctx, 22, 22, W - 44, H - 44, 14); ctx.stroke();
  ctx.lineWidth = 1.5; ctx.strokeStyle = C.gold; rrect(ctx, 46, 46, W - 92, H - 92, 8); ctx.stroke();
  ctx.save(); ctx.fillStyle = C.gold; ctx.globalAlpha = 0.55;
  for (let x = 70; x <= W - 70; x += 24) { star8(ctx, x, 34, 3.5); ctx.fill(); star8(ctx, x, H - 34, 3.5); ctx.fill(); }
  for (let y = 70; y <= H - 70; y += 24) { star8(ctx, 34, y, 3.5); ctx.fill(); star8(ctx, W - 34, y, 3.5); ctx.fill(); }
  ctx.restore();
  for (const [x, y] of [[46, 46], [W - 46, 46], [46, H - 46], [W - 46, H - 46]]) cornerOrnament(ctx, x, y, 20);

  // brand
  const lx = bi ? cx : cx - 40;
  if (a.logo) { ctx.save(); ctx.beginPath(); ctx.arc(lx, 92, 26, 0, Math.PI * 2); ctx.fillStyle = "#fff"; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = C.gold; ctx.stroke(); ctx.restore(); ctx.drawImage(a.logo, lx - 21, 71, 42, 42); }
  if (bi) line(ctx, t.brand, cx - 40, 102, { weight: 800, size: 20, color: C.navy, rtl, align: "right" });
  line(ctx, "Barfi", lx + 40, 102, { weight: 800, size: 20, color: C.navy, rtl: false, align: "left" });

  // titles
  // One language has fewer lines: give them more air.
  const gap = bi ? 1 : 1.3;
  let y = bi ? 184 : 200;
  line(ctx, t.certTitle, cx, y, { weight: 900, size: 44, color: C.navy, rtl, maxWidth: 900 });
  if (bi) { y += 36; line(ctx, en.certTitle.toUpperCase(), cx, y, { weight: 700, size: 17, color: C.gold, rtl: false }); }
  y += 60 * gap;
  line(ctx, t.certGiven, cx, y, { weight: 500, size: 21, color: "#5b6478", rtl, maxWidth: 900 });
  if (bi) { y += 27; line(ctx, en.certGiven, cx, y, { weight: 400, size: 15, color: "#8a91a3", rtl: false }); }
  // name
  y += 86 * gap;
  const nameRtl = hasRtl(d.name);
  const used = line(ctx, d.name.trim() || " ", cx, y, { weight: 900, size: 58, color: C.blue, rtl: nameRtl, maxWidth: 760 });
  ctx.save(); ctx.font = font(900, used); const nw = Math.min(760, Math.max(260, ctx.measureText(d.name.trim()).width + 80)); ctx.restore();
  const lg = ctx.createLinearGradient(cx - nw / 2, 0, cx + nw / 2, 0);
  lg.addColorStop(0, "rgba(201,150,42,0)"); lg.addColorStop(0.5, C.gold); lg.addColorStop(1, "rgba(201,150,42,0)");
  ctx.fillStyle = lg; ctx.fillRect(cx - nw / 2, y + 18, nw, 2.5);
  // what they did
  y += 74 * gap;
  const did = wrap(ctx, t.certDid(d.track), 600, 23, 840, rtl);
  did.slice(0, 2).forEach((l, i) => line(ctx, l, cx, y + i * 34, { weight: 600, size: 23, color: "#3b4252", rtl, maxWidth: 880 }));
  y += (Math.min(2, did.length) - 1) * 34;
  if (bi) { y += 31; line(ctx, en.certDid(d.trackEn), cx, y, { weight: 400, size: 16, color: "#8a91a3", rtl: false, maxWidth: 880 }); }

  // bottom row: date on the reading side, id on the other, seal in the middle
  const sealY = 632, sideY = 612;
  drawSeal(ctx, cx, sealY, 82);
  const date = formatDate(d.day, L), dateEn = formatDate(d.day, "en");
  const dateX = rtl ? W - 250 : 250, idX = rtl ? 250 : W - 250;
  const label = (s: string, x: number, yy: number) => line(ctx, s, x, yy, { weight: 700, size: 15, color: C.gold, rtl });
  const rule = (x: number, yy: number) => { ctx.fillStyle = "rgba(37,51,107,.35)"; ctx.fillRect(x - 130, yy, 260, 1.2); };
  line(ctx, date.local, dateX, sideY, { weight: 800, size: 22, color: C.navy, rtl, maxWidth: 270 });
  if (bi) line(ctx, dateEn.gregorian, dateX, sideY + 26, { weight: 500, size: 15, color: "#5b6478", rtl: false });
  rule(dateX, sideY + 40);
  label(bi ? `${t.certDate} · ${en.certDate}` : en.certDate, dateX, sideY + 64);
  line(ctx, d.id, idX, sideY, { weight: 800, size: 22, color: C.navy, rtl: false });
  line(ctx, "barfiaf.vercel.app", idX, sideY + 26, { weight: 500, size: 15, color: "#5b6478", rtl: false });
  rule(idX, sideY + 40);
  label(bi ? `${t.certId} · ${en.certId}` : en.certId, idX, sideY + 64);
  ctx.restore();
}
