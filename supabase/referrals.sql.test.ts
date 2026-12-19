// The referral rules as the server runs them: supabase/migrations/0008_study_buddies.sql (accepting an invite, the
// 200-gem prize) and 0011_referral_links.sql (the invite page's pending claims), run in an in-memory Postgres (PGlite)
// on a small stand-in for Supabase's auth schema and the earlier tables they read (profiles, follows, lesson_days).
import { beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

const read = (p: string) => readFileSync(new URL(`./migrations/${p}`, import.meta.url), "utf8");
const STUBS = `
  do $$ begin create role anon; exception when duplicate_object then null; end $$;
  do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
  do $$ begin create role service_role; exception when duplicate_object then null; end $$;
  create schema if not exists extensions;
  create extension if not exists pgcrypto schema extensions;
  create schema if not exists auth;
  create table auth.users (id uuid primary key, created_at timestamptz not null default now(), email_confirmed_at timestamptz);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create table public.profiles (id uuid primary key, display_name text, username text, avatar jsonb, level int, streak int);
  create table public.follows (follower_id uuid not null, followee_id uuid not null, primary key (follower_id, followee_id));
  create table public.lesson_days (user_id uuid not null, day date not null, primary key (user_id, day));
`;

let db: PGlite;
const ids = { ana: "00000000-0000-4000-8000-000000000001", bas: "00000000-0000-4000-8000-000000000002",
  old: "00000000-0000-4000-8000-000000000003", cy: "00000000-0000-4000-8000-000000000004", dee: "00000000-0000-4000-8000-000000000005" };

/** Run as a signed-in learner (or anonymous), from an IP address. */
async function as<T = Record<string, unknown>>(user: string | null, sql: string, params: unknown[] = [], ip = "203.0.113.7") {
  await db.query(`select set_config('request.jwt.claim.sub', $1, false), set_config('request.headers', $2, false)`,
    [user ?? "", JSON.stringify({ "x-forwarded-for": `${ip}, 10.0.0.1` })]);
  return (await db.query<T>(sql, params)).rows;
}
const hintOf = async (user: string | null, sql: string, params: unknown[] = []) => {
  try { await as(user, sql, params); return "ok"; } catch (e) { return (e as { hint?: string }).hint ?? String(e); }
};
const gems = async (id: string) => Number((await db.query<{ g: number }>("select bonus_gems as g from public.entitlements where user_id = $1", [id])).rows[0]?.g ?? 0);
const claim = async (id: string) => (await as<{ r: string }>(id, "select public.referral_claim('dev-' || $1::text) as r", [id]))[0].r;
const codeOf = async (id: string) => (await as<{ c: string }>(id, "select public.buddy_my_code('dev-' || $1::text) as c", [id]))[0].c;

beforeAll(async () => {
  db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(STUBS);
  await db.exec(read("0008_study_buddies.sql"));
  await db.exec(read("0011_referral_links.sql"));
  await db.exec(read("0011_referral_links.sql")); // safe to run again
  await db.exec(`
    insert into auth.users (id, created_at, email_confirmed_at) values
      ('${ids.ana}', now() - interval '60 days', now()), ('${ids.bas}', now() - interval '1 hour', now()),
      ('${ids.old}', now() - interval '30 days', now()), ('${ids.cy}', now() - interval '2 hours', now()),
      ('${ids.dee}', now() - interval '1 hour', now());
    insert into public.profiles (id, display_name) values ('${ids.ana}', 'Ana'), ('${ids.bas}', 'Bas'), ('${ids.cy}', 'Cy');
  `);
}, 60_000);

describe("accepting an invite and the first-lesson prize (0008)", () => {
  it("never lets a learner refer themselves", async () => {
    const code = await codeOf(ids.ana);
    expect(await hintOf(ids.ana, "select public.buddy_accept($1, 'dev-ana')", [code])).toBe("self");
    expect((await db.query("select 1 from public.referrals where invitee_id = $1", [ids.ana])).rows).toHaveLength(0);
  });

  it("rewards both sides once, only after the invited friend's first lesson", async () => {
    const code = await codeOf(ids.ana);
    expect(await hintOf(ids.bas, "select public.buddy_accept($1, 'dev-bas')", [code])).toBe("ok");
    expect(await claim(ids.bas)).toBe("pending"); // no lesson yet
    expect(await gems(ids.bas)).toBe(0);
    await db.query("insert into public.lesson_days (user_id, day) values ($1, current_date)", [ids.bas]);
    expect(await claim(ids.bas)).toBe("rewarded");
    expect(await gems(ids.bas)).toBe(200);
    expect(await gems(ids.ana)).toBe(200);
    // Asking again (another lesson, another launch) grants nothing more.
    await db.query("insert into public.lesson_days (user_id, day) values ($1, current_date - 1)", [ids.bas]);
    expect(await claim(ids.bas)).toBe("done");
    expect(await gems(ids.bas)).toBe(200);
    expect(await gems(ids.ana)).toBe(200);
  });

  it("an account can be referred only once, and an existing account not at all", async () => {
    const other = await codeOf(ids.cy);
    await as(ids.bas, "select public.buddy_accept($1, 'dev-bas')", [other]);
    expect((await db.query<{ i: string }>("select inviter_id as i from public.referrals where invitee_id = $1", [ids.bas])).rows[0].i).toBe(ids.ana);
    await as(ids.old, "select public.buddy_accept($1, 'dev-old')", [await codeOf(ids.ana)]);
    expect((await db.query("select 1 from public.referrals where invitee_id = $1", [ids.old])).rows).toHaveLength(0);
    expect(await claim(ids.old)).toBe("none");
  });

  it("a prize on a device the inviter used is blocked", async () => {
    await as(ids.dee, "select public.buddy_accept($1, 'dev-' || $2::text)", [await codeOf(ids.cy), ids.cy]); // Cy's own phone
    await db.query("insert into public.lesson_days (user_id, day) values ($1, current_date)", [ids.dee]);
    expect(await as<{ r: string }>(ids.dee, "select public.referral_claim('dev-' || $1::text) as r", [ids.cy]).then((r) => r[0].r)).toBe("blocked");
    expect(await gems(ids.dee)).toBe(0);
  });

  it("tells the inviter once that the prize landed (0011)", async () => {
    const first = await as<{ display_name: string }>(ids.ana, "select * from public.referral_rewards_take()");
    expect(first.map((r) => r.display_name)).toEqual(["Bas"]);
    expect(await as(ids.ana, "select * from public.referral_rewards_take()")).toHaveLength(0);
  });
});

describe("pending claims from the invite page (0011)", () => {
  const tok = (n: number) => n.toString(16).padStart(32, "0");
  it("records a claim for a real code from the caller's IP, never the IP itself", async () => {
    const code = await codeOf(ids.ana);
    expect((await as<{ ok: boolean }>(null, "select public.referral_link_open($1, $2, $3) as ok", [code, tok(1), { model: "pixel 8", screen: "412x915@2.63", junk: "x" }]))[0].ok).toBe(true);
    const row = (await db.query<{ ip_hash: string; hint: Record<string, string> }>("select ip_hash, hint from public.referral_link_claims where token = $1", [tok(1)])).rows[0];
    expect(row.ip_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(row.ip_hash).not.toContain("203.0.113.7");
    expect(row.hint).toEqual({ model: "pixel 8", screen: "412x915@2.63" });
    expect((await as<{ ok: boolean }>(null, "select public.referral_link_open('ZZZZZZ', $1, '{}') as ok", [tok(2)]))[0].ok).toBe(false);
    expect((await as<{ ok: boolean }>(null, "select public.referral_link_open($1, 'nope', '{}') as ok", [code]))[0].ok).toBe(false);
  });

  it("offers it only to the same IP, until it is used or expires", async () => {
    expect(await as(null, "select * from public.referral_link_candidates()", [], "198.51.100.9")).toHaveLength(0);
    const same = await as<{ token: string; code: string }>(null, "select * from public.referral_link_candidates()");
    expect(same.map((r) => r.token)).toEqual([tok(1)]);
    expect((await as<{ c: string | null }>(null, "select public.referral_link_consume($1) as c", [tok(1)]))[0].c).toBe(await codeOf(ids.ana));
    expect((await as<{ c: string | null }>(null, "select public.referral_link_consume($1) as c", [tok(1)]))[0].c).toBeNull();
    expect(await as(null, "select * from public.referral_link_candidates()")).toHaveLength(0);
    await as(null, "select public.referral_link_open($1, $2, '{}')", [await codeOf(ids.ana), tok(3)]);
    await db.query("update public.referral_link_claims set expires_at = now() - interval '1 minute' where token = $1", [tok(3)]);
    expect(await as(null, "select * from public.referral_link_candidates()")).toHaveLength(0);
    expect((await as<{ c: string | null }>(null, "select public.referral_link_consume($1) as c", [tok(3)]))[0].c).toBeNull();
  });

  it("limits how many claims one IP can make in an hour", async () => {
    const code = await codeOf(ids.cy);
    const results: boolean[] = [];
    for (let i = 0; i < 32; i++) results.push((await as<{ ok: boolean }>(null, "select public.referral_link_open($1, $2, '{}') as ok", [code, tok(100 + i)], "192.0.2.50"))[0].ok);
    expect(results.filter(Boolean)).toHaveLength(30);
  });

  it("learners and visitors cannot read the claims table directly", async () => {
    const grants = (await db.query("select privilege_type from information_schema.role_table_grants where table_name = 'referral_link_claims' and grantee in ('anon', 'authenticated')")).rows;
    expect(grants).toHaveLength(0);
  });
});
