// node reel.mjs <outdir> [size=360] [fps=15] [view=reel] [clip1,clip2,...]
// Frames of Zaid's clips with faces (faces.js) and confetti (confetti.js) in headless Chromium (swiftshader):
// outdir/<clip>/f####.png, resumable (skips frames already written; a clip is finished once outdir/<clip>/done exists).
// Serves art3d/ via page.route; three.js from $THREE_DIR (default: /workspace/work/tools-zaid/pw/node_modules/three).
import { chromium } from 'playwright'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const ROOT = process.env.ART_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const THREE = process.env.THREE_DIR || '/workspace/work/tools-zaid/pw/node_modules/three';
const [outdir, size = '360', fps = '15', view = 'reel', clipsArg = ''] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage', '--js-flags=--max-old-space-size=512'] });
const p = await b.newPage({ viewport: { width: +size, height: +size } });
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.png': 'image/png' };
await p.route('http://art/**', async (r) => {
  const u = new URL(r.request().url()); const f = u.pathname.startsWith('/three/') ? path.join(THREE, u.pathname.slice(7)) : path.join(ROOT, u.pathname);
  if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: 'nf' });
  r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': mime[path.extname(f)] || 'application/octet-stream' } });
});
const errs = []; const events = [];
p.on('console', (m) => { const t = m.text(); if (/EVENT/.test(t)) events.push(t); else if (/rror/.test(t)) console.log('C:', t.slice(0, 160)); });
p.on('pageerror', (e) => { errs.push(e.message); console.log('E:', e.message.slice(0, 300)); });
await p.goto(`http://art/web/zaid-anim.html?who=zaid&s=${size}`);
await p.waitForFunction(() => document.title === 'done', null, { timeout: 100000 });
const info = await p.evaluate(() => window.clipInfo);
const clips = (clipsArg ? clipsArg.split(',') : Object.keys(info)).filter((c) => !fs.existsSync(`${outdir}/${c}/done`));
const t0 = Date.now(); const budget = +(process.env.BUDGET_MS || 95000);
for (const name of clips) {
  fs.mkdirSync(`${outdir}/${name}`, { recursive: true }); const n = Math.round(info[name] * fps); const seen = [];
  for (let i = 0; i < n; i++) {
    if (Date.now() - t0 > budget) { console.log('BUDGET', name, i); await b.close(); process.exit(0); }
    const fn = `${outdir}/${name}/f${String(i).padStart(4, '0')}.png`;
    if (fs.existsSync(fn)) { await p.evaluate(([nm, t, v]) => window.seek(nm, t, v), [name, i / fps, view]); continue; }
    const url = await p.evaluate(([nm, t, v]) => window.seek(nm, t, v), [name, i / fps, view]);
    seen.push(await p.evaluate(() => window.face()));
    fs.writeFileSync(fn + '.tmp', Buffer.from(url.split(',')[1], 'base64')); fs.renameSync(fn + '.tmp', fn);
  }
  fs.writeFileSync(`${outdir}/${name}/done`, JSON.stringify({ faces: [...new Set(seen)], events: events.filter((e) => e.includes(name)) }));
  console.log('FRAMES', name, n, [...new Set(seen)].join(' '));
}
console.log('pageerrors', errs.length); await b.close();
