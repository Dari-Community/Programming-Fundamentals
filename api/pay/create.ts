// Barfi checkout: start a HesabPay payment for a signed-in learner.
// GET  /api/pay/create → { configured: boolean, sandbox: boolean }   (the app shows "Buy" only when configured)
// POST /api/pay/create { product: "gems100" | "plus30" }, Authorization: Bearer <Supabase access token>
//      → { url, order }   (the app sends the browser to url, HesabPay's hosted checkout)
// Server env: HESABPAY_API_KEY, HESABPAY_ENV (sandbox | production, default sandbox), SUPABASE_SERVICE_ROLE_KEY,
// optional SUPABASE_URL and APP_URL. Nothing here credits gems or Plus: only the verified webhook does.
import { PRODUCTS, appUrlFrom, bearer, isProduct, payConfig, serviceHeaders, sessionBody } from "../_lib/pay.js";

interface Req { method?: string; body?: unknown; headers: Record<string, string | string[] | undefined> }
interface Res { status(code: number): Res; setHeader(name: string, value: string): void; json(body: unknown): void; end(): void }

// A small per-learner speed bump (memory is per function instance).
const recent = new Map<string, number[]>();
function limited(userId: string): boolean {
  const now = Date.now(), list = (recent.get(userId) ?? []).filter((t) => now - t < 10 * 60 * 1000);
  if (list.length >= 10) return true;
  list.push(now); recent.set(userId, list);
  return false;
}

export default async function handler(req: Req, res: Res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  const cfg = payConfig(process.env);
  if (req.method === "GET") return res.status(200).json({ configured: cfg.configured, sandbox: cfg.sandbox });
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  if (!cfg.configured) return res.status(503).json({ error: "not-configured" });

  // 1. Who is buying: check the Supabase access token with Supabase itself.
  const token = bearer(req.headers.authorization);
  if (!token) return res.status(401).json({ error: "sign-in" });
  let user: { id: string; email?: string };
  try {
    const r = await fetch(`${cfg.supabaseUrl}/auth/v1/user`, { headers: { apikey: cfg.serviceKey, authorization: `Bearer ${token}` } });
    if (!r.ok) return res.status(401).json({ error: "sign-in" });
    user = (await r.json()) as { id: string; email?: string };
    if (!user?.id) return res.status(401).json({ error: "sign-in" });
  } catch { return res.status(502).json({ error: "auth-unavailable" }); }
  if (limited(user.id)) return res.status(429).json({ error: "rate-limited" });

  // 2. What: only our own products and prices, never a price from the browser.
  let body: unknown = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { return res.status(400).json({ error: "bad-json" }); } }
  const productId = (body as { product?: unknown } | null)?.product;
  if (!isProduct(productId)) return res.status(400).json({ error: "product" });
  const product = PRODUCTS[productId];
  const appUrl = appUrlFrom(cfg, req.headers);
  if (!appUrl) return res.status(500).json({ error: "app-url" });

  // 3. Record the purchase (pending) so the webhook can find it by id.
  let orderId: string;
  try {
    const r = await fetch(`${cfg.supabaseUrl}/rest/v1/purchases`, {
      method: "POST", headers: { ...serviceHeaders(cfg.serviceKey), prefer: "return=representation" },
      body: JSON.stringify({ user_id: user.id, product: product.id, amount_afn: product.price }),
    });
    if (!r.ok) { console.error("purchase insert failed", r.status, (await r.text()).slice(0, 200)); return res.status(502).json({ error: "db" }); }
    orderId = ((await r.json()) as { id: string }[])[0]?.id;
    if (!orderId) return res.status(502).json({ error: "db" });
  } catch { return res.status(502).json({ error: "db" }); }

  // 4. Ask HesabPay for a hosted checkout session.
  try {
    const r = await fetch(`${cfg.hesabBase}/api/v1/payment/create-session`, {
      method: "POST",
      headers: { authorization: `API-KEY ${cfg.apiKey}`, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify(sessionBody(product, orderId, user.email ?? "", appUrl)),
    });
    const data = (await r.json().catch(() => ({}))) as { success?: boolean; url?: string; session_id?: string };
    if (!r.ok || !data.url) { console.error("HesabPay create-session failed", r.status, JSON.stringify(data).slice(0, 300)); return res.status(502).json({ error: "gateway" }); }
    if (data.session_id) {
      await fetch(`${cfg.supabaseUrl}/rest/v1/purchases?id=eq.${orderId}`, {
        method: "PATCH", headers: serviceHeaders(cfg.serviceKey), body: JSON.stringify({ session_id: data.session_id }),
      }).catch(() => undefined);
    }
    return res.status(200).json({ url: data.url, order: orderId });
  } catch (e) {
    console.error("HesabPay create-session error", e instanceof Error ? e.message : e);
    return res.status(502).json({ error: "gateway" });
  }
}
