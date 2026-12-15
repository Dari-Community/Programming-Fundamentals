import { describe, expect, it, vi } from "vitest";
import { PRODUCTS, appUrlFrom, bearer, extendPlus, handleWebhook, parseWebhook, payConfig, serviceHeaders, sessionBody, type FulfillResult, type WebhookDeps } from "./pay";

const ORDER = "00000000-0000-4000-8000-000000000001";
const success = (over: Record<string, unknown> = {}) => ({
  status_code: 10, success: true, message: "Operation successful", transaction_id: "0328379001707719668", user_id: ORDER,
  amount: 60, signature: "sig", timestamp: "1707719607", items: [{ id: "gems100", name: "Barfi: 100 gems", price: 60 }], ...over,
});

/** An in-memory copy of the database contract of public.fulfill_purchase (supabase/migrations/0003_payments.sql). */
function fakeDb() {
  const purchases = new Map<string, { product: keyof typeof PRODUCTS; price: number; status: string; tx?: string }>();
  const ent = { gems: 0, plusUntil: null as number | null };
  purchases.set(ORDER, { product: "gems100", price: 60, status: "pending" });
  const deps: WebhookDeps = {
    verify: vi.fn(async (sig: string) => sig === "sig"),
    fulfill: vi.fn(async (id: string, tx: string, amount: number | null): Promise<FulfillResult> => {
      if ([...purchases.values()].some((p) => p.tx === tx)) return "duplicate";
      const p = purchases.get(id);
      if (!p) return "not_found";
      if (p.status === "paid") return "duplicate";
      if (amount === null || amount < p.price) { p.status = "review"; p.tx = tx; return "mismatch"; }
      p.status = "paid"; p.tx = tx;
      ent.gems += PRODUCTS[p.product].gems;
      if (PRODUCTS[p.product].plusDays) ent.plusUntil = extendPlus(ent.plusUntil, 0, PRODUCTS[p.product].plusDays);
      return "fulfilled";
    }),
    markFailed: vi.fn(async (id: string) => { const p = purchases.get(id); if (p && p.status === "pending") p.status = "failed"; }),
  };
  return { purchases, ent, deps };
}

describe("HesabPay configuration", () => {
  it("is configured only with every key, and defaults to sandbox", () => {
    expect(payConfig({}).configured).toBe(false);
    expect(payConfig({ HESABPAY_API_KEY: "k" }).configured).toBe(false);
    const c = payConfig({ HESABPAY_API_KEY: "k", SUPABASE_SERVICE_ROLE_KEY: "s" });
    expect(c.configured).toBe(true);
    expect(c.sandbox).toBe(true);
    expect(c.hesabBase).toBe("https://api-sandbox.hesab.com");
    expect(payConfig({ HESABPAY_ENV: "production" }).hesabBase).toBe("https://api.hesab.com");
  });
  it("builds the session body from our own prices, with the order id as user_id", () => {
    const b = sessionBody(PRODUCTS.plus30, ORDER, "a@b.c", "https://barfiaf.vercel.app");
    expect(b.items).toEqual([{ id: "plus30", name: PRODUCTS.plus30.name, price: 50 }]);
    expect(b.user_id).toBe(ORDER);
    expect(b.redirect_success_url).toBe(`https://barfiaf.vercel.app/?pay=success&order=${ORDER}`);
    expect(PRODUCTS.gems100.price).toBe(60);
    expect(PRODUCTS.gems100.gems).toBe(100);
  });
  it("reads tokens and hosts safely", () => {
    expect(bearer("Bearer abc.def")).toBe("abc.def");
    expect(bearer("Basic x")).toBe("");
    expect(appUrlFrom(payConfig({}), { host: "barfiaf.vercel.app" })).toBe("https://barfiaf.vercel.app");
    expect(appUrlFrom(payConfig({}), { host: "evil.com/<x>" })).toBe("");
    expect(appUrlFrom(payConfig({ APP_URL: "https://barfi.af/" }), { host: "x" })).toBe("https://barfi.af");
    expect(serviceHeaders("sb_secret_x").authorization).toBeUndefined();
    expect(serviceHeaders("eyJabc").authorization).toBe("Bearer eyJabc");
  });
});

