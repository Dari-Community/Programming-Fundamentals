import { useEffect, useId, useRef } from "react";
import { register } from "../mascot/engine";

// The learner's own character, drawn as SVG so it costs nothing to download and works offline.
// It is live like the rest of the cast (src/mascot): it breathes, blinks, sways its scarf and glances toward taps,
// paused while offscreen, and only breathes slowly and blinks with prefers-reduced-motion.
export interface AvatarConfig {
  skin: number; hair: number; hairColor: number; head: number; headColor: number;
  eyes: number; mouth: number; glasses: number; shirt: number; bg: number;
  /** Shop accessory: 0 none, 1 headphones, 2 flower, 3 bow tie, 4 medal. */
  acc?: number;
}

export const PALETTE = {
  skin: ["#f6d7bd", "#eec09a", "#d9a07a", "#b97b56", "#8a5a3c"],
  hairColor: ["#1f1a17", "#4a3021", "#7b4a2a", "#b8834f"],
  headColor: ["#2f9c95", "#3b78c2", "#c2414b", "#7a4fb3", "#e0a526", "#ffffff"],
  shirt: ["#3b78c2", "#2f9c95", "#c2414b", "#7a4fb3", "#e0a526", "#45536a"],
  bg: ["#dbe8f7", "#d6f0ee", "#fbe3e4", "#ece3f7", "#fbf0d5", "#e6e9ef"],
};
export const COUNTS = { hair: 5, head: 4, eyes: 2, mouth: 2, glasses: 2 };

export const DEFAULT_AVATAR: AvatarConfig = { skin: 1, hair: 1, hairColor: 0, head: 0, headColor: 0, eyes: 0, mouth: 0, glasses: 0, shirt: 0, bg: 0 };

export function randomAvatar(): AvatarConfig {
  const r = (n: number) => Math.floor(Math.random() * n);
  return {
    skin: r(PALETTE.skin.length), hair: r(COUNTS.hair), hairColor: r(PALETTE.hairColor.length),
    head: r(COUNTS.head), headColor: r(PALETTE.headColor.length), eyes: r(COUNTS.eyes),
    mouth: r(COUNTS.mouth), glasses: r(4) === 0 ? 1 : 0, shirt: r(PALETTE.shirt.length), bg: r(PALETTE.bg.length),
  };
}

