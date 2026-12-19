import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'
import { createRequire } from 'node:module'
const { chromium } = createRequire('/tmp/pw/')('playwright')
const DIST='/workspace/work/3d/m2m/dist-mcp'
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css'}
http.createServer((req,res)=>{let f=path.join(DIST,decodeURIComponent(new URL(req.url,'http://x').pathname));if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){console.log('404',req.url);res.writeHead(404);res.end();return}res.writeHead(200,{'Content-Type':MIME[path.extname(f)]??'application/octet-stream'});fs.createReadStream(f).pipe(res)}).listen(9341)
const b=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']})
const p=await b.newPage()
p.on('console',m=>console.log('C',m.type(),m.text().slice(0,300)));p.on('pageerror',e=>console.log('PE',e.message))
await p.goto('http://127.0.0.1:9341/mcp-bridge.html')
await new Promise(r=>setTimeout(r,20000))
console.log('ready?',await p.evaluate(()=>window.m2m_ready))
await b.close();process.exit(0)
