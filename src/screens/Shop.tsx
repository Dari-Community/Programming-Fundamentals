// The shop: gems buy streak shields, energy refills, Barfi's outfits, character accessories, and profile frames and
// badges (themes unlock by level). Outfits can be tried on Barfi before buying.
// "Buy" (100 gems, Barfi Super) uses real money through HesabPay and only appears when the server has checkout set up.
import { useEffect, useRef, useState } from "react";
import { useStore, gemsOf, gemBalance, energyRefillsOf, avatarOf, plusOf, type Paid } from "../store";
import { Icon, useT, Art } from "../components/ui";
import { CountUp } from "../components/motion";
import { Avatar, DEFAULT_AVATAR } from "../components/Avatar";
import { SHOP, MAX_FREEZES, MAX_ENERGY_REFILLS, buyProblem, itemById, outfitAccessories, wearOutfit, type ShopItem, type ItemKind, type Theme, type Frame, type Badge } from "../lib/shop";
import { newPurchaseId } from "../lib/wallet";
import { burst } from "../lib/fx";
import { sfx } from "../lib/sound";
import { haptic } from "../lib/haptics";
import { fd } from "../lib/text";
import { checkPayConfigured, refreshEntitlements, startCheckout, usePay, PAY_PRICES, type CheckoutProblem, type PayProduct } from "../lib/pay";
import { useShopText } from "../i18n/shop";
import { BarfiPreview } from "../components/BarfiPreview";
import { AvatarDecor, ShopThumb } from "../components/ShopArt";
import "../shop.css";

type GroupKey = "power" | "outfits" | "decor" | "accessories";
const GROUPS: { key: GroupKey; kinds: ItemKind[] }[] = [
  { key: "power", kinds: ["freeze", "energy"] }, { key: "outfits", kinds: ["outfit"] }, { key: "decor", kinds: ["frame", "badge"] }, { key: "accessories", kinds: ["accessory"] },
];
type Note = { ok: boolean; text: string };

/** An item's name and description, from the app's texts or the shop's newer texts. */
function useItemText() {
  const t = useT(), x = useShopText();
  return (id: string): [string, string] => ((t.items as Record<string, readonly string[]>)[id] as [string, string] | undefined) ?? x.items[id] ?? [id, ""];
}

export default function Shop({ onBack }: { onBack(): void }) {
  const t = useT(), x = useShopText(), s = useStore();
  const [note, setNote] = useState<Note | null>(null);
  const [trying, setTrying] = useState<string | null>(null);
  const [tryingDecor, setTryingDecor] = useState<string | null>(null);
  const wallet = { gems: gemsOf(s), freezes: s.freezes, energyRefills: energyRefillsOf(s), owned: s.owned ?? [] };
  const avatar = avatarOf(s);
  const itemText = useItemText();
  // The outfit shown in the preview: what Barfi wears, with the item being tried on in its slot.
  const owned = s.owned ?? [];
  const shown = trying ? wearOutfit(s.outfit ?? [], trying, [...owned, trying], true) : (s.outfit ?? []);
  const decor = tryingDecor ? itemById(tryingDecor) : undefined;
  const frame = decor?.kind === "frame" ? String(decor.value) : s.equipped?.frame ?? "none";
  const badge = decor?.kind === "badge" ? String(decor.value) : s.equipped?.badge ?? "none";
  const shownNames = shown.map((id) => itemText(id)[0]).join("، ");
  const card = (it: ShopItem, onTry?: () => void, tried = false) => (
    <ShopCard key={it.id} it={it} problem={buyProblem(wallet, it.id)} onNote={setNote} onTry={onTry} tried={tried} />
  );
  return (
    <>
      <button className="link-btn back-link" onClick={onBack}>‹ {t.profile}</button>
      <div className="shop-head">
        <div><h1 className="page-title">{t.shop}</h1><p className="page-sub">{t.shopSub}</p></div>
        <span className="gem-wallet" aria-label={`${fd(wallet.gems)} ${t.gems}`}><Icon name="gem" /><CountUp value={wallet.gems} /></span>
      </div>
      <p className="hint-line">{t.shopEarn}</p>
      {gemBalance(s) < 0 && <p className="hint-line shop-debt">{x.debt}</p>}
      {note && <p className={`backup-note ${note.ok ? "ok" : "bad"}`} role="status">{note.text}</p>}
      <BuySection />
      {GROUPS.map((g) => (
        <section key={g.key} className={`shop-group group-${g.key}`} aria-labelledby={`shop-${g.key}`}>
          <h2 className="section-title" id={`shop-${g.key}`}>{g.key === "accessories" ? t.shopGroups.accessories : x.groups[g.key]}</h2>
          {g.key === "outfits" && (
            <div className="shop-stage">
              <BarfiPreview accessories={outfitAccessories(shown)} items={shown} size={132} state={trying ? "correct" : "wave"}
                label={shown.length ? x.previewOf(shownNames) : x.preview} />
              <div className="stage-text"><strong>{trying ? `${x.tryingOn}: ${itemText(trying)[0]}` : x.preview}</strong><small>{x.outfitsHint}</small></div>
            </div>
          )}
          {g.key === "decor" && (
            <div className="shop-stage">
              <span className={`decor-preview avatar-edit frame-${frame}`}><Avatar a={avatar} size={96} /><AvatarDecor frame={frame} badge={badge} size={96} /></span>
              <div className="stage-text"><strong>{tryingDecor ? `${x.tryingOn}: ${itemText(tryingDecor)[0]}` : x.preview}</strong><small>{x.decorHint}</small></div>
            </div>
          )}
          {g.key === "accessories" && <div className="shop-preview"><Avatar a={avatar} size={96} /></div>}
          <div className="shop-grid">{SHOP.filter((it) => g.kinds.includes(it.kind)).map((it) =>
            g.key === "outfits" ? card(it, () => setTrying(trying === it.id ? null : it.id), trying === it.id)
            : g.key === "decor" ? card(it, () => setTryingDecor(tryingDecor === it.id ? null : it.id), tryingDecor === it.id)
            : card(it))}</div>
        </section>
      ))}
    </>
  );
}