describe("HesabPay webhooks", () => {
  it("parses the documented event shapes", () => {
    expect(parseWebhook({ type: "webhook.validation", test: true, signature: "s", timestamp: "1" }).kind).toBe("validation");
    expect(parseWebhook(success()).kind).toBe("success");
    expect(parseWebhook(JSON.stringify(success())).kind).toBe("success");
    expect(parseWebhook({ success: false, status: "failed", user_id: ORDER, transaction_id: null, signature: "s", timestamp: "1" }).kind).toBe("failure");
    expect(parseWebhook(success({ signature: "" }))).toEqual({ kind: "invalid", reason: "unsigned" });
    expect(parseWebhook(success({ transaction_id: null }))).toEqual({ kind: "invalid", reason: "no-transaction" });
    expect(parseWebhook(success({ user_id: "x" }))).toEqual({ kind: "invalid", reason: "no-order" });
    expect(parseWebhook("{nope").kind).toBe("invalid");
  });

  it("changes nothing unless HesabPay verifies the signature", async () => {
    const { deps, ent } = fakeDb();
    const out = await handleWebhook(success({ signature: "forged" }), deps);
    expect(out.status).toBe(401);
    expect(deps.fulfill).not.toHaveBeenCalled();
    expect(ent.gems).toBe(0);
  });

  it("asks HesabPay again later when verification is unavailable", async () => {
    const { deps } = fakeDb();
    deps.verify = async () => { throw new Error("down"); };
    expect((await handleWebhook(success(), deps)).status).toBe(503);
  });

  it("acknowledges the portal's validation test without touching orders", async () => {
    const { deps } = fakeDb();
    const out = await handleWebhook({ type: "webhook.validation", validation_id: "v", test: true, signature: "sig", timestamp: "1" }, deps);
    expect(out).toEqual({ status: 200, body: { success: true } });
    expect(deps.fulfill).not.toHaveBeenCalled();
  });

  it("credits a payment once, however many times HesabPay retries it", async () => {
    const { deps, ent, purchases } = fakeDb();
    const first = await handleWebhook(success(), deps);
    expect(first).toEqual({ status: 200, body: { success: true, result: "fulfilled" } });
    for (let i = 0; i < 5; i++) {
      const retry = await handleWebhook(success({ timestamp: String(1707719607 + i) }), deps); // fresh timestamp each retry
      expect(retry).toEqual({ status: 200, body: { success: true, result: "duplicate" } });
    }
    expect(ent.gems).toBe(100);
    expect(purchases.get(ORDER)!.status).toBe("paid");
  });

  it("grants nothing when the paid amount is below the price", async () => {
    const { deps, ent } = fakeDb();
    const out = await handleWebhook(success({ amount: 1 }), deps);
    expect(out.body.result).toBe("mismatch");
    expect(ent.gems).toBe(0);
  });

  it("a failure event never downgrades a paid purchase", async () => {
    const { deps, purchases } = fakeDb();
    await handleWebhook(success(), deps);
    const fail = { success: false, status: "failed", reason: "payment_declined", user_id: ORDER, transaction_id: null, signature: "sig", timestamp: "2" };
    expect((await handleWebhook(fail, deps)).status).toBe(200);
    expect(purchases.get(ORDER)!.status).toBe("paid");
  });

  it("Plus lasts 30 days from now, or extends a running period", () => {
    const day = 24 * 60 * 60 * 1000;
    expect(extendPlus(null, 0, 30)).toBe(30 * day);
    expect(extendPlus(5 * day, 10 * day, 30)).toBe(40 * day); // expired: from now
    expect(extendPlus(20 * day, 10 * day, 30)).toBe(50 * day); // running: added on top
  });
});
