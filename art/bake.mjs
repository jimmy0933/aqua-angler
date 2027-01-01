// node art/bake.mjs [fish|scene|turn|face] [id...]：用 Chromium 重新產生 app/src/main/assets 裡的圖
import http from 'http';import fs from 'fs';import path from 'path';import{createRequire}from'module';
const require=createRequire(import.meta.url),{chromium}=require('playwright');
const root=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..'),A=root+'/app/src/main/assets';
const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]));if(!f.startsWith(root)||!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':f.endsWith('.html')?'text/html':f.endsWith('.js')?'text/javascript':'application/octet-stream'});r.end(fs.readFileSync(f))}).listen(0);
const url=`http://localhost:${srv.address().port}/art/`,[what='fish',...ids]=process.argv.slice(2);
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const save=(f,d)=>{fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,Buffer.from(d.split(',')[1],'base64'))};
const open=async h=>{const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message,(e.stack||'').split('\n')[1]));p.on('console',m=>m.type()==='error'&&console.log(m.text()));await p.goto(url+h);return p};
if(what==='fish'){const p0=await open('bake.html'),all=await p0.evaluate(()=>SP.map(s=>s.id)),list=ids.length?ids:all,mf=A+'/fish.json',meta=fs.existsSync(mf)?JSON.parse(fs.readFileSync(mf)):{};
  // 物種資料也一併輸出，App 讀同一份
  const info=await p0.evaluate(()=>SP.map(s=>({id:s.id,name:s.name,r:s.r,len:s.len,spd:s.spd,turtle:s.kind==='turtle',glow:s.glow||'',fact:s.fact,egg:s.kind==='turtle'?'#fff3dc':blend((s.art.c||['','#ffffff'])[1],'#ffffff',.55)})));
  fs.mkdirSync(A,{recursive:true});fs.writeFileSync(A+'/species.json',JSON.stringify(info,null,0).replace(/\},\{/g,'},\n{'));
  const q=[...list];await Promise.all([p0,await open('bake.html'),await open('bake.html'),await open('bake.html')].map(async p=>{let id;while(id=q.shift()){const r=await p.evaluate(i=>bakeAll(i),id);save(`${A}/fish/${id}.webp`,r.tex);save(`${A}/fish/${id}_n.webp`,r.nrm);save(`${A}/hero/${id}.webp`,r.hero);fs.writeFileSync(`${A}/fish/${id}.dim`,Buffer.from(r.dim));meta[id]=r.meta;if(ids.length)console.log(id,r.size)}}));
  fs.writeFileSync(mf,JSON.stringify(Object.fromEntries(all.filter(i=>meta[i]).map(i=>[i,meta[i]]))).replace(/\},"(\w+)":\{"(amp|t)"/g,'},\n"$1":{"$2"'))}
else if(what==='turn'){const p=await open('bake.html');for(const id of ids){const d=await p.evaluate(i=>turn(i,[0,-.5,-1.1,-1.57,-2.1,-2.7]),id);fs.writeFileSync(`${process.env.OUT||'.'}/turn_${id}.png`,Buffer.from(d.split(',')[1],'base64'))}}
else if(what==='face'){const ps=await Promise.all([0,1,2,3].map(()=>open('bake.html'))),L=JSON.parse(process.env.FACES),q=[...ids];await Promise.all(ps.map(async p=>{let id;while(id=q.shift()){const d=await p.evaluate(([i,l,z])=>faces(i,l,z),[id,L,+(process.env.ZOOM||1)]);fs.writeFileSync(`${process.env.OUT||'.'}/face_${id}.png`,Buffer.from(d.split(',')[1],'base64'))}}))}
else{const p=await open('scene.html');const o=await p.evaluate(()=>bakeScene());for(const[k,d]of Object.entries(o.img))save(`${A}/scene/${k}.webp`,d);fs.writeFileSync(A+'/scene.json',JSON.stringify(o.meta));console.log(Object.entries(o.img).map(([k,d])=>k+' '+(d.length*.75/1024|0)+'K').join(', '))}
await b.close();srv.close();
