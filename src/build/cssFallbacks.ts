// Build step: older browsers and Android WebViews (before Chrome 111 / Safari 16.2) skip any declaration that uses
// color-mix(). Before each such declaration this adds a plain fallback (the colour that dominates the mix), so those
// screens keep sensible colours; newer browsers still use the mix that follows it.
import type { Plugin } from "vite";

/** Replace every color-mix(in <space>, A p%, B) with A when p ≥ 50, otherwise B (nested mixes included). */
export function flattenColorMix(value: string): string {
  let out = value;
  for (let guard = 0; guard < 20; guard++) {
    const start = out.lastIndexOf("color-mix(");
    if (start < 0) return out;
    let depth = 0, end = -1;
    for (let i = start + "color-mix".length; i < out.length; i++) {
      if (out[i] === "(") depth++;
      else if (out[i] === ")" && --depth === 0) { end = i; break; }
    }
    if (end < 0) return out;
    const args = splitTop(out.slice(start + "color-mix(".length, end));
    const pick = (s: string) => {
      const m = s.trim().match(/^(.*?)(?:\s+(\d+(?:\.\d+)?)%)?$/);
      return { color: (m?.[1] ?? s).trim(), pct: m?.[2] !== undefined ? Number(m[2]) : null };
    };
    const a = pick(args[1] ?? ""), b = pick(args[2] ?? "");
    const pa = a.pct ?? (b.pct !== null ? 100 - b.pct : 50);
    out = out.slice(0, start) + (pa >= 50 ? a.color : b.color) + out.slice(end + 1);
  }
  return out;
}

function splitTop(s: string): string[] {
  const parts: string[] = [];
  let depth = 0, cur = "";
  for (const ch of s) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) { parts.push(cur); cur = ""; } else cur += ch;
  }
  parts.push(cur);
  return parts;
}

/**
 * Add a fallback declaration in front of each declaration that uses color-mix(). Custom properties (--x) are left
 * alone: any value is valid for them, so a duplicate could not act as a fallback.
 */
export function addColorMixFallbacks(css: string): string {
  return css.replace(/(^|[{;\s])([a-z][a-z-]*)\s*:\s*([^;{}]*color-mix\([^;{}]*?)(\s*!important)?(?=\s*[;}])/g, (all, pre: string, prop: string, value: string, imp = "") => {
    const flat = flattenColorMix(value);
    if (flat === value || flat.includes("color-mix(")) return all;
    return `${pre}${prop}: ${flat}${imp}; ${prop}: ${value}${imp}`;
  });
}

export function cssFallbacks(): Plugin {
  return {
    name: "barfi-css-fallbacks",
    enforce: "pre",
    transform(code, id) {
      if (!/\.css($|\?)/.test(id) || !code.includes("color-mix(")) return null;
      return { code: addColorMixFallbacks(code), map: null };
    },
  };
}
