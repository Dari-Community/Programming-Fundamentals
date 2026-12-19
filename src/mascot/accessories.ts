// Barfi's outfit slots and the accessory registry.
//
// HOW TO USE (for the gem shop or anything else that dresses Barfi):
//
//   import { Barfi } from "../mascot";
//   <Barfi state="idle" accessories={["pakol", "scarf-red"]} />
//
// - `accessories` is a list of accessory ids from ACCESSORIES below. One accessory per slot: when two ids share a
//   slot, the last one wins. Unknown ids are ignored, so an old saved outfit never breaks the app.
// - Barfi wears his teal scarf (`scarf-teal`) unless another neck accessory is given. Use `"neck-none"` for a bare neck.
// - Everything is drawn in Barfi's own SVG coordinate space (viewBox 0 0 200 220) and moves with the part it sits on:
//     head  -> on top of the head, between the ears (hats: pakol, karakul). Moves with head tilts and nods.
//     eyes  -> over the eyes (glasses). Follows the face when Barfi looks around.
//     neck  -> round the neck (scarves). Elements with class "lv-sway" sway in the wind (origin at the knot, 118 142).
//     body  -> over the chest and belly, under the arms (chapan, waistcoat).
//     held  -> in the right paw, which hangs at about (138 194) and lifts with the arm on wave/cheer.
// - Colours follow Barfi's palette: outline #4a5068 at stroke-width 3 (2.4 for small details), one shade tone per colour.
// - To add an accessory: add an entry with an id, its slot, names in Dari and Pashto, and the SVG markup (elements only,
//   no <svg> wrapper). Keep it small: a few paths, no filters, no images, no gradients.

export type Slot = "head" | "eyes" | "neck" | "body" | "held";
export const SLOTS: readonly Slot[] = ["head", "eyes", "neck", "body", "held"];

export interface Accessory {
  id: string;
  slot: Slot;
  name: { fa: string; ps: string };
  /** SVG elements drawn in Barfi's 200x220 space. */
  svg: string;
}

