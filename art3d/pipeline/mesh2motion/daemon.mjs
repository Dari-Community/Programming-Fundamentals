// Long-lived headless Chromium running the Mesh2Motion bridge page.
// POST /call {fn, args}            -> window.m2m[fn](args)
// POST /upload {path}              -> setInputFiles('#model-upload')
// POST /export {args, out}         -> export_model + save download
// POST /eval {code}                -> page.evaluate(new Function body, async)
// POST /shot {args, out}           -> capture() and write PNG
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
const require = createRequire('/tmp/pw/')
const { chromium } = require('playwright')

const DIST = '/workspace/work/3d/m2m/dist-mcp'
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.glb': 'model/gltf-binary', '.png': 'image/png', '.json': 'application/json', '.mp4': 'video/mp4', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.jpg': 'image/jpeg', '.fbx': 'application/octet-stream' }
const stat = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  let f = path.join(DIST, p)
  if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] ?? 'application/octet-stream' })
  fs.createReadStream(f).pipe(res)
})
await new Promise(r => stat.listen(9331, '127.0.0.1', r))

const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] })
const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, acceptDownloads: true })
const page = await ctx.newPage()
const logs = []
page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') logs.push(`[${m.type()}] ${m.text()}`.slice(0, 400)) })
page.on('pageerror', e => logs.push('[pageerror] ' + e.message))
page.on('dialog', d => { logs.push('[dialog] ' + d.message()); d.dismiss().catch(() => {}) })
await page.goto('http://127.0.0.1:9331/mcp-bridge.html', { waitUntil: 'load', timeout: 120000 })
await page.waitForFunction(() => window.m2m_ready === true, undefined, { timeout: 120000 })
console.log('ready')

const body = req => new Promise(r => { let d = ''; req.on('data', c => d += c); req.on('end', () => { try { r(d ? JSON.parse(d) : {}) } catch { r({}) } }) })
const ctl = http.createServer(async (req, res) => {
  const b = await body(req)
  const send = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)) }
  const mark = logs.length
  try {
    let out
    const u = req.url
    if (u === '/call') {
      out = await page.evaluate(async ([n, a]) => await window.m2m[n](a), [b.fn, b.args ?? {}])
    } else if (u === '/upload') {
      const before = await page.evaluate(() => window.m2m.get_counters())
      await page.setInputFiles('#model-upload', b.path)
      await page.evaluate(async (bf) => await window.m2m.wait_for_counter({ counter: 'model_loaded', above: bf.model_loaded, label: 'model load', timeout_ms: 110000 }), before)
      out = await page.evaluate(() => window.m2m.status())
    } else if (u === '/export') {
      const dl = page.waitForEvent('download', { timeout: 600000 })
      const r = await page.evaluate(async a => await window.m2m.export_model(a), b.args)
      const d = await dl
      await d.saveAs(b.out)
      out = { ...r, saved: b.out, size: fs.statSync(b.out).size }
    } else if (u === '/eval') {
      out = await page.evaluate(async code => await (new Function('return (async () => {' + code + '})()'))(), b.code)
    } else if (u === '/shot') {
      const r = await page.evaluate(async a => await window.m2m.capture(a), b.args ?? {})
      fs.writeFileSync(b.out, Buffer.from(r.image.split(',')[1], 'base64'))
      delete r.image
      out = r
    } else if (u === '/sheet') {
      const r = await page.evaluate(async a => await window.m2m.animation_sheet(a), b.args ?? {})
      fs.writeFileSync(b.out, Buffer.from(r.image.split(',')[1], 'base64'))
      delete r.image
      out = r
    } else if (u === '/logs') {
      out = logs.slice(-30)
    } else if (u === '/quit') {
      send(200, { bye: true }); await browser.close(); process.exit(0)
    }
    send(200, { ok: true, out, logs: logs.slice(mark) })
  } catch (e) {
    send(500, { ok: false, error: String(e.message ?? e).slice(0, 3000), logs: logs.slice(mark) })
  }
})
ctl.listen(9332, '127.0.0.1')
