// A one-page PDF around a JPEG, with no library: the certificate is drawn on a canvas (where the browser shapes Dari
// and Pashto with the bundled Vazirmatn font) and the page holds that picture at print resolution. Every glyph is
// therefore exactly as shaped on screen, in any PDF reader, with no font substitution.
export const A4_LANDSCAPE = { w: 841.89, h: 595.28 } as const;

const enc = new TextEncoder();

/** Build a PDF whose single page (A4 landscape by default) is filled by the JPEG. */
export function jpegToPdf(jpeg: Uint8Array, pxW: number, pxH: number, opts: { title?: string; page?: { w: number; h: number } } = {}): Uint8Array {
  const page = opts.page ?? A4_LANDSCAPE;
  const f = (n: number) => (Math.round(n * 100) / 100).toString();
  const content = `q ${f(page.w)} 0 0 ${f(page.h)} 0 0 cm /Im0 Do Q`;
  const title = (opts.title ?? "Barfi certificate").replace(/[^\x20-\x7e]/g, "").replace(/([\\()])/g, "\\$1");
  const objs: (string | Uint8Array)[][] = [
    ["<< /Type /Catalog /Pages 2 0 R >>"],
    ["<< /Type /Pages /Kids [3 0 R] /Count 1 >>"],
    [`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(page.w)} ${f(page.h)}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`],
    [`<< /Type /XObject /Subtype /Image /Width ${pxW} /Height ${pxH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`, jpeg, "\nendstream"],
    [`<< /Length ${content.length} >>\nstream\n${content}\nendstream`],
    [`<< /Title (${title}) /Producer (Barfi) /Creator (Barfi) >>`],
  ];
  const parts: Uint8Array[] = [];
  let size = 0;
  const push = (p: string | Uint8Array) => { const b = typeof p === "string" ? enc.encode(p) : p; parts.push(b); size += b.length; };
  push("%PDF-1.4\n");
  push(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
  const offsets: number[] = [];
  objs.forEach((o, i) => { offsets.push(size); push(`${i + 1} 0 obj\n`); o.forEach(push); push("\nendobj\n"); });
  const xref = size;
  push(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`);
  offsets.forEach((o) => push(`${String(o).padStart(10, "0")} 00000 n \n`));
  push(`trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
