// HesabPay webhook: register https://<your domain>/api/pay/webhook in the HesabPay portal
// (Developer profile → Webhooks) for both payment_success and payment_failure.
// Every request is verified with HesabPay's own verify-signature endpoint before anything changes;
// a verified payment is applied once by public.fulfill_purchase (supabase/migrations/0003_payments.sql).
import { handleWebhook, payConfig, serviceHeaders, type FulfillResult } from "../_lib/pay.js";

interface Req { method?: string; body?: unknown; headers: Record<string, string | string[] | undefined> }
interface Res { status(code: number): Res; setHeader(name: string, value: string): void; json(body: unknown): void; end(): void }

export default async function handler(req: Req, res: Res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  if (req.method !== "POST") return res.status(405).json({ success: false, error: "method" });
  const cfg = payConfig(process.env);
  if (!cfg.configured) return res.status(503).json({ success: false, error: "not-configured" });
  const db = (path: string, init: RequestInit) => fetch(`${cfg.supabaseUrl}/rest/v1/${path}`, { ...init, headers: { ...serviceHeaders(cfg.serviceKey), ...(init.headers as Record<string, string> | undefined) } });

  const out = await handleWebhook(req.body, {
    async verify(signature, timestamp) {
      const r = await fetch(`${cfg.hesabBase}/api/v1/hesab/webhooks/verify-signature`, {
        method: "POST",
        headers: { authorization: `API-KEY ${cfg.apiKey}`, "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ signature, timestamp }),
      });
      if (r.status >= 500) throw new Error(`verify ${r.status}`);
      const data = (await r.json().catch(() => ({}))) as { success?: boolean };
      return r.ok && data.success === true;
    },
    async fulfill(orderId, transactionId, amount) {
      const r = await db("rpc/fulfill_purchase", { method: "POST", body: JSON.stringify({ p_purchase: orderId, p_transaction: transactionId, p_amount: amount }) });
      if (!r.ok) throw new Error(`fulfill ${r.status} ${(await r.text()).slice(0, 200)}`);
      return (await r.json()) as FulfillResult;
    },
    async markFailed(orderId) {
      const r = await db(`purchases?id=eq.${encodeURIComponent(orderId)}&status=eq.pending`, { method: "PATCH", body: JSON.stringify({ status: "failed" }) });
      if (!r.ok) throw new Error(`mark failed ${r.status}`);
    },
  }).catch((e) => { console.error("webhook error", e instanceof Error ? e.message : e); return { status: 503, body: { success: false, error: "error" } as Record<string, unknown> }; });
  if (out.status !== 200) console.warn("HesabPay webhook not accepted", out.status, out.body.error);
  else if (out.body.result && out.body.result !== "fulfilled") console.warn("HesabPay webhook", out.body.result);
  return res.status(out.status).json(out.body);
}
