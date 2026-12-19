// usage: node rec.mjs model.glb outdir view clip1[:seconds] clip2 ...  -> outdir/<clip>/f%04d.png
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'
import { createRequire } from 'node:module'
const { chromium } = createRequire('/tmp/pw/')('playwright')
const [model, outdir, view, ...clipArgs] = process.argv.slice(2)
const FPS = +(process.env.FPS ?? 24)
const roots = { '/three/': '/tmp/pw/node_modules/three/', '/m/': path.dirname(path.resolve(model)) + '/', '/': '/workspace/work/3d/m2m-run/viewer/' }
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(new URL(q.url, 'http://x').pathname)
  const pre = Object.keys(roots).find(p => u.startsWith(p)); const f = roots[pre] + u.slice(pre.length) || 'index.html'
  const file = u === '/' ? roots['/'] + 'index.html' : f
  if (!fs.existsSync(file)) { s.writeHead(404); s.end(); return }
  s.writeHead(200, { 'Content-Type': file.endsWith('.js') ? 'text/javascript' : file.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); fs.createReadStream(file).pipe(s)
}).listen(9351)
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: 640, height: 640 } })
p.on('pageerror', e => console.log('PE', e.message)); p.on('console', m => { if (m.type() === 'error') console.log('CE', m.text()) })
await p.goto('http://127.0.0.1:9351/'); await p.waitForFunction(() => window.ready)
const list = await p.evaluate(async ([u, v]) => await window.setup(u, v), ['/m/' + path.basename(model), view])
const durs = Object.fromEntries(list.map(c => [c.name, c.duration]))
for (const ca of clipArgs) {
  const [name, secs] = ca.split(':')
  const D = durs[name]; if (D === undefined) { console.log('missing', name); continue }
  const total = secs ? +secs : D
  const SAMPLES = +(process.env.SAMPLES ?? 0)
  const n = SAMPLES || Math.round(total * FPS)
  const dir = path.join(outdir, name); fs.mkdirSync(dir, { recursive: true })
  for (let i = 0; i < n; i++) {
    const t = SAMPLES ? D * i / SAMPLES : (i / FPS) % D
    const url = await p.evaluate(([nm, tt]) => window.renderAt(nm, tt), [name, t])
    fs.writeFileSync(path.join(dir, `f${String(i).padStart(4, '0')}.png`), Buffer.from(url.split(',')[1], 'base64'))
  }
  console.log(name, D.toFixed(3), n, 'frames')
}
await b.close(); srv.close()
