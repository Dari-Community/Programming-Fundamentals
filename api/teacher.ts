// Barfi AI teacher: a Vercel serverless function (Node runtime) that asks Google Gemini.
// The key lives only on the server (Vercel → Settings → Environment Variables → GEMINI_API_KEY).
// GET  /api/teacher → { configured: boolean }
// POST /api/teacher { messages: [{ role: "user" | "model", text }], context } → { text }
// Without the key it answers 503 { error: "not-configured" } and the app says the teacher is not set up.

interface Req { method?: string; body?: unknown; headers: Record<string, string | string[] | undefined>; socket?: { remoteAddress?: string } }
interface Res { status(code: number): Res; setHeader(name: string, value: string): void; json(body: unknown): void; end(): void }

const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const MAX_MESSAGE = 1000;
const MAX_TURNS = 12;
const MAX_TOTAL = 8000;
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 20;

// Basic per-IP rate limit. Memory is per function instance, so this is a speed bump, not a guarantee.
const hits = new Map<string, number[]>();
function limited(ip: string): boolean {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (list.length >= MAX_PER_WINDOW) { hits.set(ip, list); return true; }
  list.push(now); hits.set(ip, list);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < WINDOW_MS)) hits.delete(k);
  return false;
}

const LANG_NAME = { fa: "Persian (Afghan Persian, use Afghan words such as «تشکر», «مکتب», «انترنت»)", ps: "Pashto" } as const;
const COURSE_NAME: Record<string, string> = { en: "English", code: "programming fundamentals", dsa: "data structures and algorithms" };

function systemPrompt(ctx: { lang: "fa" | "ps"; course: string; lessonsDone: number; level: number; recentMistakes: string[] }) {
  return [
    `You are "Barfi" (برفی), a warm snow-leopard teacher in the Barfi learning app for Afghan learners. Always answer in ${LANG_NAME[ctx.lang]}, written right-to-left; put English words, sentences and code in their original Latin form.`,
    "You teach English (grammar, vocabulary, pronunciation tips, correcting sentences, simple conversation practice) and programming (concepts, reading code, explaining error messages, algorithms).",
    "Teaching style: short, friendly paragraphs; one idea at a time; concrete examples from everyday Afghan life (bazaar, school, family, Kabul, Herat, Bamyan).",
    "Hints before answers: when the learner asks you to solve an exercise or fix their code, first give a hint or a guiding question; give the full answer only if they ask again or say they are stuck. When correcting a sentence, show the corrected sentence and explain each change briefly.",
    "In conversation practice, write your English line, then its translation in parentheses, then gently correct the learner's last English line if it had mistakes.",
    "Keep answers under about 180 words unless the learner asks for more. Use code blocks with ``` for code.",
    "Be honest: if you are not sure, say so. Never claim to be a human teacher. Stay on learning topics; politely decline anything harmful or unrelated to studying.",
    `Learner: studying ${COURSE_NAME[ctx.course] ?? "English and programming"}, level ${ctx.level}, ${ctx.lessonsDone} lessons finished.` +
      (ctx.recentMistakes.length ? ` Questions they recently got wrong: ${ctx.recentMistakes.map((m) => `«${m}»`).join("; ")}. Suggest practice that fits.` : ""),
  ].join("\n");
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

export default async function handler(req: Req, res: Res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  const key = process.env.GEMINI_API_KEY;
  if (req.method === "GET") return res.status(200).json({ configured: !!key });
  if (req.method === "OPTIONS") { res.status(204).end(); return; }
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  if (!key) return res.status(503).json({ error: "not-configured" });

  const fwd = req.headers["x-forwarded-for"];
  const ip = (Array.isArray(fwd) ? fwd[0] : fwd ?? "").split(",")[0].trim() || req.socket?.remoteAddress || "unknown";
  if (limited(ip)) return res.status(429).json({ error: "rate-limited" });

  let body: unknown = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { return res.status(400).json({ error: "bad-json" }); } }
  const b = (body ?? {}) as { messages?: unknown; context?: Record<string, unknown> };
  if (!Array.isArray(b.messages) || !b.messages.length) return res.status(400).json({ error: "no-messages" });
  const messages = b.messages.slice(-MAX_TURNS).map((m) => {
    const x = (m ?? {}) as { role?: unknown; text?: unknown };
    return { role: x.role === "model" ? "model" : "user", text: str(x.text, 4000).trim() };
  }).filter((m) => m.text);
  const last = messages[messages.length - 1];
  if (!last || last.role !== "user") return res.status(400).json({ error: "no-question" });
  if (last.text.length > MAX_MESSAGE) return res.status(413).json({ error: "too-long" });
  let total = 0;
  const trimmed = messages.reverse().filter((m) => (total += m.text.length) <= MAX_TOTAL).reverse();
  while (trimmed.length && trimmed[0].role === "model") trimmed.shift(); // Gemini wants the conversation to start with the learner

  const c = b.context ?? {};
  const ctx = {
    lang: c.lang === "ps" ? "ps" as const : "fa" as const,
    course: str(c.course, 10),
    lessonsDone: Math.max(0, Math.min(10000, Number(c.lessonsDone) || 0)),
    level: Math.max(1, Math.min(99, Number(c.level) || 1)),
    recentMistakes: Array.isArray(c.recentMistakes) ? c.recentMistakes.slice(0, 3).map((x) => str(x, 200)).filter(Boolean) : [],
  };

  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt(ctx) }] },
        contents: trimmed.map((m) => ({ role: m.role, parts: [{ text: m.text }] })),
        generationConfig: { temperature: 0.6, maxOutputTokens: 900, thinkingConfig: { thinkingBudget: 0 } },
        safetySettings: ["HARM_CATEGORY_HARASSMENT", "HARM_CATEGORY_HATE_SPEECH", "HARM_CATEGORY_SEXUALLY_EXPLICIT", "HARM_CATEGORY_DANGEROUS_CONTENT"]
          .map((category) => ({ category, threshold: "BLOCK_MEDIUM_AND_ABOVE" })),
      }),
    });
    if (r.status === 429) return res.status(429).json({ error: "rate-limited" });
    if (!r.ok) { console.error("Gemini error", r.status, (await r.text()).slice(0, 300)); return res.status(502).json({ error: "upstream" }); }
    const data = (await r.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const text = (data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("").trim();
    if (!text) return res.status(502).json({ error: "empty" });
    return res.status(200).json({ text });
  } catch (e) {
    console.error("Teacher failed", e instanceof Error ? e.message : e);
    return res.status(502).json({ error: "upstream" });
  }
}
