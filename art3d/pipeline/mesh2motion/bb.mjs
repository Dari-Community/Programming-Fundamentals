import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'
import { createRequire } from 'node:module'
const { chromium } = createRequire('/tmp/pw/')('playwright')
const model = process.argv[2]
const roots = { '/three/': '/tmp/pw/node_modules/three/', '/m/': path.dirname(path.resolve(model)) + '/', '/': '/workspace/work/3d/m2m-run/viewer/' }
const srv = http.createServer((q, s) => { const u = decodeURIComponent(new URL(q.url, 'http://x').pathname); const pre = Object.keys(roots).find(p => u.startsWith(p)); const file = u === '/' ? roots['/'] + 'index.html' : roots[pre] + u.slice(pre.length); if (!fs.existsSync(file)) { s.writeHead(404); s.end(); return } s.writeHead(200, { 'Content-Type': file.endsWith('.js') ? 'text/javascript' : file.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); fs.createReadStream(file).pipe(s) }).listen(9352)
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await b.newPage(); await p.goto('http://127.0.0.1:9352/'); await p.waitForFunction(() => window.ready)
const list = await p.evaluate(async u => await window.setup(u), '/m/' + path.basename(model))
for (const c of list) { const r = []; for (let i = 0; i < 6; i++) r.push(await p.evaluate(([n, t]) => window.bbox(n, t), [c.name, c.duration * i / 6])); console.log(c.name, 'minY', r.map(x => x[0][1].toFixed(2)).join(' '), 'maxY', r.map(x => x[1][1].toFixed(2)).join(' ')) }
await b.close(); srv.close()