export function Avatar({ a = DEFAULT_AVATAR, size = 72, className = "" }: { a?: AvatarConfig; size?: number; className?: string }) {
  const clip = useId().replace(/:/g, "");
  const skin = PALETTE.skin[a.skin] ?? PALETTE.skin[1];
  const hair = PALETTE.hairColor[a.hairColor] ?? PALETTE.hairColor[0];
  const hat = PALETTE.headColor[a.headColor] ?? PALETTE.headColor[0];
  const shirt = PALETTE.shirt[a.shirt] ?? PALETTE.shirt[0];
  const scarf = a.head === 1;
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => (ref.current ? register(ref.current) : undefined), []);
  return (
    <svg ref={ref} data-eye-y="0.47" className={`avatar lv-avatar ${className}`} width={size} height={size} viewBox="0 0 120 120" role="img" aria-hidden="true">
      <defs><clipPath id={clip}><circle cx="60" cy="60" r="60" /></clipPath></defs>
      <g clipPath={`url(#${clip})`}>
        <rect width="120" height="120" fill={PALETTE.bg[a.bg] ?? PALETTE.bg[0]} />
        <g className="lv-breathe">
        {/* hair or scarf behind the head */}
        {scarf && <path className="lv-sway" d="M27 62 C27 20 93 20 93 62 L98 110 C80 118 40 118 22 110 Z" fill={hat} />}
        {!scarf && a.hair === 2 && <path d="M33 56 C31 26 89 26 87 56 L90 98 C78 104 42 104 30 98 Z" fill={hair} />}
        {!scarf && a.hair === 4 && a.head !== 2 && a.head !== 3 && <circle cx="60" cy="22" r="12" fill={hair} />}
        {/* body */}
        <rect x="52" y="72" width="16" height="16" rx="6" fill={skin} />
        <path d="M18 122 C18 94 38 84 60 84 C82 84 102 94 102 122 Z" fill={shirt} />
        <path d="M44 88 L50 94 L56 88 L62 94 L68 88 L74 94 L76 89" fill="none" stroke="rgba(255,255,255,.75)" strokeWidth="2.4" strokeLinejoin="round" />
        {scarf && <path d="M32 74 C40 92 80 92 88 74 L96 100 C80 108 40 108 24 100 Z" fill={hat} />}
        <g className="lv-look">
        {/* ears and head */}
        {!scarf && <><circle cx="34" cy="58" r="6" fill={skin} /><circle cx="86" cy="58" r="6" fill={skin} /></>}
        <ellipse cx="60" cy="56" rx="26" ry="28" fill={skin} />
        {/* front hair */}
        {!scarf && a.hair === 1 && <path d="M34 52 C33 27 87 27 86 52 C80 40 68 36 60 39 C50 36 40 42 34 52 Z" fill={hair} />}
        {!scarf && a.hair === 2 && <path d="M34 58 C31 27 89 27 86 58 C84 44 74 36 60 36 C46 36 36 44 34 58 Z" fill={hair} />}
        {!scarf && a.hair === 3 && <g fill={hair}>{[[38, 44], [46, 35], [56, 31], [66, 31], [75, 35], [83, 44], [36, 53], [84, 53]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="9" />)}</g>}
        {!scarf && a.hair === 4 && <path d="M34 52 C33 27 87 27 86 52 C76 38 44 38 34 52 Z" fill={hair} />}
        {scarf && <path d="M33 52 C34 28 86 28 87 52 C78 38 42 38 33 52 Z" fill={hat} />}
        {scarf && <path d="M33 52 C42 42 78 42 87 52" fill="none" stroke="rgba(255,255,255,.55)" strokeWidth="2" strokeDasharray="3 4" />}
        {/* headwear */}
        {a.head === 2 && <g><rect x="31" y="23" width="58" height="16" rx="8" fill={hat} /><ellipse cx="60" cy="25" rx="27" ry="6" fill="rgba(255,255,255,.28)" /><path d="M31 33 C45 38 75 38 89 33" stroke="rgba(0,0,0,.18)" strokeWidth="2" fill="none" /></g>}
        {a.head === 3 && <g><path d="M33 44 C33 18 87 18 87 44 Z" fill={hat} /><path d="M58 42 L102 46 C102 51 58 51 58 46 Z" fill={hat} /><circle cx="60" cy="21" r="3" fill="rgba(255,255,255,.6)" /></g>}
        {/* face */}
        <circle cx="45" cy="66" r="4.5" fill="#f08a8a" opacity=".35" /><circle cx="75" cy="66" r="4.5" fill="#f08a8a" opacity=".35" />
        {a.eyes === 0
          ? <g><g className="lv-pupil"><circle cx="50" cy="57" r="4" fill="#2b2622" /><circle cx="70" cy="57" r="4" fill="#2b2622" /><circle cx="51.4" cy="55.6" r="1.3" fill="#fff" /><circle cx="71.4" cy="55.6" r="1.3" fill="#fff" /></g>
            <rect className="lv-lid" x="44.5" y="51.5" width="11" height="11" rx="5.5" fill={skin} /><rect className="lv-lid" x="64.5" y="51.5" width="11" height="11" rx="5.5" fill={skin} /></g>
          : <g fill="none" stroke="#2b2622" strokeWidth="3" strokeLinecap="round"><path d="M45 58 Q50 53 55 58" /><path d="M65 58 Q70 53 75 58" /></g>}
        <path d="M44 49 Q50 46 55 49 M65 49 Q70 46 76 49" fill="none" stroke={scarf ? "#3b2a20" : hair} strokeWidth="2.2" strokeLinecap="round" opacity=".8" />
        {a.mouth === 0
          ? <path d="M52 68 Q60 75 68 68" fill="none" stroke="#7a3b35" strokeWidth="3" strokeLinecap="round" />
          : <path d="M50 66 Q60 80 70 66 Z" fill="#fff" stroke="#7a3b35" strokeWidth="2.6" strokeLinejoin="round" />}
        {a.glasses === 1 && <g fill="rgba(255,255,255,.18)" stroke="#2d3a4f" strokeWidth="2.4"><circle cx="50" cy="57" r="8" /><circle cx="70" cy="57" r="8" /><path d="M58 57 H62" /></g>}
        {/* shop accessories */}
        {a.acc === 1 && <g><path d="M30 58 C30 22 90 22 90 58" fill="none" stroke="#2d3a4f" strokeWidth="5" strokeLinecap="round" /><rect x="24" y="50" width="12" height="18" rx="5" fill="#c2414b" /><rect x="84" y="50" width="12" height="18" rx="5" fill="#c2414b" /></g>}
        {a.acc === 2 && <g transform="translate(82 36)">{[0, 72, 144, 216, 288].map((r) => <ellipse key={r} cx="0" cy="-6" rx="4.2" ry="6" fill="#ffd34d" transform={`rotate(${r})`} />)}<circle r="3.6" fill="#e0782a" /></g>}
        {a.acc === 3 && <g transform="translate(60 89)"><path d="M0 0 L-12 -7 L-12 7 Z M0 0 L12 -7 L12 7 Z" fill="#c2414b" /><circle r="3.2" fill="#9e2f38" /></g>}
        {a.acc === 4 && <g><path d="M53 86 L60 100 L67 86" fill="none" stroke="#3b78c2" strokeWidth="4" /><circle cx="60" cy="104" r="7.5" fill="#e0a526" stroke="#b88116" strokeWidth="2" /><path d="M60 100.5 l1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.3-2.4 1.3.5-2.6-1.9-1.8 2.6-.4z" fill="#fff4cc" /></g>}
        </g></g>
      </g>
    </svg>
  );
}
