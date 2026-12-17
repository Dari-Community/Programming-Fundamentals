// The admin page's data: sign-in stats and the list of admins, from Supabase RPCs (supabase/migrations/0005_admin.sql).
// The server decides who is an admin; the app only hides the entry point from everyone else.
import { getSupabase, useCloud } from "./supabase";

export interface AdminStats {
  total: number; new_24h: number; new_7d: number; active_24h: number; active_7d: number;
  recent: { email: string; created_at: string }[]; at: string;
}
export interface AdminRow { email: string; added_by: string | null; created_at: string }
export type AdminError = "notadmin" | "last" | "invalid" | "error";
export type AdminResult<T> = { ok: true; data: T } | { ok: false; error: AdminError };

type Err = { code?: string; message?: string } | null;
const problem = (e: NonNullable<Err>): AdminError =>
  e.code === "42501" || /not an admin/i.test(e.message ?? "") ? "notadmin"
    : /last admin/i.test(e.message ?? "") ? "last"
      : e.code === "22023" || /invalid email/i.test(e.message ?? "") ? "invalid" : "error";

async function call<T>(fn: string, args?: Record<string, unknown>): Promise<AdminResult<T>> {
  try {
    const sb = await getSupabase();
    if (!sb || !useCloud.getState().user) return { ok: false, error: "notadmin" };
    const { data, error } = await sb.rpc(fn, args);
    if (error) return { ok: false, error: problem(error) };
    return { ok: true, data: data as T };
  } catch {
    return { ok: false, error: "error" };
  }
}

/** True only when the server says the signed-in learner is an admin (false on any problem). */
export async function isAdmin(): Promise<boolean> {
  const r = await call<boolean>("is_admin");
  return r.ok && r.data === true;
}
export const adminStats = () => call<AdminStats>("admin_stats");
export const adminList = () => call<AdminRow[]>("admin_list");
export const adminAdd = (email: string) => call<null>("admin_add", { email: email.trim().toLowerCase() });
export const adminRemove = (email: string) => call<null>("admin_remove", { email });
export const looksLikeEmail = (e: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e.trim());
