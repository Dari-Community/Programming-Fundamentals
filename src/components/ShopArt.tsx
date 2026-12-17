// Small hand-drawn pictures for the shop's Afghan items (outfits, avatar frames and badges), plus the frame and badge
// drawn around the learner's avatar. Plain SVG, no images, so they cost nothing to download and work offline.
import { useId, type ReactNode } from "react";

const O = "#4a5068";
const s = { stroke: O, strokeWidth: 2.4, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };

/** The thumbnail for an outfit, frame or badge (64×64). */
export function ShopThumb({ id, size = 40 }: { id: string; size?: number }) {
  const art = THUMBS[id];
  if (!art) return null;
  return <svg className="shop-thumb" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">{art}</svg>;
}

const scarf = (c: string, d: string, extra: ReactNode = null) => (
  <g><path d="M12 22 C24 32 40 32 52 22 L54 32 C40 44 24 44 10 32 Z" fill={c} {...s} /><path d="M38 34 L34 56 C38 58 43 58 46 55 L48 34 Z" fill={c} {...s} />
    <ellipse cx="44" cy="34" rx="6" ry="5" fill={d} {...s} />{extra}</g>
);

const THUMBS: Record<string, ReactNode> = {
  "outfit-scarf-red": scarf("#d0464f", "#a8343d"),
  "outfit-scarf-atlas": scarf("#d6407e", "#a92f62", <path d="M18 30 l4 -5 l4 5 M30 34 l4 -5 l4 5" fill="none" stroke="#f2c230" strokeWidth="2.6" strokeLinecap="round" />),
  "outfit-glasses-round": <g fill="rgba(160,200,255,.35)" {...s}><circle cx="20" cy="32" r="11" /><circle cx="44" cy="32" r="11" /><path d="M31 31 Q32 28 33 31 M9 30 L4 27 M55 30 L60 27" fill="none" /></g>,
  "outfit-pakol": <g><path d="M12 34 C10 18 22 12 32 12 C42 12 54 18 52 34 C42 31 22 31 12 34 Z" fill="#b89a74" {...s} /><path d="M8 36 C8 26 56 26 56 36 C56 44 8 44 8 36 Z" fill="#cdb28c" {...s} /><path d="M16 35 C26 32 38 32 48 35" fill="none" stroke="#a3845f" strokeWidth="2.4" /></g>,
  "outfit-karakul": <g><path d="M12 40 L14 20 C22 14 42 14 50 20 L52 40 Z" fill="#3d3a40" {...s} /><path d="M16 24 q4 -3 8 0 q4 -3 8 0 q4 -3 8 0 q4 -3 8 0 M16 32 q4 -3 8 0 q4 -3 8 0 q4 -3 8 0 q4 -3 8 0" fill="none" stroke="#6c6670" strokeWidth="2.2" strokeLinecap="round" /><path d="M10 40 H54 V46 H10 Z" fill="#2c2a2f" {...s} /></g>,
  "outfit-waistcoat": <g><path d="M10 12 C6 28 8 44 12 56 L30 56 L30 16 C24 14 16 13 10 12 Z" fill="#a8323a" {...s} /><path d="M54 12 C58 28 56 44 52 56 L34 56 L34 16 C40 14 48 13 54 12 Z" fill="#a8323a" {...s} /><path d="M28 20 L27 52 M36 20 L37 52" stroke="#e0a526" strokeWidth="2.6" /><path d="M16 30 l3 -3 l3 3 l-3 3 Z M42 30 l3 -3 l3 3 l-3 3 Z" fill="#e0a526" /></g>,
  "outfit-chapan": <g><path d="M8 58 L14 14 C22 10 42 10 50 14 L56 58 Z" fill="#3c7d4f" {...s} /><path d="M18 14 L16 58 M26 12 L25 58 M38 12 L39 58 M46 14 L48 58" stroke="#e0a526" strokeWidth="2.4" /><path d="M30 12 L32 40 L34 12" fill="#8c2f3b" {...s} /></g>,
  "outfit-kite": <g><path d="M32 6 L54 28 L32 50 L10 28 Z" fill="#e0a526" {...s} /><path d="M32 6 L32 50 M10 28 L54 28" stroke={O} strokeWidth="2" /><path d="M32 6 L54 28 L32 28 Z" fill="#d0464f" /><path d="M10 28 L32 50 L32 28 Z" fill="#3b78c2" /><path d="M32 50 C28 54 36 56 30 60" fill="none" {...s} /></g>,
  "frame-kabul": <g><circle cx="32" cy="32" r="26" fill="#dbe8f7" {...s} />{skyline(32, 32, 26, 0.5)}</g>,
  "frame-rug": <g><circle cx="32" cy="32" r="26" fill="none" stroke="#8c2f3b" strokeWidth="9" /><circle cx="32" cy="32" r="26" fill="none" stroke="#e0a526" strokeWidth="2" strokeDasharray="4 5" /><circle cx="32" cy="32" r="21" fill="#f6efe2" {...s} /><path d="M32 22 l10 10 l-10 10 l-10 -10 Z" fill="#1f4e8c" {...s} /></g>,
  "badge-buzkashi": badgeArt("buzkashi", 32, 32, 26),
  "badge-tulip": badgeArt("tulip", 32, 32, 26),
  "badge-lapis": badgeArt("lapis", 32, 32, 26),
};

