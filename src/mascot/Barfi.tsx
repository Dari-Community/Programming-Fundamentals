// Barfi, the snow leopard: a layered, rigged SVG drawn in the style of the original artwork (soft slate outline,
// lavender-grey fur, ice-white belly and muzzle, slate rosettes, teal scarf). Each part is its own group so the
// engine (engine.ts) and the moods (live.css) can move it: tail, body, arms and paws, scarf, head, ears, eyes with
// lids and pupils, brows, four mouth shapes, plus effect layers (fire, stars, sleepy z's).
// Outfit slots: see accessories.ts.
import { useId, useMemo } from "react";
import { Live, Eye, type LiveProps } from "./Live";
import { outfit, type Slot } from "./accessories";

const O = "#4a5068", F = "#d6d9e5", S = "#b8bbcf", W = "#eaf3f3", P = "#5d6274", N = "#ef8b92", MOUTH = "#b9505c", TONGUE = "#f08a95", IRIS = "#5b8cc0";
const ln = { stroke: O, strokeWidth: 3, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
const thin = { ...ln, strokeWidth: 2.4 };

const Spot = ({ x, y, r = 5 }: { x: number; y: number; r?: number }) => <circle cx={x} cy={y} r={r} fill="none" stroke={P} strokeWidth={r * 0.7} />;
const Dot = ({ x, y, r = 2.6 }: { x: number; y: number; r?: number }) => <circle cx={x} cy={y} r={r} fill={P} />;
const SlotG = ({ svg, slot }: { svg?: string; slot: Slot }) => (svg ? <g className={`lv-slot lv-slot-${slot}`} dangerouslySetInnerHTML={{ __html: svg }} /> : null);

function Arm({ side }: { side: "l" | "r" }) {
  // A chubby foreleg hanging from the shoulder, paw resting in front; rotates at the shoulder for cheers and waves.
  const m = side === "l" ? 1 : -1, x = side === "l" ? 72 : 128;
  return (
    <>
      <path d={`M${x - 13 * m} 150 C${x - 15 * m} 168 ${x - 13 * m} 182 ${x - 12 * m} 192 L${x + 12 * m} 192 C${x + 13 * m} 180 ${x + 14 * m} 164 ${x + 11 * m} 146 C${x + 4 * m} 138 ${x - 9 * m} 140 ${x - 13 * m} 150 Z`} fill={F} {...ln} />
      <Dot x={x} y={160} r={2.6} /><Dot x={x - 4 * m} y={172} r={2} />
      <ellipse cx={x} cy={194} rx={14} ry={9.5} fill={W} {...ln} />
      <path d={`M${x - 5} 196 v4 M${x} 197 v4 M${x + 5} 196 v4`} {...thin} fill="none" />
    </>
  );
}

export interface BarfiProps extends LiveProps {
  /** Accessory ids from accessories.ts, e.g. ["pakol", "scarf-red"]. */
  accessories?: readonly string[];
}

export function Barfi({ accessories, label, ...rest }: BarfiProps) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const wear = useMemo(() => outfit(accessories), [accessories]);
  return (
    <Live kind="barfi" viewBox="0 0 200 220" eyeY={0.37} label={label} {...rest}>
      {/* fire behind him for streaks */}
      <g className="lv-fx lv-fx-fire">
        <path d="M44 150 C30 120 50 100 46 78 C62 92 66 110 60 124 C70 114 72 100 70 90 C84 108 82 140 66 156 Z" fill="#ff9f43" />
        <path d="M156 150 C170 120 150 100 154 78 C138 92 134 110 140 124 C130 114 128 100 130 90 C116 108 118 140 134 156 Z" fill="#ff9f43" />
        <path d="M52 146 C46 128 56 116 56 104 C64 116 66 132 60 146 Z M148 146 C154 128 144 116 144 104 C136 116 134 132 140 146 Z" fill="#ffd34d" />
      </g>
      {/* tail */}
      <g className="lv-tail">
        <path d="M134 198 C170 206 192 186 186 158 C182 140 168 132 158 142" fill="none" stroke={O} strokeWidth={21} strokeLinecap="round" />
        <path d="M134 198 C170 206 192 186 186 158 C182 140 168 132 158 142" fill="none" stroke={F} strokeWidth={15} strokeLinecap="round" />
        <path d="M181 147 C175 137 166 135 158 142" fill="none" stroke={P} strokeWidth={15} strokeLinecap="round" />
        <Spot x={160} y={199} r={3.6} /><Spot x={180} y={183} r={3.6} /><Dot x={187} y={163} r={3} />
      </g>
      {/* body, belly and feet */}
      <path d="M50 202 C38 158 62 124 100 124 C138 124 162 158 150 202 C134 215 66 215 50 202 Z" fill={F} {...ln} />
      <path d="M76 206 C70 174 84 146 100 146 C116 146 130 174 124 206 Z" fill={W} />
      <Spot x={60} y={176} /><Spot x={140} y={176} /><Dot x={62} y={194} r={3} /><Dot x={139} y={194} r={3} /><Dot x={76} y={158} r={2} /><Dot x={125} y={158} r={2} />
      <ellipse cx={76} cy={207} rx={19} ry={10.5} fill={W} {...ln} />
      <ellipse cx={124} cy={207} rx={19} ry={10.5} fill={W} {...ln} />
      <path d="M70 207 v5 M76 208 v5 M82 207 v5 M118 207 v5 M124 208 v5 M130 207 v5" {...thin} fill="none" />
      <SlotG slot="body" svg={wear.body?.svg} />
      <SlotG slot="neck" svg={wear.neck?.svg} />
      {/* head: .lv-look turns it toward taps, .lv-head plays the mood */}
      <g className="lv-look"><g className="lv-head">
        <g className="lv-ear lv-ear-l lv-twitch" data-dir="l">
          <path d="M46 66 C36 38 52 20 80 38 Z" fill={F} {...ln} />
          <path d="M53 57 C48 42 57 33 71 41 Z" fill={S} />
        </g>
        <g className="lv-ear lv-ear-r lv-twitch" data-dir="r">
          <path d="M154 66 C164 38 148 20 120 38 Z" fill={F} {...ln} />
          <path d="M147 57 C152 42 143 33 129 41 Z" fill={S} />
        </g>
        <path d="M100 30 C146 30 164 58 161 88 C158 118 132 131 100 131 C68 131 42 118 39 88 C36 58 54 30 100 30 Z" fill={F} {...ln} />
        <path d="M70 108 C68 92 86 86 100 93 C114 86 132 92 130 108 C128 122 114 128 100 128 C86 128 72 122 70 108 Z" fill={W} />
        <path d="M44 74 C50 70 56 72 58 66 M156 74 C150 70 144 72 142 66" fill="none" stroke={S} strokeWidth={3} strokeLinecap="round" />
        <Dot x={100} y={44} r={3.6} /><Dot x={89} y={50} r={2.6} /><Dot x={111} y={50} r={2.6} /><Dot x={84} y={40} r={2} /><Dot x={116} y={40} r={2} />
        <Spot x={52} y={92} r={5} /><Spot x={148} y={92} r={5} /><Dot x={56} y={110} r={3} /><Dot x={144} y={110} r={3} />
        <SlotG slot="head" svg={wear.head?.svg} />
        <g className="lv-face">
          <ellipse cx={60} cy={106} rx={8} ry={5} fill="#f4a3ad" opacity={0.55} />
          <ellipse cx={140} cy={106} rx={8} ry={5} fill="#f4a3ad" opacity={0.55} />
          <g className="lv-eyes-open">
            <Eye id={`${id}l`} cx={78} cy={82} rx={13} ry={14} iris={IRIS} irisR={9.5} lid={F} />
            <Eye id={`${id}r`} cx={122} cy={82} rx={13} ry={14} iris={IRIS} irisR={9.5} lid={F} />
          </g>
          <path className="lv-eyes-happy" d="M65 86 Q78 70 91 86 M109 86 Q122 70 135 86" fill="none" {...ln} strokeWidth={3.6} />
          <path className="lv-brow" d="M66 64 Q76 61 88 57 M134 64 Q124 61 112 57" fill="none" {...ln} />
          <path d="M91 97 C91 92 109 92 109 97 C109 101 104 104 100 105 C96 104 91 101 91 97 Z" fill={N} {...thin} />
          <g className="lv-mouth">
            <path className="lv-m lv-m-smile" d="M100 105 V109 M88 108 Q94 115 100 109 Q106 115 112 108" fill="none" {...ln} strokeWidth={2.6} />
            <g className="lv-m lv-m-open">
              <path d="M100 105 V109" {...ln} strokeWidth={2.6} />
              <path d="M87 109 Q100 111 113 109 Q111 126 100 126 Q89 126 87 109 Z" fill={MOUTH} {...thin} />
              <path d="M93 121 Q100 115 107 121 Q104 125 100 125 Q96 125 93 121 Z" fill={TONGUE} />
            </g>
            <g className="lv-m lv-m-o"><path d="M100 105 V108" {...ln} strokeWidth={2.6} /><ellipse cx={100} cy={114} rx={4.6} ry={5.6} fill={MOUTH} {...thin} /></g>
            <path className="lv-m lv-m-soft" d="M100 105 V109 M91 113 Q100 117 109 113" fill="none" {...ln} strokeWidth={2.6} />
          </g>
          <SlotG slot="eyes" svg={wear.eyes?.svg} />
        </g>
      </g></g>
      {/* arms last, so a raised paw shows beside the face */}
      <g className="lv-arm lv-arm-l"><Arm side="l" /></g>
      <g className="lv-arm lv-arm-r"><Arm side="r" /><SlotG slot="held" svg={wear.held?.svg} /></g>
      {/* effects */}
      <g className="lv-fx lv-fx-stars" fill="#ffd34d" stroke="#e0a526" strokeWidth={1.5} strokeLinejoin="round">
        <path d="M30 40 l4 9 l9 1 l-7 6 l2 9 l-8 -5 l-8 5 l2 -9 l-7 -6 l9 -1 Z" />
        <path d="M172 34 l3 7 l7 1 l-5 5 l1 7 l-6 -4 l-6 4 l1 -7 l-5 -5 l7 -1 Z" />
        <path d="M178 104 l2 5 l5 .5 l-4 3.5 l1 5 l-4 -2.5 l-4 2.5 l1 -5 l-4 -3.5 l5 -.5 Z" />
        <path d="M18 112 l2 5 l5 .5 l-4 3.5 l1 5 l-4 -2.5 l-4 2.5 l1 -5 l-4 -3.5 l5 -.5 Z" />
      </g>
      <g className="lv-fx lv-fx-z" fill="none" stroke={IRIS} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
        <path className="lv-z1" d="M150 30 h10 l-10 11 h10" />
        <path className="lv-z2" d="M166 12 h7 l-7 8 h7" />
      </g>
    </Live>
  );
}
