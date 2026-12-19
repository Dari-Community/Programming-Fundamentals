// Gem spending as a purchase ledger, so a purchase made offline syncs safely.
//
// Every purchase is one entry with its own id. Two copies of the progress merge by uniting their entries by id,
// so a purchase is counted exactly once whichever device made it and however often it syncs:
//   - the same purchase retried (double tap, a sync that runs twice) is one entry: charged once;
//   - two devices buying different things offline keep both entries: both are charged (a "max" of two spent
//     totals would have charged only the larger one and handed out the other item for free);
//   - two devices buying the same one-off item (an outfit, a frame) offline: only the first entry is charged.
// The old `gems.spent` total stays as it was (purchases from before the ledger, and older app versions); the
// ledger is added on top of it. Pure: the store and the merge both use it.

export interface Purchase {
  /** Unique per purchase (the device makes it); the same id is the same purchase. */
  id: string;
  /** Shop item id. */
  item: string;
  /** Units bought (streak shields come in 1 or 3). */
  qty: number;
  /** Gems paid, fixed at purchase time. */
  price: number;
  /** When it was bought (ms since 1970). Orders entries; never trusted for anything else. */
  at: number;
}

/** Entries kept at most (a learner buys a few things a month; this is decades of shopping). */
export const MAX_LEDGER = 3000;

const byTime = (a: Purchase, b: Purchase) => a.at - b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** Both ledgers united by purchase id, oldest first. */
export function mergeLedgers(a: readonly Purchase[] = [], b: readonly Purchase[] = []): Purchase[] {
  const out = new Map<string, Purchase>();
  for (const p of [...a, ...b]) if (!out.has(p.id)) out.set(p.id, p);
  return [...out.values()].sort(byTime).slice(-MAX_LEDGER);
}

/**
 * The entries that count: every consumable purchase, and only the first purchase of each one-off item
 * (`isUnique`). A second copy of a one-off item bought on another device offline is not charged.
 */
export function chargedPurchases(ledger: readonly Purchase[], isUnique: (item: string) => boolean): Purchase[] {
  const seen = new Set<string>();
  return [...ledger].sort(byTime).filter((p) => {
    if (!isUnique(p.item)) return true;
    if (seen.has(p.item)) return false;
    seen.add(p.item);
    return true;
  });
}

/** Gems the ledger spent. */
export const ledgerSpent = (ledger: readonly Purchase[], isUnique: (item: string) => boolean) =>
  chargedPurchases(ledger, isUnique).reduce((n, p) => n + Math.max(0, p.price), 0);

/** A purchase id: random, so two devices never make the same one. */
export function newPurchaseId(): string {
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  return `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Streak shields bought in the ledger that a copy's `freezes` value does not include yet. Each copy lists the shield
 * purchases already added to its `freezes` (`applied`); merging adds the rest once, so a shield bought on one
 * device is never lost when the streak (and with it `freezes`) is taken from the other device's copy.
 */
export function unappliedShields(ledger: readonly Purchase[], applied: readonly string[], isShield: (item: string) => boolean): { units: number; ids: string[] } {
  const done = new Set(applied);
  const fresh = ledger.filter((p) => isShield(p.item) && !done.has(p.id));
  return { units: fresh.reduce((n, p) => n + Math.max(0, p.qty), 0), ids: fresh.map((p) => p.id) };
}
