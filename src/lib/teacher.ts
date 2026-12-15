// Client for Barfi's AI teacher (api/teacher.ts on Vercel). When the function is missing (GitHub Pages, local dev)
// or has no GEMINI_API_KEY, the UI says so plainly; nothing here ever makes up a reply.
export const TEACHER_URL = (import.meta.env.VITE_TEACHER_URL as string | undefined)?.trim() || "/api/teacher";
export const MAX_MESSAGE = 1000;
export const MAX_TURNS = 12;

export type TeacherStatus = "ready" | "unconfigured" | "unavailable" | "offline";
export type TeacherProblem = "unavailable" | "unconfigured" | "busy" | "offline" | "error" | "long";
export interface ChatMessage { role: "user" | "model"; text: string }
export interface TeacherContext { lang: "fa" | "ps"; course: string; lessonsDone: number; level: number; recentMistakes?: string[] }

const offline = () => typeof navigator !== "undefined" && navigator.onLine === false;
const isJson = (r: Response) => (r.headers.get("content-type") ?? "").includes("application/json");

export async function teacherStatus(): Promise<TeacherStatus> {
  if (offline()) return "offline";
  try {
    const r = await fetch(TEACHER_URL, { method: "GET", headers: { accept: "application/json" } });
    if (!r.ok || !isJson(r)) return "unavailable";
    const j = (await r.json()) as { configured?: boolean };
    return j.configured ? "ready" : "unconfigured";
  } catch { return "unavailable"; }
}

export async function askTeacher(messages: ChatMessage[], context: TeacherContext): Promise<{ ok: true; text: string } | { ok: false; problem: TeacherProblem }> {
  if (offline()) return { ok: false, problem: "offline" };
  const last = messages[messages.length - 1];
  if (!last || last.text.length > MAX_MESSAGE) return { ok: false, problem: "long" };
  try {
    const r = await fetch(TEACHER_URL, {
      method: "POST", headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ messages: messages.slice(-MAX_TURNS), context }),
    });
    if (!isJson(r)) return { ok: false, problem: "unavailable" };
    const j = (await r.json()) as { text?: string; error?: string };
    if (r.status === 429) return { ok: false, problem: "busy" };
    if (r.status === 503 && j.error === "not-configured") return { ok: false, problem: "unconfigured" };
    if (r.status === 413) return { ok: false, problem: "long" };
    if (!r.ok || !j.text) return { ok: false, problem: "error" };
    return { ok: true, text: j.text };
  } catch { return { ok: false, problem: offline() ? "offline" : "unavailable" }; }
}