const O = "#4a5068";
const line = `stroke="${O}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
const thin = `stroke="${O}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"`;

/** A scarf in any two colours (main and shade), with an optional pattern drawn over the band. */
const scarf = (c: string, d: string, pattern = "") => `
<path d="M62 124 C80 140 120 140 138 124 L140 136 C120 154 80 154 60 136 Z" fill="${c}" ${line}/>
<path d="M64 134 C82 148 118 148 136 134" fill="none" stroke="${d}" stroke-width="3" stroke-linecap="round"/>
${pattern}
<g class="lv-sway"><path d="M112 140 L104 174 C110 177 118 177 122 172 L126 142 Z" fill="${c}" ${line}/>
<path d="M110 156 L120 157 M108 166 L119 167" ${thin} fill="none" opacity=".55"/></g>
<ellipse cx="119" cy="141" rx="9" ry="8" fill="${d}" ${line}/>`;

export const ACCESSORIES: Accessory[] = [
  { id: "scarf-teal", slot: "neck", name: { fa: "شال فیروزه‌ای", ps: "فیروزه‌يي شال" }, svg: scarf("#3d9a94", "#2e7f7a") },
  { id: "scarf-red", slot: "neck", name: { fa: "شال سرخ", ps: "سور شال" }, svg: scarf("#d0464f", "#a8343d") },
  {
    // Atlas (ikat) silk in the colours of the north: magenta with yellow and blue flames.
    id: "scarf-atlas", slot: "neck", name: { fa: "شال اطلس", ps: "د اطلس شال" },
    svg: scarf("#d6407e", "#a92f62", `<path d="M76 136 l5 -7 l5 7 M96 141 l5 -7 l5 7 M116 138 l5 -7 l5 7" fill="none" stroke="#f2c230" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M86 140 v-5 M106 143 v-5 M126 138 v-5" stroke="#3b7fc4" stroke-width="3" stroke-linecap="round"/>`),
  },
  {
    // The rolled wool cap of the mountains, sitting between the ears.
    id: "pakol", slot: "head", name: { fa: "پکول", ps: "پکول" },
    svg: `<path d="M66 44 C64 26 80 18 100 18 C120 18 136 26 134 44 C120 40 80 40 66 44 Z" fill="#b89a74" ${line}/>
<path d="M62 46 C62 34 138 34 138 46 C138 54 62 54 62 46 Z" fill="#cdb28c" ${line}/>
<path d="M70 44 C90 40 110 40 130 44" fill="none" stroke="#a3845f" stroke-width="2.5" stroke-linecap="round"/>
<path d="M84 26 C92 22 108 22 116 26" fill="none" stroke="#a3845f" stroke-width="2.4" stroke-linecap="round"/>`,
  },
  {
    id: "glasses-round", slot: "eyes", name: { fa: "عینک گرد", ps: "ګردې عینکې" },
    svg: `<g fill="rgba(255,255,255,.18)" ${line}><circle cx="78" cy="82" r="17"/><circle cx="122" cy="82" r="17"/></g>
<path d="M95 80 Q100 76 105 80 M61 78 L48 74 M139 78 L152 74" fill="none" ${line}/>`,
  },
  {
    // An embroidered waistcoat (waskat) in deep red with gold trim.
    id: "waistcoat", slot: "body", name: { fa: "واسکت", ps: "واسکټ" },
    svg: `<path d="M66 146 C60 166 62 188 66 204 L92 206 L94 152 C86 150 76 148 66 146 Z" fill="#a8323a" ${line}/>
<path d="M134 146 C140 166 138 188 134 204 L108 206 L106 152 C114 150 124 148 134 146 Z" fill="#a8323a" ${line}/>
<path d="M90 156 L88 200 M110 156 L112 200" stroke="#e0a526" stroke-width="3" stroke-linecap="round" fill="none"/>
<path d="M72 170 l4 -4 l4 4 l-4 4 Z M120 170 l4 -4 l4 4 l-4 4 Z" fill="#e0a526"/>`,
  },
  {
    // The karakul hat: a folded cap of curly grey lamb's wool, peaked front and back.
    id: "karakul", slot: "head", name: { fa: "کلاه قره‌قل", ps: "قره قلي خولۍ" },
    svg: `<path d="M64 46 C64 34 70 24 80 22 L100 30 L120 22 C130 24 136 34 136 46 C120 52 80 52 64 46 Z" fill="#6f6a72" ${line}/>
<path d="M80 22 L100 30 L120 22" fill="none" stroke="#56515a" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M74 38 q3 -3 6 0 q3 -3 6 0 M94 40 q3 -3 6 0 q3 -3 6 0 M114 38 q3 -3 6 0 q3 -3 6 0 M82 30 q3 -3 6 0 M110 30 q3 -3 6 0" fill="none" stroke="#56515a" stroke-width="2.2" stroke-linecap="round"/>`,
  },
  {
    // A chapan: the long striped coat, open at the front, in green and violet stripes with a gold edge.
    id: "chapan", slot: "body", name: { fa: "چپن", ps: "چپن" },
    svg: `<path d="M64 144 C56 166 56 192 62 210 L92 210 L96 150 C86 148 74 146 64 144 Z" fill="#3f8a5a" ${line}/>
<path d="M136 144 C144 166 144 192 138 210 L108 210 L104 150 C114 148 126 146 136 144 Z" fill="#3f8a5a" ${line}/>
<path d="M70 152 L68 208 M80 150 L78 208 M130 152 L132 208 M120 150 L122 208" stroke="#7a4f9e" stroke-width="3.4" stroke-linecap="round" fill="none"/>
<path d="M94 152 L91 208 M106 152 L109 208" stroke="#e0a526" stroke-width="3" stroke-linecap="round" fill="none"/>`,
  },
  {
    // A gudiparan (paper kite) on its string, flown from the right paw.
    id: "kite", slot: "held", name: { fa: "گدی‌پران", ps: "ګډۍ باد" },
    svg: `<path d="M138 194 C150 170 158 150 170 128" fill="none" stroke="${O}" stroke-width="1.6" stroke-linecap="round"/>
<path d="M172 96 L188 116 L172 136 L156 116 Z" fill="#f2c230" ${line}/>
<path d="M172 96 L172 136 M156 116 L188 116" stroke="#d0464f" stroke-width="2.4" stroke-linecap="round" fill="none"/>
<g class="lv-sway"><path d="M172 136 q-6 8 0 14 q6 6 0 14" fill="none" stroke="#d0464f" stroke-width="2.4" stroke-linecap="round"/>
<path d="M166 148 l6 2 l-6 3 Z M166 160 l6 2 l-6 3 Z" fill="#3b7fc4"/></g>`,
  },
  { id: "neck-none", slot: "neck", name: { fa: "بدون شال", ps: "بې شاله" }, svg: "" },
];

export const accessoryById = (id: string) => ACCESSORIES.find((a) => a.id === id);

/** The accessory drawn in each slot for a list of ids: last one per slot wins, and the teal scarf by default. */
export function outfit(ids: readonly string[] = []): Partial<Record<Slot, Accessory>> {
  const out: Partial<Record<Slot, Accessory>> = { neck: accessoryById("scarf-teal") };
  for (const id of ids) { const a = accessoryById(id); if (a) out[a.slot] = a; }
  return out;
}
