// The shop: gems buy streak shields, energy refills, themes, character accessories and profile frames.
// "Buy" (100 gems, Barfi Super) uses real money through HesabPay and only appears when the server has checkout set up.
import { useEffect, useRef, useState } from "react";
import { useStore, gemsOf, energyRefillsOf, avatarOf, plusOf, type Paid } from "../store";
import { Icon, useT, Art } from "../components/ui";
import { CountUp } from "../components/motion";
import { Avatar, DEFAULT_AVATAR } from "../components/Avatar";
import { SHOP, MAX_FREEZES, MAX_ENERGY_REFILLS, buyProblem, type ShopItem, type ItemKind, type Theme, type Frame } from "../lib/shop";
import { burst } from "../lib/fx";
import { sfx } from "../lib/sound";
import { haptic } from "../lib/haptics";
import { fd } from "../lib/text";
import { checkPayConfigured, refreshEntitlements, startCheckout, usePay, PAY_PRICES, type CheckoutProblem, type PayProduct } from "../lib/pay";

const GROUPS: { key: "power" | "themes" | "accessories" | "frames"; kinds: ItemKind[] }[] = [
  { key: "power", kinds: ["freeze", "energy"] }, { key: "themes", kinds: ["theme"] }, { key: "accessories", kinds: ["accessory"] }, { key: "frames", kinds: ["frame"] },
];

export default function Shop({ onBack }: { onBack(): void }) {
  const t = useT(), s = useStore();
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const wallet = { gems: gemsOf(s), freezes: s.freezes, energyRefills: energyRefillsOf(s), owned: s.owned ?? [] };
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
      <BuySection />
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
  const stock = it.kind === "freeze" ? `${fd(s.freezes)}/${fd(MAX_FREEZES)}` : it.kind === "energy" ? `${fd(energyRefillsOf(s))}/${fd(MAX_ENERGY_REFILLS)}` : null;
  const equipped = (it.kind === "theme" && s.equipped?.theme === it.value) || (it.kind === "frame" && s.equipped?.frame === it.value) || (it.kind === "accessory" && (s.profile?.avatar?.acc ?? 0) === it.value);
  const buy = () => {
    const p = s.buy(it.id);
    if (p) { onNote({ ok: false, text: t.buyProblems[p] }); sfx.wrong(); return; }
    sfx.claim(); haptic.celebrate(); burst(ref.current, 1.2);
    onNote({ ok: true, text: `${name} · ${t.bought}` });
  };
  const toggle = () => {
    if (it.kind === "theme") s.equip({ theme: (equipped ? "barfi" : it.value) as Theme });
    if (it.kind === "frame") s.equip({ frame: (equipped ? "none" : it.value) as Frame });
    if (it.kind === "accessory") s.setAvatar({ ...(s.profile?.avatar ?? DEFAULT_AVATAR), acc: equipped ? 0 : (it.value as number) });
  };
  return (
    <div ref={ref} className={`card shop-item ${owned ? "owned" : ""} ${equipped ? "equipped" : ""} kind-${it.kind}`}>
      <span className={`shop-ic ${it.kind === "theme" ? `th-${it.value}` : ""}`} aria-hidden="true"><Art name={it.icon} /></span>
      <div className="shop-text"><strong>{name}</strong><small>{desc}</small>{stock && <small className="stock">{t.inStock(stock)}</small>}</div>
      {owned
        ? <button className={`btn small ${equipped ? "ghost" : "primary"}`} onClick={toggle}>{equipped ? (it.kind === "accessory" ? t.takeOff : t.equipped) : it.kind === "accessory" ? t.wear : t.equip}</button>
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
