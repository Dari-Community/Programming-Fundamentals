// usage: node still.mjs <glb> <out.png> <clip> <t1,t2,...> [views=q] [size=360]
import { chromium } from 'playwright'; import fs from 'fs';
const [glb,out,clip,ts,views='q',size='360']=process.argv.slice(2);
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:+size,height:+size}});p.on('pageerror',e=>console.log('E:',e.message));
await p.goto(`http://localhost:8765/anim.html?f=${glb}&s=${size}`);await p.waitForFunction(()=>document.title==='done',null,{timeout:120000});
const imgs=[];for(const v of views.split(','))for(const t of ts.split(',')){imgs.push(await p.evaluate(([c,t,v])=>window.seek(c,+t,v),[clip,t,v]));}
const html=`<body style="margin:0;display:flex;flex-wrap:wrap;width:${size*ts.split(',').length}px">${imgs.map(u=>`<img src="${u}" width=${size}>`).join('')}</body>`;
const p2=await b.newPage({viewport:{width:size*ts.split(',').length,height:size*views.split(',').length}});await p2.setContent(html);await p2.screenshot({path:out});
await b.close();
