// Shared, testable parts of Barfi's HesabPay checkout (api/pay/create.ts and api/pay/webhook.ts).
// Files in api/_lib are not deployed as functions (Vercel skips paths starting with "_").
//
// HesabPay docs: https://docs.hesab.com
//   create session  POST {base}/api/v1/payment/create-session   Authorization: API-KEY <key>
//   verify webhook  POST {base}/api/v1/hesab/webhooks/verify-signature { signature, timestamp }
// The browser return is never proof of payment; only a webhook verified by HesabPay credits anything.

export type ProductId = "gems100" | "plus30";
export interface Product { id: ProductId; name: string; price: number; gems: number; plusDays: number }

/** Prices in AFN. Change here and in supabase/migrations (fulfill_purchase) together. */
export const PRODUCTS: Record<ProductId, Product> = {
  gems100: { id: "gems100", name: "Barfi: 100 gems", price: 60, gems: 100, plusDays: 0 },
  plus30: { id: "plus30", name: "Barfi Super: unlimited energy for 30 days", price: 50, gems: 0, plusDays: 30 },
};
export const isProduct = (x: unknown): x is ProductId => x === "gems100" || x === "plus30";

/** Barfi's Supabase project (public, the same URL as .env.production); SUPABASE_URL overrides it. */
const DEFAULT_SUPABASE_URL = "https://nrtferunhimpklnshqtk.supabase.co";

export interface PayConfig {
  configured: boolean;
  sandbox: boolean;
  hesabBase: string;
  apiKey: string;
  supabaseUrl: string;
  serviceKey: string;
  appUrl: string;
}

type Env = Record<string, string | undefined>;

/** Read the server settings. Checkout is "configured" only when every secret it needs is present. */
export function payConfig(env: Env): PayConfig {
  const sandbox = (env.HESABPAY_ENV ?? "sandbox").trim().toLowerCase() !== "production";
  const apiKey = (env.HESABPAY_API_KEY ?? "").trim();
  const serviceKey = (env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
  const supabaseUrl = (env.SUPABASE_URL || env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL).trim().replace(/\/+$/, "");
  return {
    configured: !!(apiKey && serviceKey && supabaseUrl),
    sandbox,
    hesabBase: sandbox ? "https://api-sandbox.hesab.com" : "https://api.hesab.com",
    apiKey, serviceKey, supabaseUrl,
    appUrl: (env.APP_URL ?? "").trim().replace(/\/+$/, ""),
  };
}

/** Headers for Supabase with the service role key (legacy JWT keys and new sb_secret_ keys both work). */
export function serviceHeaders(key: string): Record<string, string> {
  const h: Record<string, string> = { apikey: key, "content-type": "application/json" };
  if (key.startsWith("eyJ")) h.authorization = `Bearer ${key}`;
  return h;
}

/** The body HesabPay's create-session expects. `orderId` (our purchase id) travels as user_id and comes back in the webhook. */
export function sessionBody(p: Product, orderId: string, email: string, appUrl: string) {
  return {
    email: email || undefined,
    user_id: orderId,
    items: [{ id: p.id, name: p.name, price: p.price }],
    redirect_success_url: `${appUrl}/?pay=success&order=${encodeURIComponent(orderId)}`,
    redirect_failure_url: `${appUrl}/?pay=failure&order=${encodeURIComponent(orderId)}`,
  };
}

/** Where to send the learner back: APP_URL when set, otherwise this deployment's own https address. */
export function appUrlFrom(cfg: PayConfig, headers: Record<string, string | string[] | undefined>): string {
  if (cfg.appUrl) return cfg.appUrl;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v ?? "").split(",")[0].trim();
  const host = one(headers["x-forwarded-host"]) || one(headers.host);
  if (!host || !/^[a-z0-9.-]+(:\d+)?$/i.test(host)) return "";
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  return `${local ? "http" : "https"}://${host}`;
}

/** The Bearer token from an Authorization header, or "". */
export function bearer(h: string | string[] | undefined): string {
  const v = Array.isArray(h) ? h[0] : h ?? "";
  const m = /^Bearer\s+(\S+)$/i.exec(v.trim());
  return m ? m[1] : "";
}

// ---------- webhooks ----------

