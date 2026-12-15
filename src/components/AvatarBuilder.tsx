import { useState } from "react";
import { Avatar, COUNTS, PALETTE, randomAvatar, type AvatarConfig } from "./Avatar";
import { useT } from "./ui";
import { sfx } from "../lib/sound";
import { fd } from "../lib/text";

type Part = keyof AvatarConfig;

export function AvatarBuilder({ value, onChange }: { value: AvatarConfig; onChange(a: AvatarConfig): void }) {
  const t = useT();
  const [tab, setTab] = useState<Part>("skin");
  const parts: Part[] = ["skin", "hair", "hairColor", "head", "headColor", "eyes", "mouth", "glasses", "shirt", "bg"];
  const set = (k: Part, v: number) => { sfx.select(); onChange({ ...value, [k]: v }); };
  const colors = (PALETTE as Record<string, string[]>)[tab];
  const names: Partial<Record<Part, string[]>> = { hair: t.hairNames, head: t.headNames, eyes: t.eyeNames, mouth: t.mouthNames, glasses: t.glassesNames };
  return (
    <div className="builder">
      <div className="builder-preview">
        <Avatar a={value} size={150} />
        <button type="button" className="btn ghost small" onClick={() => { sfx.select(); onChange(randomAvatar()); }}>{t.randomize}</button>
      </div>
      <div className="builder-tabs" role="tablist">
        {parts.map((p) => <button key={p} type="button" role="tab" aria-selected={tab === p} className={tab === p ? "active" : ""} onClick={() => setTab(p)}>{t.avatarParts[p]}</button>)}
      </div>
      <div className="builder-options">
        {colors
          ? colors.map((c, i) => <button key={c} type="button" aria-label={`${t.avatarParts[tab]} ${fd(i + 1)}`} aria-pressed={value[tab] === i} className={`swatch ${value[tab] === i ? "selected" : ""}`} style={{ background: c }} onClick={() => set(tab, i)} />)
          : Array.from({ length: COUNTS[tab as keyof typeof COUNTS] }, (_, i) => (
            <button key={i} type="button" aria-pressed={value[tab] === i} aria-label={names[tab]?.[i] ?? `${t.avatarParts[tab]} ${fd(i + 1)}`} className={`part-opt ${value[tab] === i ? "selected" : ""}`} onClick={() => set(tab, i)}>
              <Avatar a={{ ...value, [tab]: i }} size={58} /><small>{names[tab]?.[i]}</small>
            </button>
          ))}
      </div>
    </div>
  );
}
