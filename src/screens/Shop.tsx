// The gem shop: streak shields, heart refills, themes, character accessories and profile frames. No real money.
import { useRef, useState } from "react";
import { useStore, gemsOf, heartRefillsOf, avatarOf } from "../store";
import { Icon, useT } from "../components/ui";
import { CountUp } from "../components/motion";
import { Avatar, DEFAULT_AVATAR } from "../components/Avatar";
import { SHOP, MAX_FREEZES, MAX_HEART_REFILLS, buyProblem, type ShopItem, type ItemKind, type Theme, type Frame } from "../lib/shop";
import { burst } from "../lib/fx";
import { sfx } from "../lib/sound";
import { haptic } from "../lib/haptics";
import { fd } from "../lib/text";

const GROUPS: { key: "power" | "themes" | "accessories" | "frames"; kinds: ItemKind[] }[] = [
  { key: "power", kinds: ["freeze", "hearts"] }, { key: "themes", kinds: ["theme"] }, { key: "accessories", kinds: ["accessory"] }, { key: "frames", kinds: ["frame"] },
];

export default function Shop({ onBack }: { onBack(): void }) {
  const t = useT(), s = useStore();
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const wallet = { gems: gemsOf(s), freezes: s.freezes, heartRefills: heartRefillsOf(s), owned: s.owned ?? [] };
  const avatar = avatarOf(s);
  const item = (it: ShopItem) => <ShopCard key={it.id} it={it} problem={buyProblem(wallet, it.id)} onNote={setNote} />;
  return (
    <>
      <button className="link-btn back-link" onClick={onBack}>‹ {t.profile}</button>
      <div className="shop-head">
        <div><h1 className="page-title">{t.shop}</h1><p className="page-sub">{t.shopSub}</p></div>
        <span className="gem-wallet"><Icon name="gem" /><CountUp value={wallet.gems} /></span>
      </div>
      <p className="hint-line">{t.shopEarn}</p>
      {note && <p className={`backup-note ${note.ok ? "ok" : "bad"}`} role="status">{note.text}</p>}
      {GROUPS.map((g) => (
        <section key={g.key}>
          <h2 className="section-title">{t.shopGroups[g.key]}</h2>
          {g.key === "accessories" && <div className="shop-preview"><Avatar a={avatar} size={96} /></div>}
          <div className="shop-grid">{SHOP.filter((it) => g.kinds.includes(it.kind)).map(item)}</div>
        </section>
      ))}
    </>
  );
}

function ShopCard({ it, problem, onNote }: { it: ShopItem; problem: ReturnType<typeof buyProblem>; onNote(n: { ok: boolean; text: string }): void }) {
  const t = useT(), s = useStore();
  const ref = useRef<HTMLDivElement>(null);
  const [name, desc] = t.items[it.id as keyof typeof t.items];
  const owned = problem === "owned";
  const stock = it.kind === "freeze" ? `${fd(s.freezes)}/${fd(MAX_FREEZES)}` : it.kind === "hearts" ? `${fd(heartRefillsOf(s))}/${fd(MAX_HEART_REFILLS)}` : null;
  const equipped = (it.kind === "theme" && s.equipped?.theme === it.value) || (it.kind === "frame" && s.equipped?.frame === it.value) || (it.kind === "accessory" && (s.profile?.avatar?.acc ?? 0) === it.value);
  const buy = () => {
    const p = s.buy(it.id);
    if (p) { onNote({ ok: false, text: t.buyProblems[p] }); sfx.wrong(); return; }
    sfx.claim(); haptic.celebrate(); burst(ref.current, 1.2);
    onNote({ ok: true, text: `${it.icon} ${name} · ${t.bought}` });
  };
  const toggle = () => {
    if (it.kind === "theme") s.equip({ theme: (equipped ? "barfi" : it.value) as Theme });
    if (it.kind === "frame") s.equip({ frame: (equipped ? "none" : it.value) as Frame });
    if (it.kind === "accessory") s.setAvatar({ ...(s.profile?.avatar ?? DEFAULT_AVATAR), acc: equipped ? 0 : (it.value as number) });
  };
  return (
    <div ref={ref} className={`card shop-item ${owned ? "owned" : ""} ${equipped ? "equipped" : ""} kind-${it.kind}`}>
      <span className={`shop-ic ${it.kind === "theme" ? `th-${it.value}` : ""}`} aria-hidden="true">{it.icon}</span>
      <div className="shop-text"><strong>{name}</strong><small>{desc}</small>{stock && <small className="stock">{t.inStock(stock)}</small>}</div>
      {owned
        ? <button className={`btn small ${equipped ? "ghost" : "primary"}`} onClick={toggle}>{equipped ? (it.kind === "accessory" ? t.takeOff : t.equipped) : it.kind === "accessory" ? t.wear : t.equip}</button>
        : <button className="btn small primary buy-btn" disabled={problem === "full"} onClick={buy} aria-label={`${t.buy} ${name}, ${fd(it.price)} ${t.gems}`}>
            <Icon name="gem" />{fd(it.price)}
          </button>}
    </div>
  );
}

