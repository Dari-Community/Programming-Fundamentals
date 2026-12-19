// Vite plugin: /i/config.js for the static invite page (public/i/index.html). It carries the Supabase address and the
// public (publishable / anon) key, so the page can record a pending invite claim (supabase/migrations/0011). The key
// is public by design (row level security and SECURITY DEFINER functions guard the data). With no Supabase set, the
// file sets nothing and the page simply skips the claim. Runs only in Node (vite.config.ts).
import type { Plugin } from "vite";

export const INVITE_CONFIG_FILE = "i/config.js";

/** The config script for these settings: only a https address and a key made of key characters, or nothing. */
export function inviteConfigScript(env: Record<string, string | undefined>): string {
  const url = env.VITE_SUPABASE_URL?.trim() ?? "", key = env.VITE_SUPABASE_ANON_KEY?.trim() ?? "";
  const ok = /^https:\/\/[A-Za-z0-9.-]+(?::\d+)?\/?$/.test(url) && /^[A-Za-z0-9._-]{20,400}$/.test(key);
  return `// Generated at build time (src/build/inviteConfig.ts).\nwindow.BARFI_INVITE_CFG = ${ok ? JSON.stringify({ url: url.replace(/\/$/, ""), key }) : "null"};\n`;
}

export function inviteConfig(env: Record<string, string | undefined>): Plugin {
  let base = "/";
  const source = inviteConfigScript(env);
  return {
    name: "barfi-invite-config",
    configResolved(config) { base = config.base; },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if ((req.url ?? "").split("?")[0] !== `${base}${INVITE_CONFIG_FILE}`) return next();
        res.setHeader("Content-Type", "text/javascript; charset=utf-8");
        res.end(source);
      });
    },
    generateBundle() { this.emitFile({ type: "asset", fileName: INVITE_CONFIG_FILE, source }); },
  };
}
