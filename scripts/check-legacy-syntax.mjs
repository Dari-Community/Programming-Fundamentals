// Checks the Android build (npm run build:android) for JavaScript the oldest supported WebView cannot parse.
// Capacitor 9 supports Chrome 60+: the legacy chunks (loaded there) may use ES2017 and object rest/spread (Chrome 60),
// but nothing newer (async iteration, optional catch binding, ?. and ??, newer regex features); the page must carry the
// nomodule loader that picks them.
//   node scripts/check-legacy-syntax.mjs [dist]
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "acorn";

const dist = process.argv[2] ?? "dist";
const assets = join(dist, "assets");
const legacy = readdirSync(assets).filter((f) => f.endsWith(".js") && f.includes("-legacy"));
const problems = [];
if (!legacy.some((f) => f.startsWith("polyfills-legacy"))) problems.push("no polyfills-legacy chunk (was it built with BARFI_ANDROID=1?)");
if (!legacy.some((f) => f.startsWith("index-legacy"))) problems.push("no index-legacy entry chunk");
/** Nodes Chrome 60 cannot run although they parse as ES2018. */
function tooNew(node) {
  if (node.type === "ForOfStatement" && node.await) return "for await (Chrome 63)";
  if ((node.type === "FunctionDeclaration" || node.type === "FunctionExpression") && node.async && node.generator) return "async generator (Chrome 63)";
  if (node.type === "Literal" && node.regex) {
    const { pattern, flags } = node.regex;
    if (flags.includes("s")) return "regex s flag (Chrome 62)";
    if (/\(\?<[=!]/.test(pattern)) return "regex lookbehind (Chrome 62)";
    if (/\(\?<[A-Za-z]/.test(pattern)) return "regex named group (Chrome 64)";
    if (/\\[pP]\{/.test(pattern) && flags.includes("u")) return "regex property escape (Chrome 64)";
  }
  return null;
}
function walk(node, f) {
  if (!node || typeof node.type !== "string") return;
  const bad = tooNew(node);
  if (bad) problems.push(`${f}: ${bad} at ${node.start}`);
  for (const k of Object.keys(node)) {
    const v = node[k];
    if (Array.isArray(v)) v.forEach((x) => walk(x, f));
    else if (v && typeof v === "object" && typeof v.type === "string") walk(v, f);
  }
}
for (const f of legacy) {
  try { walk(parse(readFileSync(join(assets, f), "utf8"), { ecmaVersion: 2018, sourceType: "script" }), f); }
  catch (e) { problems.push(`${f}: ${e.message}`); }
}
// WebViews from Chrome 64 pass the modern check and load the modern chunks: ES2018 modules plus import() and
// import.meta (Chrome 63/64), but no ?. ?? (Chrome 80), optional catch binding (66) or BigInt (67).
function tooNewModern(node) {
  if (node.type === "ChainExpression") return "optional chaining (Chrome 80)";
  if (node.type === "LogicalExpression" && node.operator === "??") return "nullish coalescing (Chrome 80)";
  if (node.type === "CatchClause" && !node.param) return "optional catch binding (Chrome 66)";
  if (node.type === "Literal" && node.bigint) return "BigInt (Chrome 67)";
  return null;
}
for (const f of readdirSync(assets).filter((x) => x.endsWith(".js") && !x.includes("-legacy"))) {
  try {
    const seen = new Set();
    const visit = (node) => {
      if (!node || typeof node.type !== "string") return;
      const bad = tooNewModern(node);
      if (bad && !seen.has(bad)) { seen.add(bad); problems.push(`${f} (modern chunk): ${bad} at ${node.start}`); }
      for (const k of Object.keys(node)) {
        const v = node[k];
        if (Array.isArray(v)) v.forEach(visit); else if (v && typeof v === "object" && typeof v.type === "string") visit(v);
      }
    };
    visit(parse(readFileSync(join(assets, f), "utf8"), { ecmaVersion: 2020, sourceType: "module" }));
  } catch (e) { problems.push(`${f} (modern chunk, Chrome 64+): ${e.message}`); }
}
const html = readFileSync(join(dist, "index.html"), "utf8");
if (!html.includes('id="vite-legacy-entry"')) problems.push("index.html has no legacy entry");
if (problems.length) { console.error(`Old-WebView check failed:\n- ${problems.join("\n- ")}`); process.exit(1); }
console.log(`Old-WebView check passed: ${legacy.length} legacy chunks run on Chrome 60+, and the modern chunks are ES2018 (Chrome 64+).`);
