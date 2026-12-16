// Vite plugin for the public legal pages and the Google Search Console verification tag.
//   * /privacy and /terms are written as static HTML (privacy/index.html, terms/index.html) at build time, and served
//     by the dev and preview servers, so anyone (and Google's crawler) can read them without signing in or running JS.
//   * The home page gets <meta name="google-site-verification"> from VITE_GOOGLE_SITE_VERIFICATION or
//     NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION, when set, in addition to the token hardcoded in index.html.
// Runs only in Node (vite.config.ts); nothing here ships to the browser.
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import type { Plugin, Connect } from "vite";
import { renderLegalPage } from "./render.ts";
import type { LegalDocId } from "./content.ts";

export const LEGAL_PAGES: LegalDocId[] = ["privacy", "terms"];
export const SITE_VERIFICATION_ENV = ["VITE_GOOGLE_SITE_VERIFICATION", "NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION"] as const;

/** The verification token from the environment, if any (only characters Google tokens use, so it is safe in HTML). */
export function siteVerificationToken(env: Record<string, string | undefined>): string | null {
  for (const name of SITE_VERIFICATION_ENV) {
    const v = env[name]?.trim();
    if (v && /^[A-Za-z0-9_-]{10,100}$/.test(v)) return v;
  }
  return null;
}

/** Add the env token's meta tag to the home page, unless that exact token is already in it. */
export function injectSiteVerification(html: string, token: string | null): string {
  if (!token || html.includes(`content="${token}"`)) return html;
  return html.replace("</head>", `  <meta name="google-site-verification" content="${token}">\n</head>`);
}

function fontFile(name: string): Buffer | null {
  try {
    const require = createRequire(import.meta.url);
    const css = require.resolve("@fontsource-variable/vazirmatn/wght.css");
    const file = css.replace(/wght\.css$/, `files/${name}`);
    return existsSync(file) ? readFileSync(file) : null;
  } catch { return null; }
}

export function legalPages(env: Record<string, string | undefined>): Plugin {
  let base = "/";
  const token = siteVerificationToken(env);
  const pageOf = (url = "") => {
    const path = url.split(/[?#]/)[0];
    return LEGAL_PAGES.find((p) => path === `${base}${p}` || path === `${base}${p}/` || path === `${base}${p}/index.html`);
  };
  // Dev: render on the fly. Preview: serve the built file (as vercel.json's rewrites do in production).
  const dev = (): Connect.NextHandleFunction => (req, res, next) => {
    const page = pageOf(req.url);
    if (!page) return next();
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.end(renderLegalPage(page, { base }));
  };
  const preview = (): Connect.NextHandleFunction => (req, _res, next) => {
    const page = pageOf(req.url);
    if (page) req.url = `${base}${page}/index.html`;
    next();
  };
  return {
    name: "barfi-legal-pages",
    configResolved(config) { base = config.base; },
    transformIndexHtml: { order: "post", handler: (html) => injectSiteVerification(html, token) },
    configureServer(server) { server.middlewares.use(dev()); },
    configurePreviewServer(server) { server.middlewares.use(preview()); },
    generateBundle() {
      const fonts: { arabic?: string; latin?: string } = {};
      for (const [key, file] of [["arabic", "vazirmatn-arabic-wght-normal.woff2"], ["latin", "vazirmatn-latin-wght-normal.woff2"]] as const) {
        const source = fontFile(file);
        if (source) fonts[key] = base + this.getFileName(this.emitFile({ type: "asset", name: file, source }));
      }
      for (const page of LEGAL_PAGES) {
        this.emitFile({ type: "asset", fileName: `${page}/index.html`, source: renderLegalPage(page, { base, fonts }) });
      }
    },
  };
}