/** Kabul's skyline (hills and flat-roofed houses) along the bottom of a circle of radius r at (cx, cy). */
function skyline(cx: number, cy: number, r: number, k = 1) {
  const y = cy + r * 0.25;
  return (
    <g>
      <path d={`M${cx - r} ${y} Q${cx - r * 0.5} ${y - r * 0.7} ${cx - r * 0.1} ${y - r * 0.15} Q${cx + r * 0.35} ${y - r * 0.85} ${cx + r} ${y} L${cx + r} ${cy + r} L${cx - r} ${cy + r} Z`} fill="#7a9a6a" stroke={O} strokeWidth={2.4 * k + 0.6} />
      {[-0.7, -0.45, -0.2, 0.05, 0.3, 0.55].map((x, i) => (
        <rect key={i} x={cx + x * r} y={y - r * (0.12 + (i % 3) * 0.05)} width={r * 0.2} height={r * 0.9} fill={["#e6c79a", "#d9a87a", "#f0dcc0"][i % 3]} stroke={O} strokeWidth={1.6 * k + 0.4} />
      ))}
    </g>
  );
}

function badgeArt(kind: string, cx: number, cy: number, r: number): ReactNode {
  const bg = kind === "lapis" ? "#1f4e8c" : kind === "tulip" ? "#fbe3e4" : "#f2d39b";
  const inner =
    kind === "tulip" ? <g><path d={`M${cx} ${cy + r * 0.6} V${cy}`} stroke="#3e9a4a" strokeWidth={r * 0.12} strokeLinecap="round" /><path d={`M${cx - r * 0.4} ${cy - r * 0.45} Q${cx - r * 0.35} ${cy + r * 0.15} ${cx} ${cy + r * 0.1} Q${cx + r * 0.35} ${cy + r * 0.15} ${cx + r * 0.4} ${cy - r * 0.45} L${cx + r * 0.18} ${cy - r * 0.2} L${cx} ${cy - r * 0.55} L${cx - r * 0.18} ${cy - r * 0.2} Z`} fill="#d0464f" stroke={O} strokeWidth={r * 0.08} strokeLinejoin="round" /></g>
    : kind === "lapis" ? <g><path d={`M${cx} ${cy - r * 0.6} L${cx + r * 0.5} ${cy - r * 0.1} L${cx + r * 0.25} ${cy + r * 0.55} L${cx - r * 0.25} ${cy + r * 0.55} L${cx - r * 0.5} ${cy - r * 0.1} Z`} fill="#3b78c2" stroke="#f2c230" strokeWidth={r * 0.08} strokeLinejoin="round" /><circle cx={cx - r * 0.12} cy={cy - r * 0.1} r={r * 0.08} fill="#f2c230" /><circle cx={cx + r * 0.15} cy={cy + r * 0.2} r={r * 0.06} fill="#f2c230" /></g>
    // Buzkashi: a rider on a horse, in silhouette.
    : <g fill="#5b3a29"><path d={`M${cx - r * 0.55} ${cy + r * 0.05} Q${cx - r * 0.2} ${cy - r * 0.2} ${cx + r * 0.3} ${cy - r * 0.05} L${cx + r * 0.55} ${cy - r * 0.35} L${cx + r * 0.62} ${cy - r * 0.2} L${cx + r * 0.42} ${cy + r * 0.12} Q${cx + r * 0.2} ${cy + r * 0.25} ${cx - r * 0.45} ${cy + r * 0.2} Z`} />
        <path d={`M${cx - r * 0.4} ${cy + r * 0.15} L${cx - r * 0.5} ${cy + r * 0.6} M${cx - r * 0.2} ${cy + r * 0.2} L${cx - r * 0.15} ${cy + r * 0.6} M${cx + r * 0.15} ${cy + r * 0.2} L${cx + r * 0.1} ${cy + r * 0.6} M${cx + r * 0.32} ${cy + r * 0.12} L${cx + r * 0.42} ${cy + r * 0.58}`} stroke="#5b3a29" strokeWidth={r * 0.09} strokeLinecap="round" />
        <circle cx={cx - r * 0.02} cy={cy - r * 0.52} r={r * 0.11} /><path d={`M${cx - r * 0.12} ${cy - r * 0.42} L${cx + r * 0.08} ${cy - r * 0.42} L${cx + r * 0.05} ${cy - r * 0.1} L${cx - r * 0.12} ${cy - r * 0.1} Z`} />
        <path d={`M${cx + r * 0.05} ${cy - r * 0.35} L${cx + r * 0.35} ${cy - r * 0.62}`} stroke="#5b3a29" strokeWidth={r * 0.07} strokeLinecap="round" /></g>;
  return <g><circle cx={cx} cy={cy} r={r} fill={bg} stroke={O} strokeWidth={r * 0.1} />{inner}</g>;
}

