// Supabase Edge Function: send a nudge (تشویق) as a push notification through Firebase Cloud Messaging (HTTP v1).
//
// Called by a Database Webhook on INSERT into public.nudges (Dashboard → Database → Webhooks → table nudges, event
// INSERT, type "Supabase Edge Functions", function nudge-push). The body is the webhook payload; only `record.id` is
// trusted: the function reads the nudge itself with the service role, so a forged call cannot push anything that is
// not a real nudge from the last 10 minutes.
//
// Needs these secrets (supabase secrets set ...):
//   FCM_SERVICE_ACCOUNT  the Firebase project's service account JSON (Project settings → Service accounts → new key)
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase. Without FCM_SERVICE_ACCOUNT it answers 503 and
// nudges are still delivered inside the app (public.buddy_inbox).
import { createClient } from "npm:@supabase/supabase-js@2";

type Lang = "fa" | "ps" | "en";
const TEXT: Record<Lang, { title: (n: string) => string; body: string }> = {
  fa: { title: (n) => `👋 ${n} تشویقت کرد!`, body: "امروز هنوز درس نخوانده‌ای. یک درس کوتاه با برفی؟" },
  ps: { title: (n) => `👋 ${n} وهڅولې!`, body: "نن دې لا لوست نه دی ویلی. له برفي سره یو لنډ لوست؟" },
  en: { title: (n) => `👋 ${n} cheered you on!`, body: "You haven't practiced today yet. One short lesson with Barfi?" },
};

const b64url = (data: ArrayBuffer | string) => {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : new Uint8Array(data);
  let s = ""; for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

async function googleToken(sa: { client_email: string; private_key: string }): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64url(JSON.stringify({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
  const pem = sa.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(`${head}.${claim}`));
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${head}.${claim}.${b64url(sig)}` }),
  });
  if (!r.ok) throw new Error(`google token ${r.status}`);
  return (await r.json()).access_token;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("method", { status: 405 });
  const raw = Deno.env.get("FCM_SERVICE_ACCOUNT");
  if (!raw) return new Response(JSON.stringify({ ok: false, reason: "FCM_SERVICE_ACCOUNT not set" }), { status: 503 });
  let id: number;
  try { id = Number((await req.json())?.record?.id); } catch { return new Response("bad json", { status: 400 }); }
  if (!Number.isSafeInteger(id) || id <= 0) return new Response("bad id", { status: 400 });

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: nudge } = await sb.from("nudges").select("id, from_id, to_id, created_at").eq("id", id).maybeSingle();
  if (!nudge || Date.parse(nudge.created_at) < Date.now() - 10 * 60_000) return new Response(JSON.stringify({ ok: false, reason: "no fresh nudge" }), { status: 404 });
  const [{ data: from }, { data: tokens }, { data: prog }] = await Promise.all([
    sb.from("profiles").select("display_name").eq("id", nudge.from_id).maybeSingle(),
    sb.from("push_tokens").select("token").eq("user_id", nudge.to_id).limit(10),
    sb.from("progress").select("data").eq("user_id", nudge.to_id).maybeSingle(),
  ]);
  if (!tokens?.length) return new Response(JSON.stringify({ ok: true, sent: 0 }));
  const langRaw = (prog?.data as { language?: string } | null)?.language;
  const lang: Lang = langRaw === "ps" || langRaw === "en" ? langRaw : "fa";
  const t = TEXT[lang], name = (from?.display_name as string | undefined)?.trim() || "Barfi";

  const sa = JSON.parse(raw);
  const access = await googleToken(sa);
  let sent = 0;
  for (const { token } of tokens) {
    const r = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
      method: "POST", headers: { Authorization: `Bearer ${access}`, "Content-Type": "application/json" },
      body: JSON.stringify({ message: { token, notification: { title: t.title(name), body: t.body }, data: { kind: "nudge", nudge: String(nudge.id) }, android: { priority: "high" } } }),
    });
    if (r.ok) sent++;
    else if (r.status === 404 || r.status === 400) await sb.from("push_tokens").delete().eq("user_id", nudge.to_id).eq("token", token);
  }
  return new Response(JSON.stringify({ ok: true, sent }), { headers: { "Content-Type": "application/json" } });
});
