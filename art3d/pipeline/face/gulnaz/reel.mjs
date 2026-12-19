// node reel.mjs <outdir> <size> <fps> <view> clip1,clip2,...   frames -> outdir/<clip>/f####.png (serves art3d/ via page.route)
import { chromium } from 'playwright'; import fs from 'fs'; import path from 'path';
const ROOT='/workspace/work/barfi-3d-gulnaz/art3d', THREE='/workspace/work/barfi/node_modules/three';
const [outdir,size='360',fps='15',view='hero',clipsArg='',extra='']=process.argv.slice(2);
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage','--js-flags=--max-old-space-size=512']});
const p=await b.newPage({viewport:{width:+size,height:+size}});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.glb':'model/gltf-binary','.jpg':'image/jpeg','.png':'image/png'};
await p.route('http://art/**',async r=>{const u=new URL(r.request().url());let f=u.pathname.startsWith('/three/')?path.join(THREE,u.pathname.slice(7)):path.join(ROOT,u.pathname);
  if(!fs.existsSync(f)){return r.fulfill({status:404,body:'nf'});} r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':mime[path.extname(f)]||'application/octet-stream'}});});
const errs=[];p.on('console',m=>{const t=m.text();if(/EVENT|FIT|rror/.test(t))console.log('C:',t.slice(0,160));});p.on('pageerror',e=>{errs.push(e.message);console.log('E:',e.message.slice(0,300));});
await p.goto(`http://art/web/gulnaz-anim.html?s=${size}${extra}`);
await p.waitForFunction(()=>document.title==='done',null,{timeout:110000});
const info=await p.evaluate(()=>window.clipInfo);
const clips=(clipsArg?clipsArg.split(','):Object.keys(info)).filter(c=>!fs.existsSync(`${outdir}/${c}/done`));
const faces={};
for(const name of clips){
  fs.mkdirSync(`${outdir}/${name}`,{recursive:true}); const n=Math.round(info[name]*fps); faces[name]=[];
  for(let i=0;i<n;i++){
    const fn=`${outdir}/${name}/f${String(i).padStart(4,'0')}.png`;
    if(fs.existsSync(fn)){await p.evaluate(([nm,t,v])=>window.seek(nm,t,v,true),[name,i/fps,view]);continue;}
    const url=await p.evaluate(([nm,t,v])=>window.seek(nm,t,v),[name,i/fps,view]);
    faces[name].push(await p.evaluate(()=>window.face()));
    fs.writeFileSync(fn+'.tmp',Buffer.from(url.split(',')[1],'base64'));fs.renameSync(fn+'.tmp',fn);
  }
  fs.writeFileSync(`${outdir}/${name}/done`,'1');
  console.log('FRAMES',name,n,[...new Set(faces[name])].join(' '));
}
fs.writeFileSync(`${outdir}/faces_seen.json`,JSON.stringify(faces));
console.log('pageerrors',errs.length); await b.close();
