// usage: node rec.mjs <who> <outdir> [fps=15] [size=480]   env: PORT (8791), CLIPS=a,b  VIEW=q  T=t1,t2 (stills only)
// Loads web/kid-faces-preview.html (art3d/ served as web root, three at /three) and writes PNG frames per clip.
import { chromium } from 'playwright'; import fs from 'fs';
const [who, outdir, fps = '15', size = '480'] = process.argv.slice(2); const PORT = process.env.PORT || 8791;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: +size, height: +size } });
const errs = []; p.on('pageerror', (e) => { errs.push(e.message); console.log('E:', e.message.slice(0, 300)); });
p.on('console', (m) => { const t = m.text(); if (!t.startsWith('EVENT')) console.log('C:', t.slice(0, 200)); else events.push(t); });
const events = [];
await p.goto(`http://localhost:${PORT}/web/kid-faces-preview.html?who=${who}&s=${size}${process.env.Q || ''}`);
await p.waitForFunction(() => document.title === 'done', null, { timeout: 120000 });
const info = await p.evaluate(() => window.clipInfo);
const only = process.env.CLIPS ? process.env.CLIPS.split(',') : Object.keys(info); const VIEW = process.env.VIEW || 'q';
for (const name of only) {
  fs.mkdirSync(`${outdir}/${name}`, { recursive: true });
  const ts = process.env.T ? process.env.T.split(',').map(Number) : [...Array(Math.round(info[name] * fps)).keys()].map((i) => i / fps);
  const faces = [];
  for (let i = 0; i < ts.length; i++) {
    const url = await p.evaluate(([nm, t, v]) => window.seek(nm, t, v), [name, ts[i], VIEW]);
    faces.push(await p.evaluate(() => window.face()));
    fs.writeFileSync(`${outdir}/${name}/f${String(i).padStart(4, '0')}.png`, Buffer.from(url.split(',')[1], 'base64'));
  }
  fs.writeFileSync(`${outdir}/${name}/faces.json`, JSON.stringify(faces));
  console.log('FRAMES', name, ts.length, 'faces', [...new Set(faces)].join(' '));
}
console.log('EVENTS', events.length, 'ERRORS', errs.length);
await b.close();