export type WebhookEvent =
  | { kind: "validation"; signature: string; timestamp: string }
  | { kind: "success"; signature: string; timestamp: string; orderId: string; transactionId: string; amount: number | null; items: { id: string; price: number }[] }
  | { kind: "failure"; signature: string; timestamp: string; orderId: string }
  | { kind: "invalid"; reason: string };

const str = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" && Number.isFinite(v) ? String(v) : "");
const num = (v: unknown) => { const n = typeof v === "string" ? Number(v) : v; return typeof n === "number" && Number.isFinite(n) ? n : null; };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Read a webhook body into one of the event kinds HesabPay documents. Unknown shapes are "invalid". */
export function parseWebhook(raw: unknown): WebhookEvent {
  let b = raw;
  if (typeof b === "string") { try { b = JSON.parse(b); } catch { return { kind: "invalid", reason: "json" }; } }
  if (!b || typeof b !== "object") return { kind: "invalid", reason: "body" };
  const o = b as Record<string, unknown>;
  const signature = str(o.signature), timestamp = str(o.timestamp);
  if (!signature || !timestamp) return { kind: "invalid", reason: "unsigned" };
  if (o.type === "webhook.validation") return { kind: "validation", signature, timestamp };
  const orderId = str(o.user_id);
  if (o.success === true) {
    const transactionId = str(o.transaction_id);
    if (!transactionId) return { kind: "invalid", reason: "no-transaction" };
    if (!UUID.test(orderId)) return { kind: "invalid", reason: "no-order" };
    const items = Array.isArray(o.items) ? o.items.map((x) => ({ id: str((x as Record<string, unknown>)?.id), price: num((x as Record<string, unknown>)?.price) ?? 0 })) : [];
    return { kind: "success", signature, timestamp, orderId, transactionId, amount: num(o.amount), items };
  }
  if (o.success === false) {
    if (!UUID.test(orderId)) return { kind: "invalid", reason: "no-order" };
    return { kind: "failure", signature, timestamp, orderId };
  }
  return { kind: "invalid", reason: "shape" };
}

/** The amount to compare with the product price: the event's amount, or our item's price when no amount is given. */
export function paidAmount(e: Extract<WebhookEvent, { kind: "success" }>): number | null {
  if (e.amount !== null) return e.amount;
  const total = e.items.reduce((n, x) => n + x.price, 0);
  return e.items.length ? total : null;
}

export type FulfillResult = "fulfilled" | "duplicate" | "not_found" | "mismatch";

export interface WebhookDeps {
  /** Ask HesabPay whether the signature and timestamp are genuine. */
  verify(signature: string, timestamp: string): Promise<boolean>;
  /** Apply a verified payment once (supabase public.fulfill_purchase). */
  fulfill(orderId: string, transactionId: string, amount: number | null): Promise<FulfillResult>;
  /** Mark a still-pending purchase as failed (never touches a paid one). */
  markFailed(orderId: string): Promise<void>;
}

/**
 * Decide what to do with a webhook. Nothing is changed unless HesabPay verifies the signature.
 * HTTP 200 stops HesabPay's retries, so it is returned for every event that is handled (including
 * duplicates); a failed verification or a temporary error returns non-200 so HesabPay tries again.
 */
export async function handleWebhook(raw: unknown, deps: WebhookDeps): Promise<{ status: number; body: Record<string, unknown> }> {
  const e = parseWebhook(raw);
  if (e.kind === "invalid") return { status: 400, body: { success: false, error: e.reason } };
  let ok = false;
  try { ok = await deps.verify(e.signature, e.timestamp); } catch { return { status: 503, body: { success: false, error: "verify-unavailable" } }; }
  if (!ok) return { status: 401, body: { success: false, error: "bad-signature" } };
  if (e.kind === "validation") return { status: 200, body: { success: true } };
  if (e.kind === "failure") {
    try { await deps.markFailed(e.orderId); } catch { return { status: 503, body: { success: false, error: "db" } }; }
    return { status: 200, body: { success: true } };
  }
  let result: FulfillResult;
  try { result = await deps.fulfill(e.orderId, e.transactionId, paidAmount(e)); } catch { return { status: 503, body: { success: false, error: "db" } }; }
  return { status: 200, body: { success: true, result } };
}

/** When Barfi Super ends after a purchase: 30 days from now, or added to a Plus period still running (mirrors the SQL). */
export function extendPlus(currentUntil: number | null, now: number, days: number): number {
  return Math.max(currentUntil ?? now, now) + days * 24 * 60 * 60 * 1000;
}
