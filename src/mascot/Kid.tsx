// Barfi's four friends, the unit guides, as live SVG busts in Barfi's style (same slate outline, soft single-tone
// shading). One shared rig (head that turns and nods, eyes with lids and pupils, brows, four mouths, a waving hand)
// and a small drawing per friend for what makes them themselves:
//   Ali (Bamiyan)          embroidered toqi cap, brown wool patu shawl, waving hand
//   Gulnaz (Mazar-i-Sharif) atlas (ikat) headscarf in magenta, yellow and blue, two braids, green embroidered vest, a blue tile
//   Aryan                  tall Kandahari cap with geometric embroidery, cream shirt, red embroidered waistcoat
//   Aida                   turquoise headscarf over long wavy hair, red dress with blue collar embroidery, a book
import { useId, type ReactNode } from "react";
import { Live, Eye, type LiveProps } from "./Live";

const O = "#4a5068";
const ln = { stroke: O, strokeWidth: 2.4, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
const thin = { ...ln, strokeWidth: 1.8 };
const CREAM = "#efe3c8", GOLD = "#e0a526", BLUE = "#3b7fc4", RED = "#a8323a", MAG = "#d6407e", TEAL = "#5ab8b8";

export type KidId = "ali" | "gulnaz" | "aryan" | "aida";
interface Look {
  skin: string; shade: string; hair: string; iris: string; ears: boolean; hand: boolean;
  back?: ReactNode; clothes: ReactNode; drape?: ReactNode; hairFront: ReactNode; headwear?: ReactNode; headFront?: ReactNode; prop?: ReactNode;
}

const shoulders = (fill: string) => <path d="M6 162 C6 130 28 114 60 114 C92 114 114 130 114 162 Z" fill={fill} {...ln} />;
const diamond = (x: number, y: number, c: string, s = 4) => <path key={`${x}-${y}`} d={`M${x} ${y - s} l${s} ${s} l-${s} ${s} l-${s} -${s} Z`} fill={c} />;

const LOOKS: Record<KidId, Look> = {
  ali: {
    skin: "#e8a87c", shade: "#c98a62", hair: "#1f2433", iris: "#3e4a63", ears: true, hand: true,
    clothes: <>
      {shoulders(CREAM)}
      <path d="M6 162 C6 134 20 118 42 113 C50 126 70 128 80 115 C100 120 114 134 114 162 Z" fill="#8a5a36" {...ln} />
      <path d="M14 150 C34 136 62 138 92 124 M24 160 C44 148 70 150 100 140" fill="none" stroke="#6f4529" strokeWidth={2.4} strokeLinecap="round" />
    </>,
    hairFront: <path d="M31 72 C27 44 42 36 60 36 C78 36 93 44 89 72 C86 60 80 53 74 51 C69 57 61 57 55 53 C49 57 41 60 31 72 Z" fill="#1f2433" {...ln} />,
    headwear: <>
      <path d="M38 50 C37 31 83 31 82 50 C70 46 50 46 38 50 Z" fill="#8a4a3a" {...ln} />
      <path d="M42 45 l4.5 -5 l4.5 5 l4.5 -5 l4.5 5 l4.5 -5 l4.5 5 l4.5 -5 l4.5 5" fill="none" stroke={GOLD} strokeWidth={1.8} strokeLinejoin="round" />
      <circle cx={60} cy={37} r={1.6} fill={GOLD} /><circle cx={50} cy={39} r={1.3} fill="#3e9a9c" /><circle cx={70} cy={39} r={1.3} fill="#3e9a9c" />
    </>,
  },
  gulnaz: {
    skin: "#eca883", shade: "#cf8b66", hair: "#1f2433", iris: "#4a3a30", ears: false, hand: false,
    back: <g className="lv-sway">
      <path d="M24 88 C20 40 40 27 60 27 C80 27 100 40 96 88 L106 150 L14 150 Z" fill={MAG} {...ln} />
      <path d="M22 100 l5 -7 l5 7 M90 100 l5 -7 l5 7 M18 128 l5 -7 l5 7 M94 128 l5 -7 l5 7" fill="none" stroke="#f2c230" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M26 114 v-6 M96 114 v-6 M22 142 v-6 M98 142 v-6" stroke={BLUE} strokeWidth={2.6} strokeLinecap="round" />
    </g>,
    clothes: <>
      {shoulders(MAG)}
      <path d="M8 162 C9 136 22 121 40 117 L47 162 Z M112 162 C111 136 98 121 80 117 L73 162 Z" fill="#2f5a3a" {...ln} />
      <path d="M22 140 c4 -6 10 -2 6 3 c-3 4 -8 2 -6 -3 Z M98 140 c-4 -6 -10 -2 -6 3 c3 4 8 2 6 -3 Z" fill={GOLD} />
      <path d="M50 118 l5 6 l5 -6 l5 6 l5 -6" fill="none" stroke="#f2c230" strokeWidth={2} strokeLinejoin="round" />
    </>,
    hairFront: <path d="M33 70 C33 49 45 43 60 43 C75 43 87 49 87 70 C81 57 71 53 60 55 C49 53 39 57 33 70 Z" fill="#1f2433" {...ln} />,
    headwear: <>
      <path d="M27 84 C23 34 97 34 93 84 L88 84 C89 47 31 47 32 84 Z" fill={MAG} {...ln} />
      <path d="M36 48 l5 -5 l5 5 M56 42 l4 -5 l4 5 M74 48 l5 -5 l5 5" fill="none" stroke="#f2c230" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M46 44 v-4 M66 43 v-4" stroke={BLUE} strokeWidth={2.2} strokeLinecap="round" />
    </>,
    headFront: <>
      {[0, 1].map((s) => (
        <g key={s} className="lv-braid" style={{ transformOrigin: `${s ? 84 : 36}px 96px` }}>
          {[100, 110, 120, 130].map((y) => <ellipse key={y} cx={s ? 84 : 36} cy={y} rx={5} ry={6} fill="#1f2433" {...thin} />)}
          <path d={`M${s ? 84 : 36} 136 v6`} stroke={MAG} strokeWidth={3} strokeLinecap="round" />
        </g>
      ))}
    </>,
    prop: <g><rect x={51} y={134} width={18} height={18} rx={2} fill={BLUE} {...ln} /><path d="M60 137 l6 6 l-6 6 l-6 -6 Z" fill="#fff" opacity={0.85} /><circle cx={60} cy={143} r={2} fill={BLUE} /></g>,
  },
  aryan: {
    skin: "#e2a073", shade: "#c5845a", hair: "#1f2433", iris: "#4a3328", ears: true, hand: false,
    clothes: <>
      {shoulders(CREAM)}
      <path d="M50 114 Q60 121 70 114 L70 121 Q60 128 50 121 Z" fill={CREAM} {...ln} />
      <circle cx={60} cy={134} r={1.6} fill={O} /><circle cx={60} cy={146} r={1.6} fill={O} />
      <path d="M8 162 C9 136 22 121 42 117 L48 162 Z M112 162 C111 136 98 121 78 117 L72 162 Z" fill={RED} {...ln} />
      <path d="M40 121 L45 160 M80 121 L75 160" stroke={GOLD} strokeWidth={2.2} strokeLinecap="round" />
      {[diamond(26, 138, GOLD), diamond(94, 138, GOLD), diamond(30, 152, BLUE, 3), diamond(90, 152, BLUE, 3)]}
    </>,
    hairFront: <path d="M31 74 C28 52 40 44 60 44 C80 44 92 52 89 74 C84 64 76 59 70 61 C64 63 54 61 48 59 C42 63 36 67 31 74 Z" fill="#1f2433" {...ln} />,
    headwear: <>
      <path d="M33 56 L35 31 C50 23 70 23 85 31 L87 56 C70 52 50 52 33 56 Z" fill="#b8383f" {...ln} />
      <path d="M35 34 C50 28 70 28 85 34" fill="none" stroke={GOLD} strokeWidth={2} />
      {[diamond(42, 44, GOLD, 5), diamond(54, 43, BLUE, 5), diamond(66, 43, GOLD, 5), diamond(78, 44, BLUE, 5)]}
      <circle cx={48} cy={36} r={1.4} fill="#fff" /><circle cx={60} cy={35} r={1.4} fill="#fff" /><circle cx={72} cy={36} r={1.4} fill="#fff" />
    </>,
  },
  aida: {
    skin: "#e3a27c", shade: "#c6855f", hair: "#4a2e22", iris: "#6b7a3a", ears: false, hand: false,
    back: <g className="lv-sway"><path d="M22 92 C18 40 40 26 60 26 C80 26 102 40 98 92 L106 150 L14 150 Z" fill={TEAL} {...ln} /></g>,
    clothes: <>
      {shoulders(RED)}
      <path d="M44 118 Q60 132 76 118" fill="none" stroke={BLUE} strokeWidth={3} strokeLinecap="round" />
      <circle cx={52} cy={130} r={1.6} fill={BLUE} /><circle cx={60} cy={133} r={1.6} fill={BLUE} /><circle cx={68} cy={130} r={1.6} fill={BLUE} />
      <path d="M56 140 l4 4 l4 -4 M56 150 l4 4 l4 -4" fill="none" stroke={BLUE} strokeWidth={2} strokeLinejoin="round" />
    </>,
    drape: <g className="lv-sway"><path d="M12 152 C18 128 32 117 44 112 C42 126 50 134 60 136 C70 134 78 126 76 112 C88 117 102 128 108 152 C92 146 74 146 60 150 C46 146 28 146 12 152 Z" fill={TEAL} {...ln} />
      <path d="M22 140 C32 128 40 124 46 122 M98 140 C88 128 80 124 74 122" fill="none" stroke="#3e9a9c" strokeWidth={2.2} strokeLinecap="round" /></g>,
    hairFront: <path d="M30 98 C23 62 36 43 60 43 C84 43 97 62 90 98 C87 82 85 66 77 58 C65 52 53 53 44 59 C36 67 34 82 30 98 Z" fill="#4a2e22" {...ln} />,
    headwear: <>
      <path d="M25 86 C21 33 99 33 95 86 L90 86 C91 46 29 46 30 86 Z" fill={TEAL} {...ln} />
      <path d="M33 56 C44 44 76 44 87 56" fill="none" stroke="#3e9a9c" strokeWidth={2.2} strokeLinecap="round" />
    </>,
    prop: <g><rect x={92} y={128} width={20} height={26} rx={2} fill="#f3ead6" {...ln} /><path d="M92 128 h4 v26 h-4" fill={RED} /><path d="M100 136 h8 M100 141 h8 M100 146 h6" stroke="#b9ab8f" strokeWidth={1.6} strokeLinecap="round" /></g>,
  },
};

export function Kid({ who, ...rest }: LiveProps & { who: KidId }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const k = LOOKS[who];
  return (
    <Live kind={`kid lv-kid-${who}`} viewBox="0 0 120 160" eyeY={0.48} {...rest}>
      {k.back}
      {k.clothes}
      <rect x={51} y={96} width={18} height={22} rx={6} fill={k.shade} />
      {k.drape}
      <g className="lv-look"><g className="lv-head">
        {k.ears && <><circle cx={33} cy={78} r={6.5} fill={k.skin} {...ln} /><circle cx={87} cy={78} r={6.5} fill={k.skin} {...ln} /></>}
        <ellipse cx={60} cy={73} rx={28.5} ry={32} fill={k.skin} {...ln} />
        {k.hairFront}
        {k.headwear}
        <g className="lv-face">
          <ellipse cx={41} cy={89} rx={6} ry={3.6} fill="#f08a8a" opacity={0.4} />
          <ellipse cx={79} cy={89} rx={6} ry={3.6} fill="#f08a8a" opacity={0.4} />
          <g className="lv-eyes-open">
            <Eye id={`${id}l`} cx={48} cy={77} rx={6.4} ry={7.2} iris={k.iris} irisR={5} lid={k.skin} sw={2} />
            <Eye id={`${id}r`} cx={72} cy={77} rx={6.4} ry={7.2} iris={k.iris} irisR={5} lid={k.skin} sw={2} />
          </g>
          <path className="lv-eyes-happy" d="M42 79 Q48 71 54 79 M66 79 Q72 71 78 79" fill="none" {...ln} strokeWidth={2.6} />
          <path className="lv-brow-n" d="M41 66 Q48 62 55 65 M65 65 Q72 62 79 66" fill="none" stroke={k.hair} strokeWidth={2.6} strokeLinecap="round" />
          <path className="lv-brow" d="M41 66 Q48 64 55 61 M79 66 Q72 64 65 61" fill="none" stroke={k.hair} strokeWidth={2.6} strokeLinecap="round" />
          <path d="M57.5 85 Q60 88 62.5 85" fill="none" stroke={k.shade} strokeWidth={2} strokeLinecap="round" />
          <g className="lv-mouth">
            <path className="lv-m lv-m-smile" d="M52 92 Q60 99 68 92" fill="none" stroke="#7a3b35" strokeWidth={2.4} strokeLinecap="round" />
            <g className="lv-m lv-m-open"><path d="M50 91 Q60 93 70 91 Q68 103 60 103 Q52 103 50 91 Z" fill="#8e3b3f" stroke="#7a3b35" strokeWidth={1.8} strokeLinejoin="round" /><path d="M51.5 92 Q60 94 68.5 92 L67.5 95 Q60 96.5 52.5 95 Z" fill="#fff" /></g>
            <ellipse className="lv-m lv-m-o" cx={60} cy={95} rx={3.4} ry={4} fill="#8e3b3f" stroke="#7a3b35" strokeWidth={1.6} />
            <path className="lv-m lv-m-soft" d="M54 95 Q60 98 66 95" fill="none" stroke="#7a3b35" strokeWidth={2.4} strokeLinecap="round" />
          </g>
        </g>
        {k.headFront}
      </g></g>
      {k.prop}
      <g className={`lv-hand ${k.hand ? "lv-hand-on" : ""}`}>
        <path d="M86 162 L90 140 L114 140 L112 162 Z" fill={who === "ali" ? CREAM : k.skin} {...ln} />
        <path d="M92 141 C88 126 91 115 95 115 L97 126 L99 109 C100 105 104 105 104 109 L104 124 L107 110 C108 106 112 107 111 111 L109 126 L113 117 C115 113 119 115 117 119 L111 141 Z" fill={k.skin} {...ln} />
      </g>
    </Live>
  );
}

/** The guide drawn for an image file from content/characters.json (char-ali.webp -> Ali), or null when unknown. */
export const kidForImage = (src: string): KidId | null => {
  // Ali and Aryan were renamed Saad and Zaid (their pictures are char-saad / char-zaid); the ids stay ali / aryan.
  const m = /char-(ali|gulnaz|aryan|aida|saad|zaid)\b/.exec(src);
  return m ? (({ saad: "ali", zaid: "aryan" } as Record<string, KidId>)[m[1]] ?? (m[1] as KidId)) : null;
};
