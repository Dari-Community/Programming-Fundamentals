// Buying with real money (HesabPay): 100 gems for 60 AFN, Barfi Super (unlimited energy for 30 days) for 50 AFN.
// The server (api/pay/*) creates the checkout and, after HesabPay's verified webhook, records the purchase.
// This file only asks whether checkout is set up, starts it, and reads back what the server recorded.
import { create } from "zustand";
import { useStore, noPaid } from "../store";
import { getSupabase, useCloud } from "./supabase";
import { isNative } from "./platform";

export type PayProduct = "gems100" | "plus30";
/** Shown prices (the server holds the real ones in api/_lib/pay.ts). */
export const PAY_PRICES: Record<PayProduct, number> = { gems100: 60, plus30: 50 };

interface PayState {
  /** null while unknown; true only when the server has every key it needs. */
  configured: boolean | null;
  sandbox: boolean;
  busy: PayProduct | null;
  /** The outcome of a checkout the learner just came back from. */
  returned: null | { status: "checking" | "paid" | "pending" | "failed"; product?: PayProduct };
}
export const usePay = create<PayState>(() => ({ configured: null, sandbox: true, busy: null, returned: null }));

const api = (path: string) => `${import.meta.env.VITE_PAY_URL?.replace(/\/+$/, "") ?? ""}/api/pay/${path}`;

let asked = false;
/** Ask the server once whether checkout is configured. Offline, on GitHub Pages or without keys: false. */
export async function checkPayConfigured(): Promise<boolean> {
  if (asked) return usePay.getState().configured === true;
  asked = true;
  // The Android app does not sell anything for now (no store billing yet): buying stays on the website.
  if (isNative()) { usePay.setState({ configured: false }); return false; }
  try {
    const r = await fetch(api("create"), { headers: { accept: "application/json" } });
    const d = r.ok ? ((await r.json()) as { configured?: unknown; sandbox?: unknown }) : {};
    usePay.setState({ configured: d.configured === true, sandbox: d.sandbox !== false });
  } catch { usePay.setState({ configured: false }); }
  return usePay.getState().configured === true;
}

export type CheckoutProblem = "sign-in" | "not-configured" | "network" | "failed";

/** Start checkout: the browser leaves for HesabPay and comes back to /?pay=success|failure. */
export async function startCheckout(product: PayProduct): Promise<CheckoutProblem | null> {
  const sb = await getSupabase();
  const token = sb ? (await sb.auth.getSession()).data.session?.access_token : undefined;
  if (!token) return "sign-in";
  usePay.setState({ busy: product });
  try {
    const r = await fetch(api("create"), {
      method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify({ product }),
    });
    const d = (await r.json().catch(() => ({}))) as { url?: string; order?: string; error?: string };
    if (r.status === 401) return "sign-in";
    if (r.status === 503) return "not-configured";
    if (!r.ok || !d.url || !/^https:\/\//.test(d.url)) return "failed";
    try { sessionStorage.setItem("barfi-pay-order", JSON.stringify({ order: d.order, product })); } catch { /* private mode */ }
    window.location.assign(d.url);
    return null;
  } catch { return "network"; } finally { usePay.setState({ busy: null }); }
}

/** Read the learner's bought gems and Plus from the server into the store (only their own row is readable). */
export async function refreshEntitlements(): Promise<void> {
  const sb = await getSupabase(), user = useCloud.getState().user;
  if (!sb || !user) { useStore.getState().setPaid(noPaid()); return; }
  // bonus_gems (prizes such as the invite prize, 0008_study_buddies.sql) is read when the column exists.
  let res = await sb.from("entitlements").select("paid_gems, plus_until, bonus_gems").eq("user_id", user.id).maybeSingle();
  if (res.error && /bonus_gems/.test(res.error.message ?? "")) res = await sb.from("entitlements").select("paid_gems, plus_until").eq("user_id", user.id).maybeSingle();
  const { data, error } = res as { data: { paid_gems?: number; plus_until?: string | null; bonus_gems?: number } | null; error: unknown };
  if (error) return; // table not created yet or offline: keep what we had
  useStore.getState().setPaid({
    userId: user.id, gems: Math.max(0, Number(data?.paid_gems) || 0) + Math.max(0, Number(data?.bonus_gems) || 0),
    plusUntil: data?.plus_until ? Date.parse(data.plus_until) || 0 : 0, checkedAt: Date.now(),
  });
}

/** Status of one purchase (pending until HesabPay's webhook is verified). */
async function purchaseStatus(order: string): Promise<string | null> {
  const sb = await getSupabase();
  if (!sb) return null;
  const { data } = await sb.from("purchases").select("status").eq("id", order).maybeSingle();
  return (data?.status as string | undefined) ?? null;
}

/**
 * Coming back from checkout (/?pay=success|failure&order=…): the address is only a hint. Poll the server
 * for the purchase, which turns "paid" only after the verified webhook, then refresh gems and Plus.
 */
export async function handlePayReturn(): Promise<boolean> {
  const url = new URL(window.location.href);
  const pay = url.searchParams.get("pay");
  if (pay !== "success" && pay !== "failure") return false;
  const order = url.searchParams.get("order") ?? "";
  let product: PayProduct | undefined;
  try { const saved = JSON.parse(sessionStorage.getItem("barfi-pay-order") ?? "null"); if (saved?.order === order) product = saved.product; } catch { /* ignore */ }
  for (const k of ["pay", "order", "data"]) url.searchParams.delete(k);
  window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  if (!/^[0-9a-f-]{36}$/i.test(order)) { usePay.setState({ returned: { status: "failed", product } }); return true; }
  usePay.setState({ returned: { status: "checking", product } });
  const waits = pay === "success" ? [0, 2000, 3000, 5000, 8000, 12000] : [0, 3000];
  for (const w of waits) {
    if (w) await new Promise((r) => setTimeout(r, w));
    const st = await purchaseStatus(order).catch(() => null);
    if (st === "paid") { await refreshEntitlements(); usePay.setState({ returned: { status: "paid", product } }); return true; }
    if (st === "failed") { usePay.setState({ returned: { status: "failed", product } }); return true; }
  }
  usePay.setState({ returned: { status: pay === "success" ? "pending" : "failed", product } });
  return true;
}
