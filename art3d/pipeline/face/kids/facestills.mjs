import { chromium } from 'playwright'; import fs from 'fs';
const [who, out, size = '360', view = 'face'] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: +size, height: +size } }); p.on('pageerror', (e) => console.log('E:', e.message));
await p.goto(`http://localhost:${process.env.PORT || 8791}/web/kid-faces-preview.html?who=${who}&s=${size}&confetti=0`);
await p.waitForFunction(() => document.title === 'done', null, { timeout: 120000 });
fs.mkdirSync(out, { recursive: true });
for (const f of ['neutral', 'smile', 'smile_blink', 'grin', 'grin_blink', 'laugh', 'blink', 'sad', 'sad_blink', 'surprised']) {
  await p.evaluate((f) => window.pinFace(f), f);
  const url = await p.evaluate(([v]) => window.seek('idle_1', 0, v), [view]);
  fs.writeFileSync(`${out}/${f}.png`, Buffer.from(url.split(',')[1], 'base64'));
}
console.log('OK'); await b.close();
