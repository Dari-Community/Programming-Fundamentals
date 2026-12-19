// usage: node rig.mjs <glb> <outdir> [fps=30] [size=640] [view=q]
// Loads the GLB in three.js (anim.html), logs clips, and writes PNG frames for every clip.
import { chromium } from 'playwright'; import fs from 'fs';
const [glb, outdir, fps='30', size='640', view='q'] = process.argv.slice(2);
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:+size,height:+size}});
p.on('console',m=>console.log('C:',m.text().slice(0,200)));p.on('pageerror',e=>console.log('E:',e.message.slice(0,300)));
await p.goto(`http://localhost:8765/anim.html?f=${glb}&s=${size}`);
await p.waitForFunction(()=>document.title==='done',null,{timeout:120000});
const info=await p.evaluate(()=>window.clipInfo);
const only=process.env.CLIPS?process.env.CLIPS.split(','):null;const F0=+(process.env.F0||0),F1=+(process.env.F1||1e9);const VIEW=process.env.VIEW||view;
for(const [name,dur] of Object.entries(info)){
  if(only&&!only.includes(name))continue;
  fs.mkdirSync(`${outdir}/${name}`,{recursive:true});
  const n=Math.round(dur*fps);
  for(let i=F0;i<Math.min(n,F1);i++){
    const url=await p.evaluate(([nm,t,v])=>window.seek(nm,t,v),[name,i/fps,VIEW]);
    fs.writeFileSync(`${outdir}/${name}/f${String(i).padStart(4,'0')}.png`,Buffer.from(url.split(',')[1],'base64'));
  }
  console.log('FRAMES',name,n);
}
await b.close();