function ShopCard({ it, problem, onNote, onTry, tried }: { it: ShopItem; problem: ReturnType<typeof buyProblem>; onNote(n: Note): void; onTry?(): void; tried?: boolean }) {
  const t = useT(), x = useShopText(), s = useStore();
  const ref = useRef<HTMLDivElement>(null);
  // One purchase id per intended purchase: a double tap sends the same id, and the store charges it once.
  const pid = useRef(newPurchaseId());
  const [name, desc] = useItemText()(it.id);
  const owned = problem === "owned";
  const stock = it.kind === "freeze" ? `${fd(s.freezes)}/${fd(MAX_FREEZES)}` : it.kind === "energy" ? `${fd(energyRefillsOf(s))}/${fd(MAX_ENERGY_REFILLS)}` : null;
  const single = itemById("freeze")!.price;
  const saving = it.kind === "freeze" && (it.qty ?? 1) > 1 ? Math.round((1 - it.price / (single * (it.qty ?? 1))) * 100) : 0;
  const equipped = (it.kind === "theme" && s.equipped?.theme === it.value) || (it.kind === "frame" && s.equipped?.frame === it.value)
    || (it.kind === "badge" && s.equipped?.badge === it.value) || (it.kind === "outfit" && (s.outfit ?? []).includes(it.id))
    || (it.kind === "accessory" && (s.profile?.avatar?.acc ?? 0) === it.value);
  const buy = () => {
    const p = s.buy(it.id, pid.current);
    if (p) { onNote({ ok: false, text: t.buyProblems[p] }); sfx.wrong(); return; }
    pid.current = newPurchaseId();
    sfx.claim(); haptic.celebrate(); burst(ref.current, 1.2);
    onNote({ ok: true, text: `${name} · ${t.bought}` });
  };
  const toggle = () => {
    if (it.kind === "theme") s.equip({ theme: (equipped ? "barfi" : it.value) as Theme });
    if (it.kind === "frame") s.equip({ frame: (equipped ? "none" : it.value) as Frame });
    if (it.kind === "badge") s.equip({ badge: (equipped ? "none" : it.value) as Badge });
    if (it.kind === "outfit") s.wear(it.id, !equipped);
    if (it.kind === "accessory") s.setAvatar({ ...(s.profile?.avatar ?? DEFAULT_AVATAR), acc: equipped ? 0 : (it.value as number) });
  };
  const wearable = it.kind === "accessory" || it.kind === "outfit";
  const custom = it.kind === "outfit" || it.kind === "badge" || it.id === "frame-kabul" || it.id === "frame-rug";
  return (
    <div ref={ref} className={`card shop-item ${owned ? "owned" : ""} ${equipped ? "equipped" : ""} ${tried ? "tried" : ""} kind-${it.kind}`}>
      {onTry
        ? <button type="button" className="shop-ic shop-try" onClick={onTry} aria-pressed={!!tried} aria-label={`${x.tryOn}: ${name}`}>{custom ? <ShopThumb id={it.id} size={42} /> : <Art name={it.icon} />}</button>
        : <span className={`shop-ic ${it.kind === "theme" ? `th-${it.value}` : ""}`} aria-hidden="true"><Art name={it.icon} />{(it.qty ?? 1) > 1 && <b className="qty">×{fd(it.qty!)}</b>}</span>}
      <div className="shop-text"><strong>{name}{saving > 0 && <span className="save-chip">{x.save(fd(saving))}</span>}</strong><small>{desc}</small>
        {stock && <small className="stock">{t.inStock(stock)}</small>}</div>
      {owned
        ? <button className={`btn small ${equipped ? "ghost" : "primary"}`} onClick={toggle} aria-pressed={equipped}>{equipped ? (wearable ? t.takeOff : t.equipped) : wearable ? t.wear : t.equip}</button>
        : <button className="btn small primary buy-btn" disabled={problem === "full"} onClick={buy} aria-label={`${t.buy} ${name}, ${fd(it.price)} ${t.gems}`}>
            <Icon name="gem" />{fd(it.price)}
          </button>}
    </div>
  );
}


