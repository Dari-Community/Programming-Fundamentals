// Small text helpers shared across screens.
export const fd = (v: string | number) => String(v).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);

// Normalise an answer so Persian/Arabic digits, Arabic yeh/kaf, harakat, ZWNJ and extra spaces don't matter.
export const norm = (v: unknown) => String(v ?? "").trim().toLocaleLowerCase()
  .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
  .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
  .replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[\u064B-\u0652]/g, "")
  .replace(/[\u200c\s]+/g, " ");

export function shuffle<T>(a: readonly T[]): T[] {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}
export const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
export const today = () => new Date().toLocaleDateString("en-CA");
export const daysBetween = (a: string, b: string) => Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86400000);
/** A YYYY-MM-DD date `n` days after `day` (local calendar, no time-zone drift). */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const x = new Date(y, m - 1, d + n);
  return x.toLocaleDateString("en-CA");
}
/** The Monday that starts the week of `day` (YYYY-MM-DD, local). */
export function weekStart(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  const wd = new Date(y, m - 1, d).getDay(); // 0 = Sunday
  return addDays(day, -((wd + 6) % 7));
}
/** A small, stable hash of a string (for picking quests by date without randomness). */
export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export function weave(src: string, key: string): string {
  const raw = atob(src), k = new TextEncoder().encode(key), out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i) ^ k[i % k.length];
  return new TextDecoder().decode(out);
}
