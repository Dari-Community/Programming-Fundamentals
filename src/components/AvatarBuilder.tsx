import { useState } from "react";
import { Avatar, COUNTS, PALETTE, randomAvatar, type AvatarConfig } from "./Avatar";
import { useT, Art } from "./ui";
import { sfx } from "../lib/sound";
import { fd } from "../lib/text";
import { useStore } from "../store";
import { ownedAccessories } from "../lib/shop";

type Part = keyof AvatarConfig;

export function AvatarBuilder({ value, onChange }: { value: AvatarConfig; onChange(a: AvatarConfig): void }) {
  const t = useT();
  const [tab, setTab] = useState<Part>("skin");
  const owned = useStore((s) => s.owned);
  const accs = ownedAccessories(owned ?? []);
  // Accessories come from the gem shop; the tab shows only once the learner owns one.
  const parts: Part[] = ["skin", "hair", "hairColor", "head", "headColor", "eyes", "mouth", "glasses", "shirt", "bg", ...(accs.length > 1 ? ["acc" as const] : [])];
  const set = (k: Part, v: number) => { sfx.select(); onChange({ ...value, [k]: v }); };
  const colors = (PALETTE as Record<string, string[]>)[tab];
  const names: Partial<Record<Part, string[]>> = { hair: t.hairNames, head: t.headNames, eyes: t.eyeNames, mouth: t.mouthNames, glasses: t.glassesNames, acc: t.accNames };
  const choices = tab === "acc" ? accs : Array.from({ length: COUNTS[tab as keyof typeof COUNTS] ?? 0 }, (_, i) => i);
  return (
    <div className="builder">
      <div className="builder-preview">
        <Avatar a={value} size={150} />
        <button type="button" className="btn ghost small" onClick={() => { sfx.select(); onChange({ ...randomAvatar(), acc: value.acc }); }}><Art name="dice" className="art-lead" />{t.randomize}</button>
      </div>
      <div className="builder-tabs" role="tablist">
        {parts.map((p) => <button key={p} type="button" role="tab" aria-selected={tab === p} className={tab === p ? "active" : ""} onClick={() => setTab(p)}>{t.avatarParts[p]}</button>)}
      </div>
      <div className="builder-options">
        {colors
          ? colors.map((c, i) => <button key={c} type="button" aria-label={`${t.avatarParts[tab]} ${fd(i + 1)}`} aria-pressed={value[tab] === i} className={`swatch ${value[tab] === i ? "selected" : ""}`} style={{ background: c }} onClick={() => set(tab, i)} />)
          : choices.map((i) => (
            <button key={i} type="button" aria-pressed={(value[tab] ?? 0) === i} aria-label={names[tab]?.[i] ?? `${t.avatarParts[tab]} ${fd(i + 1)}`} className={`part-opt ${(value[tab] ?? 0) === i ? "selected" : ""}`} onClick={() => set(tab, i)}>
              <Avatar a={{ ...value, [tab]: i }} size={58} /><small>{names[tab]?.[i]}</small>
            </button>
          ))}
      </div>
    </div>
  );
}
