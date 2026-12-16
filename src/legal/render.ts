// Renders a legal document (src/legal/content.ts) to a complete static HTML page: English first, then Dari and Pashto.
// Used at build time by src/legal/plugin.ts; nothing here runs in the browser.
import { CONTACT_EMAIL, LEGAL_CHROME, LEGAL_DOCS, LEGAL_LANGS, SITE_URL, type LegalDocId, type LegalSection, type LegalVersion } from "./content.ts";

export interface RenderOptions {
  /** The app's base path ("/" on Vercel, "/barfi/" on GitHub Pages). */
  base: string;
  /** Built URLs of the Vazirmatn font files, when available (Arabic script and Latin). */
  fonts?: { arabic?: string; latin?: string };
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** Escape text, then turn email addresses and https:// links into links (trailing punctuation stays outside). */
export function linkify(text: string): string {
  return escapeHtml(text).replace(/(https:\/\/[^\s<]+[^\s<.,;:!?)\]،؛])|([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/g, (m, url: string | undefined) =>
    url ? `<a href="${url}" dir="ltr">${url}</a>` : `<a href="mailto:${m}" dir="ltr">${m}</a>`);
}

function section(s: LegalSection): string {
  const ps = (list?: string[]) => (list ?? []).map((p) => `<p>${linkify(p)}</p>`).join("");
  const ul = s.list?.length ? `<ul>${s.list.map((li) => `<li>${linkify(li)}</li>`).join("")}</ul>` : "";
  return `<section><h3>${escapeHtml(s.heading)}</h3>${ps(s.p)}${ul}${ps(s.after)}</section>`;
}

function version(v: LegalVersion): string {
  const note = LEGAL_CHROME[v.lang].governing;
  return `<article id="${v.lang}" lang="${v.lang}" dir="${v.dir}" class="legal-version">
<h2>${escapeHtml(v.title)}</h2>
<p class="effective">${escapeHtml(v.effective)}</p>
${note ? `<p class="note">${escapeHtml(note)}</p>` : ""}
${v.intro.map((p) => `<p>${linkify(p)}</p>`).join("")}
${v.sections.map(section).join("\n")}
</article>`;
}

export function renderLegalPage(id: LegalDocId, opts: RenderOptions): string {
  const doc = LEGAL_DOCS[id];
  const other: LegalDocId = id === "privacy" ? "terms" : "privacy";
  const base = opts.base.endsWith("/") ? opts.base : `${opts.base}/`;
  const en = doc.en, chrome = LEGAL_CHROME.en;
  const title = `${en.title} · برفی Barfi`;
  const description = id === "privacy"
    ? "How Barfi, the free app for learning programming and English in Dari and Pashto, collects, uses and protects your information, including Google user data."
    : "The terms for using Barfi, the free app for learning programming and English in Dari and Pashto.";
  const fontFaces = [
    opts.fonts?.arabic && `@font-face{font-family:"Vazirmatn Variable";font-style:normal;font-display:swap;font-weight:100 900;src:url(${opts.fonts.arabic}) format("woff2-variations");unicode-range:U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-0891,U+0898-08E1,U+08E3-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FE74,U+FE76-FEFC;}`,
    opts.fonts?.latin && `@font-face{font-family:"Vazirmatn Variable";font-style:normal;font-display:swap;font-weight:100 900;src:url(${opts.fonts.latin}) format("woff2-variations");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD;}`,
  ].filter(Boolean).join("");
  const langLinks = LEGAL_LANGS.map((l) => `<a href="#${l}" lang="${l}">${escapeHtml(doc[l].langName)}</a>`).join("");
  const otherLinks = LEGAL_LANGS.map((l) => `<a href="${base}${other}#${l}" lang="${l}" dir="${doc[l].dir}">${escapeHtml(LEGAL_CHROME[l][other])}</a>`).join(" · ");

  return `<!doctype html>
<html lang="en" dir="ltr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#3b78c2">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}">
<link rel="canonical" href="${SITE_URL}/${id}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="برفی · Barfi">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(description)}">
<meta property="og:url" content="${SITE_URL}/${id}">
<link rel="icon" href="${base}favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="32x32" href="${base}favicon-32.png">
<link rel="apple-touch-icon" href="${base}apple-touch-icon.png">
<style>
${fontFaces}
:root{--green:#3b78c2;--green-d:#2a5c99;--blue:#4f93db;--blue-d:#2f6fb4;--blue-l:#e8f2fc;--ink:#3b4252;--muted:#7b8496;--line:#e3e7ee;--bg:#fff;--soft:#f4f6fa;color-scheme:light dark}
*{box-sizing:border-box}
html,body{margin:0}
body{font-family:"Vazirmatn Variable","Vazirmatn",system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;color:var(--ink);background:var(--bg);background-image:radial-gradient(circle at 10% 0%,#f1f5fb 0,transparent 40%),radial-gradient(circle at 90% 100%,#eef3f9 0,transparent 40%);background-attachment:fixed;line-height:1.75}
a{color:var(--blue-d);font-weight:700;overflow-wrap:anywhere}
header{background:var(--green);color:#fff;padding:1.2rem 1rem 1.4rem}
header .inner,main,footer .inner{max-width:760px;margin:0 auto}
.brand{display:flex;align-items:center;gap:.7rem;color:#fff;text-decoration:none;font-weight:900;font-size:1.25rem}
.brand img{width:44px;height:44px;border-radius:12px;background:#fff}
header h1{margin:.8rem 0 .2rem;font-size:1.7rem;line-height:1.3}
header p{margin:0;opacity:.92}
nav.langs{margin-top:.8rem;display:flex;flex-wrap:wrap;gap:.4rem}
nav.langs a{color:#fff;background:rgba(255,255,255,.16);border:2px solid rgba(255,255,255,.3);border-radius:999px;padding:.15rem .8rem;text-decoration:none}
main{padding:1rem}
.legal-version{background:#fff;border:2px solid var(--line);border-bottom-width:5px;border-radius:16px;padding:1.2rem 1.3rem;margin:1.2rem 0}
.legal-version h2{color:var(--green-d);margin:.2rem 0 .3rem;font-size:1.45rem;line-height:1.4}
.legal-version h3{font-size:1.08rem;margin:1.5rem 0 .3rem;color:var(--ink)}
.legal-version p,.legal-version li{font-size:1rem}
.legal-version ul{padding-inline-start:1.3rem}
.legal-version li{margin:.35rem 0}
.effective{color:var(--muted);font-weight:700;margin-top:0}
.note{background:var(--blue-l);border-radius:12px;padding:.5rem .8rem;font-size:.92rem!important}
footer{border-top:2px solid var(--line);padding:1.2rem 1rem 2rem;color:var(--muted);font-size:.92rem}
footer p{margin:.3rem 0}
.btn{display:inline-flex;align-items:center;min-height:44px;padding:0 1.2rem;border-radius:16px;border:2px solid var(--green-d);border-bottom-width:5px;background:var(--green);color:#fff;text-decoration:none;font-weight:800;margin:.4rem 0}
@media (prefers-color-scheme:dark){:root{--ink:#e3e8f0;--muted:#9aa4b5;--line:#2c3546;--bg:#151b26;--blue-l:#1f2b3d;--blue-d:#8ab9ec;--green-d:#8ab9ec}body{background-image:none}.legal-version{background:#1b2230}}
</style>
</head>
<body>
<header><div class="inner">
<a class="brand" href="${base}"><img src="${base}img/icon-192.png" alt="" width="44" height="44">برفی · Barfi</a>
<h1>${escapeHtml(en.title)}</h1>
<p>${escapeHtml(en.effective)}</p>
<nav class="langs" aria-label="${escapeHtml(chrome.languages)}">${langLinks}</nav>
</div></header>
<main>
${LEGAL_LANGS.map((l) => version(doc[l])).join("\n")}
</main>
<footer><div class="inner">
<p>${otherLinks}</p>
<p>${escapeHtml(chrome.contact)}: <a href="mailto:${CONTACT_EMAIL}" dir="ltr">${CONTACT_EMAIL}</a></p>
<a class="btn" href="${base}">${escapeHtml(chrome.backToApp)}</a>
</div></footer>
</body>
</html>
`;
}