/** Real-money products. Hidden unless the server says checkout is configured, so no button can lead nowhere. */
function BuySection() {
  const t = useT(), lang = useStore((s) => s.language) ?? "fa";
  const paid = useStore((s) => s.paid) as Paid | undefined;
  const plus = useStore((s) => plusOf(s));
  const { configured, sandbox, busy, returned } = usePay();
  const [problem, setProblem] = useState<CheckoutProblem | null>(null);
  useEffect(() => { void checkPayConfigured().then((ok) => { if (ok) void refreshEntitlements(); }); }, []);
  if (configured !== true) return null;
  const buy = async (p: PayProduct) => { setProblem(null); const x = await startCheckout(p); if (x) setProblem(x); };
  const until = paid?.plusUntil ? new Date(paid.plusUntil).toLocaleDateString(lang === "ps" ? "ps-AF" : "fa-AF", { year: "numeric", month: "long", day: "numeric" }) : "";
  const status = returned && (returned.status === "checking" ? t.payChecking : returned.status === "paid" ? t.payPaid : returned.status === "pending" ? t.payPending : t.payFailed);
  return (
    <section className="buy-section" aria-labelledby="buy-title">
      <h2 className="section-title" id="buy-title">{t.shopBuy}</h2>
      {status && <p className={`backup-note ${returned!.status === "paid" ? "ok" : returned!.status === "failed" ? "bad" : ""}`} role="status">{status}</p>}
      {problem && <p className="backup-note bad" role="status">{t.payProblems[problem]}</p>}
      <div className="shop-grid buy-grid">
        <div className={`card shop-item buy-item plus-item ${plus ? "equipped" : ""}`}>
          <span className="shop-ic plus-ic" aria-hidden="true"><Icon name="bolt" /></span>
          <div className="shop-text"><strong>{t.plusName} · {t.plusUnlimited}</strong><small>{t.plusDesc}</small>
            {plus && until && <small className="stock">{t.plusActiveUntil(until)}</small>}</div>
          <button className="btn small primary buy-btn money" disabled={busy !== null} onClick={() => void buy("plus30")}
            aria-label={`${t.buy} ${t.plusName}, ${t.afn(fd(PAY_PRICES.plus30))} ${t.perMonth}`}>{t.afn(fd(PAY_PRICES.plus30))}<small>/{t.perMonth}</small></button>
        </div>
        <div className="card shop-item buy-item">
          <span className="shop-ic" aria-hidden="true"><Icon name="gem" /></span>
          <div className="shop-text"><strong>{t.buyGemsName}</strong><small>{t.buyGemsDesc}</small></div>
          <button className="btn small primary buy-btn money" disabled={busy !== null} onClick={() => void buy("gems100")}
            aria-label={`${t.buy} ${t.buyGemsName}, ${t.afn(fd(PAY_PRICES.gems100))}`}>{t.afn(fd(PAY_PRICES.gems100))}</button>
        </div>
      </div>
      <p className="hint-line pay-note"><Icon name="lock" /> {t.payWith}{sandbox ? ` · ${t.paySandbox}` : ""}</p>
    </section>
  );
}
