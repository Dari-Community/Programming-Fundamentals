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
