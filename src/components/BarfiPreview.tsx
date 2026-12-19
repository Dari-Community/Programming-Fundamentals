// Barfi wearing an outfit, for the shop's try-on preview and the streak sheets.
//
// A thin adapter: when the animated mascot (src/mascot, `<Barfi state accessories />`) is part of the app, it is
// loaded on demand and used as is. Until then Barfi's picture is shown with a chip for each worn item, so the shop
// works today and dresses the real mascot as soon as it lands, with no change here.
import { useEffect, useState, type ComponentType } from "react";
import { mascotImg } from "./ui";
import { ShopThumb } from "./ShopArt";

export type BarfiState = "idle" | "wave" | "correct" | "streak" | "complete" | "think" | "sleepy";
type MascotProps = { state?: string; accessories?: readonly string[]; className?: string; label?: string };

// Present only when src/mascot/index.tsx exists; an empty object otherwise (Vite resolves this at build time).
const mascotModules = import.meta.glob<{ Barfi?: ComponentType<MascotProps> }>("../mascot/index.tsx");
let loaded: ComponentType<MascotProps> | null | undefined;
let loading: Promise<ComponentType<MascotProps> | null> | undefined;
function loadMascot(): Promise<ComponentType<MascotProps> | null> {
  if (loaded !== undefined) return Promise.resolve(loaded);
  const load = Object.values(mascotModules)[0];
  if (!load) { loaded = null; return Promise.resolve(null); }
  loading ??= load().then((m) => (loaded = m.Barfi ?? null), () => (loaded = null));
  return loading;
}
/** True when the animated mascot is part of this build. */
export const hasLiveMascot = () => Object.keys(mascotModules).length > 0;

/**
 * Barfi in `accessories` (mascot accessory ids, e.g. ["pakol", "scarf-red"]). `items` are the matching shop item
 * ids, used for the placeholder chips. `label` is read by screen readers.
 */
export function BarfiPreview({ accessories, items = [], state = "idle", size = 120, label, chips = true }: {
  accessories: readonly string[]; items?: readonly string[]; state?: BarfiState; size?: number; label?: string; chips?: boolean;
}) {
  const [Live, setLive] = useState<ComponentType<MascotProps> | null>(() => loaded ?? null);
  useEffect(() => { let on = true; void loadMascot().then((c) => { if (on) setLive(() => c); }); return () => { on = false; }; }, []);
  const img = state === "correct" || state === "streak" || state === "complete" ? "celebrate" : state === "think" ? "think" : "wave";
  return (
    <figure className="barfi-preview" role="img" aria-label={label} style={{ "--bp": `${size}px` } as React.CSSProperties}>
      {Live
        ? <span className="bp-live"><Live state={state} accessories={accessories} label={label} /></span>
        : <img className="bp-static" src={mascotImg(img)} alt="" width={size} height={size} />}
      {!Live && chips && items.length > 0 && (
        <figcaption className="bp-chips" aria-hidden="true">{items.map((id) => <span key={id} className="bp-chip"><ShopThumb id={id} size={22} /></span>)}</figcaption>
      )}
    </figure>
  );
}