/**
 * The avatar's frame (Kabul skyline ring, rug ring) and badge, drawn over a round avatar of `size` px.
 * The older frames (snow, gold) stay CSS rings on .avatar-edit and draw nothing here.
 */
export function AvatarDecor({ frame, badge, size }: { frame?: string; badge?: string; size: number }) {
  const clip = `kabul-${useId().replace(/:/g, "")}`;
  const ring = frame === "kabul" || frame === "rug";
  const hasBadge = !!badge && badge !== "none";
  if (!ring && !hasBadge) return null;
  const pad = 10, v = 120 + pad * 2, c = v / 2, r = 60 + pad / 2;
  return (
    <svg className="avatar-decor" width={size * (v / 120)} height={size * (v / 120)} viewBox={`0 0 ${v} ${v}`} aria-hidden="true" focusable="false">
      {frame === "rug" && <g><circle cx={c} cy={c} r={r} fill="none" stroke="#8c2f3b" strokeWidth="10" /><circle cx={c} cy={c} r={r} fill="none" stroke="#e0a526" strokeWidth="2.5" strokeDasharray="5 6" />
        {Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; const x = c + Math.cos(a) * r, y = c + Math.sin(a) * r; return <path key={i} d={`M${x} ${y - 4} l4 4 l-4 4 l-4 -4 Z`} fill="#1f4e8c" stroke="#f6efe2" strokeWidth="1" />; })}</g>}
      {frame === "kabul" && <g><circle cx={c} cy={c} r={r} fill="none" stroke="#3b78c2" strokeWidth="6" />
        <clipPath id={clip}><path d={`M0 ${c + 18} H${v} V${v} H0 Z`} /></clipPath>
        <g clipPath={`url(#${clip})`}><circle cx={c} cy={c} r={r} fill="none" stroke="#7a9a6a" strokeWidth="10" /></g>
        {[-0.62, -0.4, -0.18, 0.06, 0.3, 0.52].map((x, i) => { const px = c + x * r; const py = c + Math.sqrt(Math.max(0, r * r - (x * r) ** 2)) - 6; return <rect key={i} x={px - 6} y={py - 8 - (i % 2) * 4} width="12" height={10 + (i % 2) * 4} fill={["#e6c79a", "#f0dcc0", "#d9a87a"][i % 3]} stroke={O} strokeWidth="1.6" />; })}
        <path d={`M${c - 14} ${pad + 2} l6 -6 l6 6 l6 -8 l8 8`} fill="none" stroke="#f6f9ff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></g>}
      {hasBadge && badgeArt(badge!, v - 24, v - 24, 18)}
    </svg>
  );
}
