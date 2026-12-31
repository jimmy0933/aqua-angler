const $=id=>document.getElementById(id),rnd=(a,b)=>a+Math.random()*(b-a),pickOf=a=>a[Math.random()*a.length|0];
const FONT='Huninn,"Noto Sans TC",sans-serif';
let ents=[],foods=[],bubbles=[],floats=[],drops=[],fishing=false;
const modalOpen=()=>!!document.querySelector('.modal.show');
function toast(m){const t=$('toast');t.textContent=m;t.classList.add('show');clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove('show'),2400)}
function float(x,y,s,col='#fff',t=1.4){floats.push({x,y,s,col,t,t0:t})}

// ================= 魚缸行為 =================
const adultPx=sp=>(34+sp.len*1.7)*(sp.kind==='turtle'?1.12:1);
// 剛出生約成魚的 28%，釣到的幼魚約 55%，吃飽到 g=1 才是成魚大小
const growK=g=>.1+.9*g;
const sizeOf=e=>Math.max(17,adultPx(e.sp)*SCALE*e.sc*growK(e.vg)*(.8+.34*e.z));
const topY=()=>FG.on?150:tank?172:120;
function mkEnt(f){const sp=BYID[f.id],d=Math.random()<.5?-1:1;return{f,sp,vg:f.g,x:rnd(50,W-50),y:rnd(110,Math.max(140,FLOOR-40)),z:Math.random(),vx:0,vy:0,flip:d,dirT:d,ang:0,tx:0,ty:0,tm:0,full:0,fedAt:-999,ph:rnd(0,9),sc:rnd(.94,1.1),sw:1,sv:rnd(.85,1.15),lbl:0,want:null,shake:0}}
function rebuild(){ents=inTank(tank).map(mkEnt)}
function pickTarget(e){const tt=e.sp.kind==='turtle',lo=tt?H*.36:topY()+14,hi=FLOOR+(tt?26:4);e.tx=rnd(40,W-40);e.ty=rnd(lo,Math.max(lo+20,hi));e.tm=rnd(2.5,7)}
function eat(e){const g=tank?1:e.sp.r+1;e.full=tank?rnd(8,14):rnd(25,40);e.fedAt=T;S.coins+=g;float(e.x,e.y-18,'+'+g,'#ffe27a');sfx.coin();if(Math.random()<.3)say('好好吃！',1);
  if(e.f.g<1){e.f.g=Math.min(1,e.f.g+.1);if(e.f.g>=1){float(e.x,e.y-44,'長大了！','#aef5c0',2.2);sfx.chime();say(e.sp.name+'長大了！好棒喔！')}}if(tank)addLove(e);updHud();save()}
function updateEnts(dt){
  for(const e of ents){
    e.tm-=dt;e.full-=dt;e.lbl-=dt;e.shake-=dt;e.vg+=(e.f.g-e.vg)*Math.min(1,dt*2.5);const L=sizeOf(e);let target=null;
    if(e.full<=0&&foods.length){let bd=1e9;for(const f of foods){const d=Math.hypot(f.x-e.x,f.y-e.y);if(d<bd){bd=d;target=f}}}
    let tx=e.tx,ty=e.ty,sp=e.sp.spd*SCALE*.8*e.sv;
    if(target){tx=target.x;ty=target.y;sp*=2.2;if(Math.hypot(tx-e.x,ty-e.y)<L*.42+6){foods.splice(foods.indexOf(target),1);eat(e)}}
    else if(e.mate>0){const n=nestPos();tx=n.x+e.side*L*.55;ty=n.y-60*n.k;sp*=1.8;e.mate-=dt}
    else if(e.tm<=0||Math.hypot(tx-e.x,ty-e.y)<14)pickTarget(e);
    const dx=tx-e.x,dy=ty-e.y,d=Math.hypot(dx,dy)||1;let vx=dx/d*sp,vy=dy/d*sp*.7;
    for(const o of ents){if(o===e)continue;const ox=e.x-o.x,oy=(e.y-o.y)*1.4,od=Math.hypot(ox,oy),md=(L+sizeOf(o))*.42;if(od<md&&od>.01){const q=sp*.6*(1-od/md);vx+=ox/od*q;vy+=oy/od*q}}
    const k=Math.min(1,dt*1.8);e.vx+=(vx-e.vx)*k;e.vy+=(vy-e.vy)*k;e.x+=e.vx*dt;e.y+=e.vy*dt;
    const m=Math.min(L*.5,W*.3);if(e.x<m){e.x=m;e.vx=Math.abs(e.vx)}if(e.x>W-m){e.x=W-m;e.vx=-Math.abs(e.vx)}
    const yt=topY(),yb=FLOOR+(e.sp.kind==='turtle'?34:12)+e.z*16;if(e.y<yt){e.y=yt;e.vy=Math.abs(e.vy)}if(e.y>yb){e.y=yb;e.vy=-Math.abs(e.vy)*.5}
    const mv=Math.hypot(e.vx,e.vy)/(e.sp.spd*SCALE*.8);if(Math.abs(e.vx)>5)e.dirT=e.vx>0?1:-1;
    e.flip+=(e.dirT-e.flip)*Math.min(1,dt*6);
    const tilt=clamp(Math.atan2(e.vy,Math.max(Math.abs(e.vx),14)),-.45,.45);e.ang+=(tilt*e.dirT-e.ang)*Math.min(1,dt*5);
    e.sw=.4+Math.min(1.2,mv)*.7;e.ph+=dt*(.5+Math.min(2,mv))}
  for(const f of foods){f.y=Math.min(FLOOR+22+f.k*20,f.y+26*dt);f.x+=Math.sin(T*2+f.k*9)*5*dt;f.age+=dt}foods=foods.filter(f=>f.age<30);
  airT-=dt;if(airT<=0){airT=rnd(.18,.5);if(Math.random()<.2)sfx.bubble(.25);bubbles.push({x:W*.93+rnd(-3,3),y:FLOOR+20,r:rnd(1.4,4.2),v:rnd(40,80),ph:rnd(0,9)})}
  if(!tank&&S.decor.includes('chest')){chestT-=dt;if(chestT<=0){chestT=rnd(2.5,5.5);for(let i=0;i<4;i++)bubbles.push({x:decorX('chest')+rnd(-8,8),y:FLOOR+(H-FLOOR)*.34-40,r:rnd(1.4,3.6),v:rnd(35,70),ph:rnd(0,9)});sfx.bubble(.5)}}
  breedT-=dt;if(breedT<=0){breedT=rnd(45,75);if(!FG.on&&!tank)tryBreed()}
  if(tank)updateNursery(dt)}
let airT=0,breedT=40,chestT=2;
function updateCommon(dt,y0){for(const b of bubbles){b.y-=b.v*dt;b.x+=Math.sin(T*3+b.ph)*10*dt}bubbles=bubbles.filter(b=>b.y>y0+4);
  for(const s of snow){s.y-=s.v*dt*.5;if(s.y<y0){s.y=H;s.x=rnd(0,W)}}for(const f of floats){f.t-=dt;f.y-=24*dt}floats=floats.filter(f=>f.t>0)}
function tryBreed(){const by={};for(const e of ents)if(!e.guest&&e.f.g>=1&&T-e.fedAt<120)(by[e.sp.id]=by[e.sp.id]||[]).push(e);
  const ids=Object.keys(by).filter(k=>by[k].length>=2);if(!ids.length||inTank(0).length>=S.cap)return;const id=pickOf(ids),sp=BYID[id];if(Math.random()>[.7,.55,.4,.25,.12][sp.r])return;
  const p=by[id][0],nf={id,g:.25},n=mkEnt(nf);S.fishes.push(nf);n.x=p.x;n.y=p.y;ents.push(n);float(p.x,p.y-30,'寶寶誕生！','#ffb8d0',2.6);toast(sp.name+'生了小寶寶！');sfx.chime();say(sp.name+'生寶寶了！好可愛！');updHud();save()}
// ================= 寶寶魚缸 =================
const LOVE=[4,5,6,8,10],HATCH=20000;let nurseT=0,mating=null;
const adults=id=>ents.filter(e=>!e.guest&&e.sp.id===id&&e.f.g>=1);
const nurseRoom=()=>S.cap2-inTank(1).length-S.eggs.reduce((a,e)=>a+e.n,0);
function addLove(e){const id=e.sp.id;if(e.f.g<1||adults(id).length<2)return;const need=LOVE[e.sp.r],v=Math.min(need,(S.love[id]||0)+1);S.love[id]=v;for(let i=0;i<3;i++)bubbles.push({x:e.x+rnd(-12,12),y:e.y-14,r:rnd(5,8),v:rnd(30,55),ph:rnd(0,9),h:1});if(v>=need){sfx.chime();say(e.sp.name+'的愛心集滿了！要下蛋囉！')}}
function updateNursery(dt){
  if(mating&&(mating.t-=dt)<=0){const{id,a,b}=mating;mating=null;a.mate=b.mate=0;if(ents.includes(a)&&ents.includes(b)&&nurseRoom()>0){const r=BYID[id].r,n=Math.min(nurseRoom(),r>=3?1:1+(Math.random()*3|0));S.love[id]=0;S.eggs.push({id,n,at:Date.now()+HATCH});save();sfx.catch(1);toast('下蛋了！等一下就會孵出來');say('哇，有'+n+'顆蛋！我們一起等寶寶出來！')}}
  nurseT-=dt;if(nurseT>0)return;nurseT=.5;const now=Date.now();
  for(const g of S.eggs.filter(g=>now>=g.at)){S.eggs.splice(S.eggs.indexOf(g),1);const sp=BYID[g.id],p=nestPos();for(let i=0;i<g.n;i++){const nf={id:g.id,g:.2,t:1},e=mkEnt(nf);S.fishes.push(nf);e.x=p.x+rnd(-30,30);e.y=p.y-34*p.k;ents.push(e)}for(let i=0;i<10;i++)bubbles.push({x:p.x+rnd(-40,40),y:p.y-20,r:rnd(3,8),v:rnd(40,90),ph:rnd(0,9),h:i%2});save();updHud();sfx.catch(2);float(p.x,p.y-90*p.k,'寶寶出生了！','#fff',2.8);say(sp.name+'寶寶出生了！有'+g.n+'隻，好可愛！快餵牠們吃飯！')}
  if(!mating&&!FG.on&&S.eggs.length<3)for(const id in S.love){if(!BYID[id]||S.love[id]<LOVE[BYID[id].r])continue;const p=adults(id);if(p.length<2)continue;if(nurseRoom()<=0)break;const[a,b]=p;a.side=-1;b.side=1;a.mate=b.mate=5;mating={id,a,b,t:3.5};break}
  updHint()}
function updHint(){if(!tank)return;const l=inTank(1),by={},ad={};for(const f of l){by[f.id]=(by[f.id]||0)+1;if(f.g>=1)ad[f.id]=(ad[f.id]||0)+1}const two=o=>Object.values(o).some(n=>n>1);
  $('nHint').textContent=S.eggs.length?'蛋在貝殼裡，再等一下下':nurseRoom()<=0?'住滿了，請幾條魚搬回大魚缸':two(ad)?'餵飽一樣的兩條魚，愛心集滿就會下蛋':two(by)?'牠們還小，多餵幾次就會長大':l.length?'還要再一條一樣的魚來作伴':'按「選魚」，請兩條一樣的魚住進來'}
function setTank(t,quiet){if(t===tank)return;tank=t;mating=null;foods=[];bubbles=[];floats=[];document.body.classList.toggle('nurse',!!t);$('tab0').setAttribute('aria-pressed',!t);$('tab1').setAttribute('aria-pressed',!!t);buildTank();rebuild();updHud();updHint();if(!quiet)say(t?'這裡是寶寶魚缸！請兩條一樣的大魚住進來，餵飽牠們，就會生小魚喔！':'這裡是大魚缸！')}
function openMove(){const g=$('moveGrid');g.innerHTML='';const n={};for(const f of S.fishes)n[f.id]=(n[f.id]||0)+1;const list=[...S.fishes].sort((a,b)=>(n[b.id]>1)-(n[a.id]>1)||SP.indexOf(BYID[a.id])-SP.indexOf(BYID[b.id])||b.g-a.g);
  const info=()=>$('moveN').textContent=inTank(1).length+' / '+S.cap2;const my=++openMove.id,cells=[];
  for(const f of list){const sp=BYID[f.id],d=document.createElement('button');d.className='cell';d.innerHTML=`<span class="pic"></span><b>${sp.name}</b><small>${f.g>=1?(n[f.id]>1?'可以配對':'只有一條'):'還是寶寶'}</small>`;const up=()=>{d.classList.toggle('sel',!!f.t);d.setAttribute('aria-pressed',!!f.t)};up();
    d.onclick=()=>{if(!f.t&&nurseRoom()<=0){toast('寶寶魚缸住滿了');say('寶寶魚缸住滿了喔');return}if(f.t&&inTank(0).length>=S.cap){toast('大魚缸住滿了，可以到商店變大');say('大魚缸住滿了喔');return}if(f.t)delete f.t;else f.t=1;save();sfx.click();up();info();rebuild();updHud();updHint();say(f.t?sp.name+'搬進來囉！':sp.name+'回大魚缸了！')};g.appendChild(d);cells.push([d,sp,f.g])}
  info();openM('mMove');say('誰要住進寶寶魚缸呢？選兩條一樣的魚喔！');let i=0;(function step(){if(my!==openMove.id||i>=cells.length)return;const[d,sp,gr]=cells[i++];d.firstChild.appendChild(thumb(sp,96,72,0,Math.max(.4,growK(gr))));requestAnimationFrame(step)})()}
openMove.id=0;
function drawNest(){const p=nestPos();let i=0;const tot=S.eggs.reduce((a,e)=>a+e.n,0);for(const g of S.eggs){const pr=clamp(1-(g.at-Date.now())/HATCH,0,1);for(let k=0;k<g.n;k++,i++)drawEgg(p.x+(i-(tot-1)/2)*Math.min(27,120/tot)*p.k,p.y-(12+(i%2)*7)*p.k,15*p.k,BYID[g.id],pr,i*2)}}
function drawLove(){const seen={};for(const e of ents){const id=e.sp.id;if(seen[id]||e.guest||e.f.g<1||adults(id).length<2)continue;seen[id]=1;const need=LOVE[e.sp.r],v=S.love[id]||0,s=13,w=need*s+14,x=clamp(e.x,w/2+6,W-w/2-6),y=Math.max(168,e.y-sizeOf(e)*.32-20);if(e.lbl>0)continue;cx.fillStyle='rgba(255,255,255,.88)';rr(cx,x-w/2,y-11,w,22,11);cx.fill();for(let i=0;i<need;i++)heart(cx,x-w/2+7+s*(i+.5),y+1,8,i<v?'#ff5f86':'#d9b8c5')}}

function sayFact(sp,e){say('我是'+sp.name+'。'+(e&&e.f.g<1?'我還是寶寶，要多吃東西長大喔！':sp.fact))}

// ================= 釣魚 =================
const BAITS={normal:{name:'普通餌',mult:1},good:{name:'好餌',mult:1.5},top:{name:'極品餌',mult:2.2}};
const BASEW=[58,26,11,4,1],ZONE=[.42,.35,.29,.23,.18],SPEED=[.5,.6,.72,.86,1],LUCK=8;
const F={st:'idle',lx:0,hy:0,ty:0,dep:0,tm:0,sp:null,p:0,dir:1,zc:0,zw:0,t:0,wild:null,tries:2,bait:'normal'},GST={on:false,x:0,y:0,dy:0,done:false};
let wilds=[],jellies=[];
function rollEnv(){const h=new Date().getHours();ENV.tod=h>=5&&h<7?'dawn':h>=7&&h<17?'day':h>=17&&h<19?'dusk':'night';const r=Math.random();ENV.wx=r<.5?'clear':r<.8?'cloud':'rain'}
function envTip(){const n=[];if(ENV.tod==='night')n.push('發光的魚');if(ENV.wx==='rain')n.push('烏龜和河豚');if(ENV.tod==='dawn')n.push('小小魚');return n.length?n.join('、')+'比較容易出現！':'今天很適合釣魚！'}
// 機率：等級權重 × 倍率^等級；同等級裡沒釣過的 ×5。
// 幸運星每釣到一條加一顆，滿 8 顆下一條必定史詩以上（優先給沒釣過的），第三次集滿必定傳說。
function rollSpecies(mult,rand=Math.random){
  const lucky=S.luck>=LUCK;let r=0;
  if(lucky)r=S.luckN>=2||rand()<.25?4:3;
  else{const w=BASEW.map((b,i)=>b*Math.pow(mult,i));let x=rand()*w.reduce((a,b)=>a+b);while(r<4&&(x-=w[r])>0)r++}
  const pool=SP.filter(s=>s.r===r),miss=pool.some(s=>!S.found[s.id]);
  const wt=pool.map(q=>(S.found[q.id]?(lucky&&miss?0:1):5)*(ENV.tod==='night'&&q.glow?3:1)*(ENV.wx==='rain'&&(q.kind==='turtle'||q.id==='puffer')?3:1)*(ENV.tod==='dawn'&&q.kind!=='turtle'&&q.len<14?2.5:1));
  let x=rand()*wt.reduce((a,b)=>a+b);for(let i=0;i<pool.length;i++)if((x-=wt[i])<0)return pool[i];return pool[wt.findIndex(v=>v>0)]}
function gainLuck(sp){if(S.luck>=LUCK){S.luck=0;S.luckN=sp.r===4?0:S.luckN+1}else{S.luck++;if(sp.r===4)S.luckN=0}}
function castLine(x,dist){
  if(F.st!=='idle')return;let b=S.sel;if(b!=='normal'){if(S.bait[b]<=0)S.sel=b='normal';else S.bait[b]--}F.bait=b;save();
  const maxD=FLOOR-FS-10,tip=rodTip()[0];F.lx=clamp(x,Math.max(W*.3,tip-10),W*.88);F.hy=FS;const d=clamp(dist*1.25,60,maxD);F.ty=FS+d;F.dep=clamp((d-60)/Math.max(1,maxD-60),0,1);
  sfx.splash();splash(F.lx,FS);say('放線囉！耐心等一等喔。');F.st='cast';updFish()}
function pullLine(){
  if(F.st==='cast'||F.st==='wait'){F.st='idle';toast('太早拉囉，魚被嚇跑了');say('太早了，要等魚咬鉤才能拉喔！')}
  else if(F.st==='bite'){
    if(Math.abs(F.p-F.zc)<=F.zw/2+.02)finishCatch();
    else if(--F.tries>0){F.zw=Math.min(.6,F.zw*1.35);F.zc=clamp(F.zc,F.zw/2,1-F.zw/2);F.t=0;sfx.fail();toast('差一點點！再試一次！');say('差一點點！等到綠色的時候，再往上滑！')}
    else{F.st='idle';sfx.fail();toast('魚掙脫了，沒關係再來一次');say('魚跑掉了，沒關係，再試一次！')}}
  updFish()}
function finishCatch(){
  const sp=F.sp,isNew=!S.found[sp.id];F.st='idle';splash(F.lx,FS);S.found[sp.id]=(S.found[sp.id]||0)+1;gainLuck(sp);let msg;
  if(inTank(0).length>=S.cap){const v=VALUE[sp.r];S.coins+=v;msg=`魚缸住滿了，換成 ${v} 枚金幣（到商店可以把魚缸變大）`}
  else{const nf={id:sp.id,g:.5};S.fishes.push(nf);ents.push(mkEnt(nf));msg='已經住進你的魚缸，餵飽就會長大'}
  save();updHud();sfx.catch(sp.r);showCatch(sp,msg,isNew);
  say('哇！你釣到'+sp.name+'！'+(isNew?'這是新朋友喔！':'')+['','好棒！','好厲害！','太厲害了！這很稀有！','天啊！是傳說中的魚！'][sp.r]+sp.fact)}
function updateFishing(dt){
  if(F.st==='cast'){F.hy+=230*dt;if(F.hy>=F.ty){F.hy=F.ty;F.st='wait';F.tm=rnd(1.5,4.5);F.sp=rollSpecies(BAITS[F.bait].mult*(1+F.dep*.35));const s=Math.random()<.5?-1:1;F.wild={x:F.lx+s*W*.75,y:F.hy+30,ph:0,d:-s,f:-s};updFish()}}
  else if(F.st==='wait'){const w=F.wild,sz=wildSize(F.sp),gx=F.lx-w.d*(sz*.46+(F.tm>.5?34:0));F.tm-=dt;w.ph+=dt;w.x+=(gx-w.x)*dt*(F.tm<1.2?3.2:.9);w.y+=(F.hy+6-w.y)*dt*2;
    if(F.tm<=0){F.st='bite';F.t=0;F.tries=2;F.p=0;F.dir=1;F.zw=ZONE[F.sp.r];F.zc=rnd(.3,1-F.zw/2);F.spd=SPEED[F.sp.r];sfx.bite();say('有魚上鉤了！快往上滑！');updFish()}}
  else if(F.st==='bite'){F.t+=dt;F.p+=F.dir*F.spd*dt;if(F.p>1){F.p=1;F.dir=-1}if(F.p<0){F.p=0;F.dir=1}const w=F.wild,sz=wildSize(F.sp);w.ph+=dt*2.6;w.x+=(F.lx-w.d*sz*.46+Math.sin(F.t*17)*5-w.x)*Math.min(1,dt*9);w.y=F.hy+6+Math.sin(F.t*11)*5;
    if(F.t>9){F.st='idle';toast('等太久，魚跑掉了');say('魚跑掉了，下次要快一點喔！');updFish()}}}
const wildSize=sp=>adultPx(sp)*SCALE*.95;
function splash(x,y){for(let i=0;i<16;i++)drops.push({x,y,vx:rnd(-60,60),vy:-rnd(70,200),r:rnd(1.2,3.2)})}
function initWilds(){const pool=SP.filter(s=>s.r<=2);wilds=[];for(let i=0;i<7;i++){const d=Math.random()<.5?-1:1;wilds.push({sp:pickOf(pool),x:rnd(0,W),y:rnd(FS+80,FLOOR-20),d,v:rnd(12,34)*SCALE,ph:rnd(0,9),k:rnd(.45,.75)})}
  jellies=[];for(let i=0;i<3;i++)jellies.push({x:rnd(0,W),y:rnd(FS+110,FLOOR-80),r:rnd(13,23)*SCALE,ph:rnd(0,9),c:pickOf(['255,170,220','170,210,255','215,180,255'])})}
function updateSea(dt){updateFishing(dt);for(const w of wilds){w.x+=w.d*w.v*dt;w.ph+=dt*1.3;const m=130*SCALE;if(w.x>W+m)w.x=-m;if(w.x<-m)w.x=W+m}
  for(const d of drops){d.vy+=430*dt;d.x+=d.vx*dt;d.y+=d.vy*dt}drops=drops.filter(d=>!(d.vy>0&&d.y>FS+2));
  airT-=dt;if(airT<=0){airT=rnd(.5,1.4);bubbles.push({x:rnd(0,W),y:FLOOR+10,r:rnd(1.4,4),v:rnd(35,70),ph:rnd(0,9)})}}
function goFishing(on){
  if(FG.on)return;if(on)setTank(0,1);fishing=on;GST.on=false;F.st='idle';drops=[];bubbles=[];floats=[];document.body.classList.toggle('sea',on);
  if(on){rollEnv();buildSea();initWilds();$('env').textContent=TOD[ENV.tod].name+' · '+WXN[ENV.wx].name;say('到海邊釣魚囉！現在是'+TOD[ENV.tod].name+'，'+WXN[ENV.wx].name+'。'+envTip()+'手指往下滑，把釣線放下去！')}
  else{seaBG=null;say('回到我的水族箱！')}
  updFish();updHud()}
function updFish(){$('fstat').textContent={idle:'手指往下滑，把釣線放下去',cast:'釣線放下去囉…',wait:'等魚上鉤，先不要拉',bite:'綠色的時候，快往上滑！'}[F.st];$('fstat').className=F.st;
  $('n_good').textContent=S.bait.good;$('n_top').textContent=S.bait.top;document.querySelectorAll('.bait').forEach(b=>b.classList.toggle('sel',b.dataset.b===S.sel));
  $('luck').innerHTML=Array.from({length:LUCK},(_,i)=>`<i class="${i<S.luck?'on':''}"></i>`).join('');$('luckT').textContent=S.luck>=LUCK?(S.luckN>=2?'下一條一定是傳說魚！':'下一條一定很稀有！'):'幸運星'}

// ================= 餵魚小遊戲 =================
const FG={on:false,cd:0,lastN:0,t:0,score:0,combo:0,maxCombo:0,sel:0,drag:null},FOODN=['蝦子','蟲蟲','青菜'];
const foodSp=[];
function foodArt(i){return foodSp[i]||(foodSp[i]=sprite(64,64,c=>{c.translate(32,32);c.lineCap='round';c.lineJoin='round';
  if(i===0){c.strokeStyle='#f0603c';c.lineWidth=2;for(const a of [-9,-5]){c.beginPath();c.moveTo(12,-10);c.quadraticCurveTo(24,-18,27,a);c.stroke()}
    for(let k=0;k<7;k++){const a=-1.1-k*.52,r=14,w=9.5-k*.75;c.fillStyle=k%2?'#ff8a5e':'#ffb08a';c.beginPath();c.arc(Math.cos(a)*r,Math.sin(a)*r+4,w,0,7);c.fill()}c.fillStyle='#f0603c';c.beginPath();c.moveTo(-1,16);c.lineTo(14,10);c.lineTo(17,20);c.lineTo(8,24);c.fill();c.fillStyle='#ff9c74';c.beginPath();c.ellipse(9,-9,11,8,.5,0,7);c.fill();c.fillStyle='#1b1518';c.beginPath();c.arc(14,-9,2.6,0,7);c.fill();c.fillStyle='rgba(255,255,255,.55)';c.beginPath();c.ellipse(-8,-9,5,2.5,-.7,0,7);c.fill()}
  else if(i===1){const p=k=>[-22+k*7,Math.sin(k*1.05)*8+2];for(let k=0;k<7;k++){const[x,y]=p(k);c.fillStyle=rad(c,x-2,y-4,1,11,[[0,'#ffc0c8'],[1,'#e0607c']]);c.beginPath();c.arc(x,y,9,0,7);c.fill()}const[x,y]=p(6);c.fillStyle='#fff';c.beginPath();c.arc(x+3,y-3,3.6,0,7);c.fill();c.fillStyle='#1b1518';c.beginPath();c.arc(x+4,y-3,2,0,7);c.fill();c.strokeStyle='#8a2a44';c.lineWidth=1.8;c.beginPath();c.arc(x+3,y+2,3,.3,2.4);c.stroke()}
  else{for(const[a,col] of [[-.75,'#3f9a3c'],[.75,'#3f9a3c'],[-.35,'#5cb848'],[.35,'#5cb848'],[0,'#8ad65a']]){c.save();c.translate(0,20);c.rotate(a);c.fillStyle=col;c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-18,-14,-15,-40,0,-43);c.bezierCurveTo(15,-40,18,-14,0,0);c.fill();c.strokeStyle='#eef9d8';c.lineWidth=2.4;c.beginPath();c.moveTo(0,0);c.lineTo(0,-30);c.stroke();c.restore()}c.fillStyle='#f4fae4';c.beginPath();c.ellipse(0,20,8,5,0,0,7);c.fill()}}))}
const drawFood=(i,x,y,s)=>cx.drawImage(foodArt(i).cv,x-s/2,y-s/2,s,s);
function trayPos(i){const g=Math.min(104,W/3.6);return{x:W/2+(i-1)*g,y:H-66,r:Math.min(38,g*.39)}}
function startFeed(){closeM();Object.assign(FG,{on:true,cd:3,lastN:0,t:30,score:0,combo:0,maxCombo:0,sel:0,drag:null});document.body.classList.add('feeding');
  const pool=SP.filter(s=>s.r<=1&&s.kind!=='turtle');while(ents.length<4){const e=mkEnt({id:pickOf(pool).id,g:1});e.guest=true;ents.push(e)}
  for(const e of ents){e.want=null;e.next=T+Math.random()}foods=[];say('小魚肚子餓了！看牠們想吃什麼，把食物拖給牠們！')}
function endFeed(abort){FG.on=false;FG.drag=null;ents=ents.filter(e=>!e.guest);for(const e of ents)e.want=null;document.body.classList.remove('feeding');save();if(abort)return;
  const sc=FG.score,stars=sc>=150?3:sc>=80?2:sc>=30?1:0,coins=Math.floor(sc/4),nb=sc>(S.bestFeed||0);S.coins+=coins;if(nb)S.bestFeed=sc;save();updHud();
  $('fStars').innerHTML=starRow(stars);$('fMsg').innerHTML=`<b>${sc}</b> 分，最多連續答對 ${FG.maxCombo} 次<br>得到 ${coins} 枚金幣${nb?'<br>打破自己的紀錄！':''}`;openM('mFeed');sfx.catch(Math.min(4,stars+1));say(`時間到！你得到${sc}分，${stars>=3?'太厲害了！':stars>=2?'好棒喔！':'繼續加油！'}`)}
const starRow=n=>[0,1,2].map(i=>`<svg class="${i<n?'on':''}"><use href="#i-star"/></svg>`).join('');
function feedFish(e,type){if(FG.cd>0||e.want==null)return;
  if(e.want===type){FG.combo++;FG.maxCombo=Math.max(FG.maxCombo,FG.combo);const p=10+(FG.combo>1?FG.combo*2:0);FG.score+=p;e.want=null;e.next=T+rnd(.8,2);e.fedAt=T;e.full=20;float(e.x,e.y-24,'+'+p,'#ffe27a');sfx.coin();if(!e.guest&&e.f.g<1)e.f.g=Math.min(1,e.f.g+.04);
    if(FG.combo===5||FG.combo===10)say('太棒了！連續答對'+FG.combo+'次！',1);else if(Math.random()<.25)say(pickOf(['好好吃！','謝謝你！','哇，好好吃！']),1)}
  else{FG.combo=0;e.shake=.5;float(e.x,e.y-24,'不是這個～','#ffd0c8');sfx.fail();say('我不要這個喔',1)}}
function updateFeed(dt){if(FG.cd>0){FG.cd-=dt;const n=Math.ceil(FG.cd);if(n!==FG.lastN&&n>0){FG.lastN=n;say(['','一','二','三'][n])}if(FG.cd<=0)say('開始！');return}
  FG.t-=dt;if(FG.t<=0){endFeed(false);return}let n=ents.filter(e=>e.want!=null).length;
  for(const e of ents){if(e.want!=null){e.wantT-=dt;if(e.wantT<=0){e.want=null;e.next=T+1.2;FG.combo=0;float(e.x,e.y-24,'好餓喔…','#d6ecff');n--}}else if(T>e.next&&n<3&&e.x>40&&e.x<W-40){e.want=Math.random()*3|0;e.wantT=8;n++}}}
function txt(s,x,y,size,col='#fff',lw=5){cx.font=`${size}px ${FONT}`;cx.textAlign='center';cx.lineJoin='round';cx.lineWidth=lw;cx.strokeStyle='rgba(12,50,62,.85)';cx.strokeText(s,x,y);cx.fillStyle=col;cx.fillText(s,x,y)}
function drawFeed(){const y=78;cx.fillStyle='rgba(12,50,62,.6)';rr(cx,16,y,W-32,16,8);cx.fill();cx.fillStyle=FG.t<8?'#ff6f52':'#ffc933';rr(cx,19,y+3,Math.max(10,(W-38)*clamp(FG.t/30,0,1)),10,5);cx.fill();
  txt(FG.score+' 分',W/2,y+48,28,'#ffe27a');if(FG.combo>1)txt('連續 '+FG.combo,W/2,y+72,17,'#ffc2d8',4);
  for(const e of ents){if(e.want==null)continue;const bx=clamp(e.x,34,W-34),by=Math.max(178,e.y-sizeOf(e)*.32-46);cx.fillStyle='#fff';cx.beginPath();cx.arc(bx,by,28,0,7);cx.fill();cx.beginPath();cx.moveTo(bx-8,by+23);cx.lineTo(bx,by+38);cx.lineTo(bx+8,by+23);cx.fill();cx.strokeStyle=e.wantT>3?'#36c27a':'#ff6f52';cx.lineWidth=5;cx.beginPath();cx.arc(bx,by,28,-Math.PI/2,-Math.PI/2+6.283*Math.max(0,e.wantT/8));cx.stroke();drawFood(e.want,bx,by,40)}
  for(let i=0;i<3;i++){const t=trayPos(i),on=FG.sel===i;cx.fillStyle='rgba(12,50,62,.35)';cx.beginPath();cx.arc(t.x,t.y+5,t.r+3,0,7);cx.fill();cx.fillStyle=on?'#ffc933':'#d5e6dc';cx.beginPath();cx.arc(t.x,t.y,t.r+4,0,7);cx.fill();cx.fillStyle='#fbfff8';cx.beginPath();cx.arc(t.x,t.y,t.r-1,0,7);cx.fill();drawFood(i,t.x,t.y,t.r*1.45)}
  if(FG.drag)drawFood(FG.drag.i,FG.drag.x,FG.drag.y-14,66);if(FG.cd>0)txt(String(Math.ceil(FG.cd)),W/2,H*.48,130,'#fff',12)}
function fishAt(x,y){let best=null,bd=1e9;for(const e of ents){const d=Math.hypot(e.x-x,(e.y-y)*1.2);if(d<Math.max(38,sizeOf(e)*.55)&&d<bd){bd=d;best=e}}return best}
// 對話泡泡也能點
function wantAt(x,y){return ents.find(e=>e.want!=null&&Math.hypot(clamp(e.x,34,W-34)-x,Math.max(178,e.y-sizeOf(e)*.32-46)-y)<36)||fishAt(x,y)}

// ================= 翻牌配對 =================
const MEM={first:null,lock:false,moves:0,left:0,run:0};
function memStart(){const shuf=a=>a.map(v=>[Math.random(),v]).sort((x,y)=>x[0]-y[0]).map(x=>x[1]),p=shuf(SP.filter(s=>S.found[s.id])).concat(shuf(SP.filter(s=>!S.found[s.id]&&s.r<=2))).slice(0,6),g=$('mGrid');
  g.innerHTML='';Object.assign(MEM,{first:null,lock:false,moves:0,left:6});MEM.run++;$('mInfo').textContent='找出一樣的小魚';
  for(const sp of shuf(p.concat(p))){const d=document.createElement('button');d.className='mc';d.innerHTML='<svg class="q"><use href="#i-fish"/></svg>';const c=thumb(sp,96,96);d.appendChild(c);d.onclick=()=>memFlip(d,sp);g.appendChild(d)}}
function memFlip(d,sp){if(MEM.lock||d.classList.contains('up'))return;d.classList.add('up');sfx.click();say(sp.name);if(!MEM.first){MEM.first={d,sp};return}
  const a=MEM.first,run=MEM.run;MEM.first=null;MEM.moves++;$('mInfo').textContent='翻了 '+MEM.moves+' 次';
  if(a.sp===sp){a.d.classList.add('ok');d.classList.add('ok');sfx.coin();if(--MEM.left===0){const st=MEM.moves<=8?3:MEM.moves<=12?2:1;S.coins+=st*10;save();updHud();sfx.catch(st+1);$('mInfo').innerHTML=`<span class="stars">${starRow(st)}</span>全部找到了，得到 ${st*10} 枚金幣`;say(`太棒了！你只用了${MEM.moves}次，全部找到了！`)}else setTimeout(()=>say('配對成功！',1),700)}
  else{MEM.lock=true;setTimeout(()=>{if(run!==MEM.run)return;a.d.classList.remove('up');d.classList.remove('up');MEM.lock=false},900)}}

// ================= 輸入 =================
const pos=e=>[e.clientX,e.clientY];
cv.addEventListener('pointerdown',ev=>{const[x,y]=pos(ev);
  if(FG.on){if(FG.cd>0)return;for(let i=0;i<3;i++){const t=trayPos(i);if(Math.hypot(x-t.x,y-t.y)<t.r+12){FG.sel=i;FG.drag={i,x,y};say(FOODN[i],1);try{cv.setPointerCapture(ev.pointerId)}catch(e){}return}}const e=wantAt(x,y);if(e)feedFish(e,FG.sel);return}
  if(fishing){Object.assign(GST,{on:true,x,y,dy:0,done:false});try{cv.setPointerCapture(ev.pointerId)}catch(e){}return}
  const e=fishAt(x,y);if(e){e.lbl=2.6;sfx.click();sayFact(e.sp,e);return}
  if(foods.length>=14)return;sfx.drop();for(let i=0;i<3;i++)foods.push({x:x+rnd(-14,14),y:Math.max(SURF+10,y)+rnd(0,8),k:Math.random(),age:0})});
cv.addEventListener('pointermove',ev=>{const[x,y]=pos(ev);if(FG.drag){FG.drag.x=x;FG.drag.y=y}if(!fishing||!GST.on)return;GST.dy=y-GST.y;if(F.st!=='idle'&&!GST.done&&GST.dy<-50){GST.done=true;pullLine()}});
cv.addEventListener('pointerup',ev=>{const[x,y]=pos(ev);
  if(FG.drag){const t=trayPos(FG.drag.i);if(Math.hypot(x-t.x,y-t.y)>24){const e=wantAt(x,y);if(e)feedFish(e,FG.drag.i)}FG.drag=null}
  if(fishing&&GST.on){if(F.st==='idle'&&!GST.done&&GST.dy>40)castLine(GST.x,GST.dy);GST.on=false}});
cv.addEventListener('pointercancel',()=>{GST.on=false;FG.drag=null});

// ================= 繪圖 =================
function drawEnt(e){const L=sizeOf(e),x=e.x+(e.shake>0?Math.sin(T*50)*5:0);drawSp(cx,e.sp,x,e.y,L,{flip:Math.abs(e.flip)<.12?.12*Math.sign(e.flip||1):e.flip,ang:e.ang,t:e.ph,sw:e.sw})}
function renderTank(){
  cx.drawImage(tankBG,0,0,W,H);drawRays(0,tank?.13:.2);for(const p of plants)if(!p.front)drawPlant(p);
  if(tank)drawNest();else for(const d of DECOR)if(d.w&&S.decor.includes(d.id))placeDecor(cx,d);
  drawCaustic(FLOOR-6,H,.2,.4);drawSnow(0);
  for(const f of foods){cx.fillStyle='#8a4a1e';cx.beginPath();cx.arc(f.x,f.y,3.4,0,7);cx.fill();cx.fillStyle='#e8a55a';cx.beginPath();cx.arc(f.x-.8,f.y-.9,2,0,7);cx.fill()}
  ents.sort((a,b)=>a.z-b.z);for(const e of ents)drawEnt(e);for(const b of bubbles)b.h?heart(cx,b.x,b.y,b.r*1.6,'#ff6f93'):drawBubble(b);for(const p of plants)if(p.front)drawPlant(p);
  // 水面
  cx.fillStyle='rgba(255,255,255,.5)';cx.beginPath();cx.moveTo(0,0);for(let x=0;x<=W+10;x+=10)cx.lineTo(x,SURF+Math.sin(x*.03+T*1.4)*2.4+Math.sin(x*.071-T)*1.4);cx.lineTo(W,0);cx.fill();
  for(const e of ents)if(e.lbl>0){const s=e.sp.name+(e.f.g<1?'寶寶':''),y=Math.max(100,e.y-sizeOf(e)*.34-20);cx.font=`18px ${FONT}`;const w=cx.measureText(s).width+28,x=clamp(e.x,w/2+8,W-w/2-8);cx.fillStyle='#fbfff8';rr(cx,x-w/2,y-20,w,e.f.g<1?42:32,14);cx.fill();cx.fillStyle='#123a46';cx.textAlign='center';cx.fillText(s,x,y+2);if(e.f.g<1){cx.fillStyle='#d5e6dc';rr(cx,x-w/2+12,y+9,w-24,6,3);cx.fill();cx.fillStyle='#36c27a';rr(cx,x-w/2+12,y+9,Math.max(6,(w-24)*e.f.g),6,3);cx.fill()}}
  if(FG.on)drawFeed();else if(tank)drawLove()}
function wave(off,col,a,amp,h){cx.fillStyle=lin(cx,0,FS,0,FS+h,[[0,rgba(col,a)],[1,rgba(col,0)]]);cx.beginPath();cx.moveTo(0,FS+h);for(let x=0;x<=W+8;x+=8)cx.lineTo(x,FS+off+Math.sin(x*.026+T*1.5+off)*amp+Math.sin(x*.06-T*1.1)*amp*.4);cx.lineTo(W,FS+h);cx.fill()}
function drawHand(x,y,up){const u=(T*.9)%1,off=(up?-1:1)*u*90,a=Math.sin(u*Math.PI);cx.save();cx.globalAlpha=a;cx.translate(x,y+(up?45:-45));cx.strokeStyle='rgba(255,255,255,.55)';cx.lineWidth=14;cx.lineCap='round';cx.beginPath();cx.moveTo(0,0);cx.lineTo(0,off);cx.stroke();cx.fillStyle='#fff';cx.beginPath();cx.arc(0,off,17,0,7);cx.fill();cx.fillStyle='#ff6f52';cx.beginPath();const s=up?-1:1;cx.moveTo(-8,off-4*s);cx.lineTo(8,off-4*s);cx.lineTo(0,off+8*s);cx.fill();cx.restore()}
function renderSea(){
  const E=TOD[ENV.tod];cx.drawImage(seaBG,0,0,W,H);
  cx.save();cx.beginPath();cx.rect(0,0,W,FS*.76);cx.clip();for(const c of cloudSp){const x=((c.x0+T*c.v)%(W+c.s.w*1.2))-c.s.w*1.1;cx.drawImage(c.s.cv,x,c.y,c.s.w,c.s.h)}cx.restore();
  if(ENV.tod==='night'||ENV.tod==='dusk'){cx.save();cx.globalCompositeOperation='lighter';const a=Math.sin(T*.5)*.32+Math.PI;cx.translate(LH.x,LH.y);cx.rotate(a);cx.fillStyle=lin(cx,0,0,W,0,[[0,'rgba(255,240,170,.42)'],[1,'rgba(255,240,170,0)']]);cx.beginPath();cx.moveTo(0,-2);cx.lineTo(W,-FS*.16);cx.lineTo(W,FS*.16);cx.lineTo(0,2);cx.fill();cx.restore()}
  drawRays(FS,E.ra*1.25);for(const p of kelp)if(!p.front)drawPlant(p);drawCaustic(FLOOR+8,H,ENV.tod==='night'?.07:.16,.4);drawSnow(FS);
  for(const j of jellies){const s=1+Math.sin(T*2+j.ph)*.13,y=j.y+Math.sin(T*.5+j.ph)*24,r=j.r;cx.save();cx.translate(j.x+Math.sin(T*.2+j.ph)*24,y);cx.strokeStyle=`rgba(${j.c},.5)`;cx.lineWidth=1.8;for(let i=-3;i<=3;i++){cx.beginPath();cx.moveTo(i*r*.25,0);cx.quadraticCurveTo(i*r*.3+Math.sin(T*2+i)*6,r*1.1,i*r*.22+Math.sin(T*1.6+i+1)*8,r*(1.9+(i%2)*.4));cx.stroke()}cx.scale(s,2-s);cx.fillStyle=rad(cx,-r*.2,-r*.5,1,r*1.2,[[0,`rgba(255,255,255,.8)`],[.5,`rgba(${j.c},.55)`],[1,`rgba(${j.c},.25)`]]);cx.beginPath();cx.arc(0,0,r,Math.PI,0);cx.quadraticCurveTo(r*.5,r*.28,0,r*.12);cx.quadraticCurveTo(-r*.5,r*.28,-r,0);cx.fill();cx.restore()}
  for(const w of wilds)drawSp(cx,w.sp,w.x,w.y+Math.sin(w.ph*.7)*8,adultPx(w.sp)*SCALE*w.k,{flip:w.d,t:w.ph,sw:.8,noglow:1});
  // 淡淡的水色罩在遠方的魚上，主角才跳得出來
  cx.fillStyle=lin(cx,0,FS,0,H,[[0,rgba(E.w[1],.12)],[1,rgba(E.w[2],.26)]]);cx.fillRect(0,FS+4,W,H);
  for(const b of bubbles)drawBubble(b);
  const tip=rodTip();
  if(F.st!=='idle'){const wob=F.st==='bite'?Math.sin(T*30)*3:0,hx=F.lx+wob;cx.strokeStyle='rgba(255,255,255,.85)';cx.lineWidth=1.5;cx.beginPath();cx.moveTo(...tip);cx.quadraticCurveTo((tip[0]+hx)/2,tip[1]+(F.st==='bite'?6:26),hx,FS);cx.lineTo(hx,F.hy);cx.stroke();
    cx.strokeStyle='#e8eef2';cx.lineWidth=2.6;cx.lineCap='round';cx.beginPath();cx.moveTo(hx,F.hy);cx.lineTo(hx,F.hy+9);cx.arc(hx-5,F.hy+9,5,0,Math.PI*.95);cx.stroke();
    cx.fillStyle={normal:'#ff9a8a',good:'#8ae06a',top:'#ffd84a'}[F.bait];cx.beginPath();cx.arc(hx-3,F.hy+11,4.6,0,7);cx.fill();
    if(F.wild&&(F.st==='wait'||F.st==='bite')){const w=F.wild;cx.save();const L=wildSize(F.sp);if(F.st==='wait'){cx.filter='brightness(.25)';drawSp(cx,F.sp,w.x,w.y,L,{flip:w.d,t:w.ph*1.2,noglow:1})}else drawSp(cx,F.sp,w.x,w.y,L,{flip:w.d,t:w.ph*1.6,sw:1.7,ang:Math.sin(F.t*9)*.14});cx.restore()}}
  else{cx.strokeStyle='rgba(255,255,255,.8)';cx.lineWidth=1.3;const d=GST.on&&GST.dy>0?Math.min(FLOOR-tip[1]-20,GST.dy):24;cx.beginPath();cx.moveTo(...tip);cx.lineTo(tip[0]+Math.sin(T*1.6)*3,tip[1]+d);cx.stroke();cx.fillStyle='#ff9a8a';cx.beginPath();cx.arc(tip[0]+Math.sin(T*1.6)*3,tip[1]+d+3,4,0,7);cx.fill()}
  for(const p of kelp)if(p.front)drawPlant(p);
  drawBoat();wave(0,E.w[0],.6,3,40);wave(5,E.w[1],.4,3.4,60);cx.strokeStyle='rgba(255,255,255,.65)';cx.lineWidth=1.6;cx.beginPath();for(let x=0;x<=W+8;x+=8)cx.lineTo(x,FS+Math.sin(x*.026+T*1.5)*3+Math.sin(x*.06-T*1.1)*1.2);cx.stroke();
  if(F.st!=='idle'){const y=FS+Math.sin(T*3)*2+(F.st==='bite'?10+Math.sin(T*24)*5:0);cx.fillStyle='#fff';cx.beginPath();cx.arc(F.lx,y,8,0,7);cx.fill();cx.fillStyle='#ff5a42';cx.beginPath();cx.arc(F.lx,y,8,Math.PI,0);cx.fill();cx.strokeStyle='rgba(12,50,62,.4)';cx.lineWidth=1;cx.beginPath();cx.arc(F.lx,y,8,0,7);cx.stroke()}
  cx.fillStyle='rgba(235,252,255,.9)';for(const d of drops){cx.beginPath();cx.arc(d.x,d.y,d.r,0,7);cx.fill()}
  if(ENV.wx==='rain'){cx.strokeStyle='rgba(225,240,255,.5)';cx.lineWidth=1.3;cx.beginPath();for(let i=0;i<90;i++){const s=(i*73.13)%97/97,v=520+s*260,y=(T*v+i*131)%(FS+40)-20,x=((i*57.7+s*200)%(W+60))-y*.16;cx.moveTo(x,y);cx.lineTo(x-3,y+17)}cx.stroke();cx.strokeStyle='rgba(255,255,255,.4)';for(let i=0;i<10;i++){const u=(T*1.3+i*.37)%1,x=(i*97.3+Math.floor(T*1.3+i*.37)*61)%W;cx.globalAlpha=1-u;cx.beginPath();cx.ellipse(x,FS-8-(i%5)*9,3+u*12,1+u*3,0,0,7);cx.stroke()}cx.globalAlpha=1}
  if(F.st==='idle'&&!GST.on)drawHand(W*.62,FS+(FLOOR-FS)*.4,false);
  if(F.st==='bite'){ // 直立的收線計
    const h=Math.min(270,FLOOR-FS-60),gx=F.lx>W*.58?F.lx-92*SCALE:F.lx+92*SCALE,x=clamp(gx,40,W-40),y0=FS+44,Y=p=>y0+h-p*h;cx.fillStyle='rgba(12,50,62,.45)';rr(cx,x-23,y0-7,46,h+14,23);cx.fill();cx.fillStyle='#fbfff8';rr(cx,x-19,y0-3,38,h+6,19);cx.fill();cx.save();rr(cx,x-15,y0,30,h,15);cx.clip();cx.fillStyle='#ffd9cf';cx.fillRect(x-15,y0,30,h);cx.fillStyle='#36c27a';cx.fillRect(x-15,Y(F.zc+F.zw/2),30,F.zw*h);cx.restore();
    const inZ=Math.abs(F.p-F.zc)<=F.zw/2;cx.fillStyle='#123a46';rr(cx,x-26,Y(F.p)-7,52,14,7);cx.fill();cx.fillStyle=inZ?'#8df0b4':'#ffc933';rr(cx,x-22,Y(F.p)-4,44,8,4);cx.fill();txt(inZ?'拉！':'等一下',x,y0-18,inZ?30:20,inZ?'#8df0b4':'#fff');drawHand(x<F.lx?Math.max(30,x-58):Math.min(W-30,x+58),y0+h*.5,true)}}
let last=0,slow=0;
function loop(t){requestAnimationFrame(loop);const raw=(t-last)/1000||0,dt=Math.min(.05,raw);last=t;
  // 跑不動的手機：連續掉到 35fps 以下就調低解析度一次
  if(DPRMAX>1.3&&raw<.25&&(slow=clamp(slow+(raw>1/35?1:-1.5),0,999))>120){slow=0;DPRMAX=1.3;resize()}
  if(!W||!tankBG)return;T+=dt;
  if(fishing){if(!modalOpen())updateSea(dt);updateCommon(dt,FS);renderSea()}else{if(!modalOpen()||FG.on)updateEnts(dt);if(FG.on)updateFeed(dt);updateCommon(dt,SURF);renderTank()}
  for(const f of floats){cx.globalAlpha=clamp(f.t/f.t0*2,0,1);txt(f.s,clamp(f.x,50,W-50),f.y,22,f.col,4)}cx.globalAlpha=1}

// ================= 介面 =================
function updHud(){$('coins').textContent=S.coins;$('count').textContent=inTank(tank).length+' / '+(tank?S.cap2:S.cap)}
function openM(id){closeM();$(id).classList.add('show')}
function closeM(){document.querySelectorAll('.modal').forEach(m=>m.classList.remove('show'));showCatch.id++}
function thumb(sp,w,h,dark,z=1){const c=document.createElement('canvas'),k=Math.min(2,devicePixelRatio||1)*1.2;c.width=w*k;c.height=h*k;const x=c.getContext('2d');x.scale(k,k);drawFit(x,sp,w/2,h/2,w*.9*z,h*.86*z,{t:1,sw:0,noglow:1});if(dark){x.globalCompositeOperation='source-in';x.fillStyle='#9fbfc0';x.fillRect(0,0,w,h)}return c}
const RC=['#5f8f96','#2f9e5f','#2f78d6','#8a4fd8','#e08a00'];
function showCatch(sp,msg,isNew){showCatch.sp=sp;openM('mCatch');$('cNew').hidden=!isNew;$('cRank').textContent=RN[sp.r];$('cRank').style.background=RC[sp.r];$('cName').textContent=sp.name;$('cFact').textContent=sp.fact;$('cMsg').textContent=msg;
  const q=$('cCv'),k=Math.min(2,devicePixelRatio||1);q.width=320*k;q.height=210*k;const c=q.getContext('2d'),my=++showCatch.id,t0=performance.now();
  (function a(){if(my!==showCatch.id)return;const t=(performance.now()-t0)/1000;c.setTransform(k,0,0,k,0,0);c.fillStyle=rad(c,160,105,10,210,[[0,blend(RC[sp.r],'#ffffff',.72)],[1,blend(RC[sp.r],'#ffffff',.1)]]);c.fillRect(0,0,320,210);
    c.fillStyle='rgba(255,255,255,.22)';for(let i=0;i<12;i++){const b=i*Math.PI/6+t*.25;c.beginPath();c.moveTo(160,105);c.lineTo(160+Math.cos(b)*260,105+Math.sin(b)*260);c.lineTo(160+Math.cos(b+.24)*260,105+Math.sin(b+.24)*260);c.fill()}
    const s=Math.min(1,.4+t*2.4);drawFit(c,sp,160,105+Math.sin(t*2)*5,262*s,170*s,{t:t*1.3,noglow:1});requestAnimationFrame(a)})()}
showCatch.id=0;
function openDex(){const g=$('dexGrid');g.innerHTML='';let n=0;const cells=SP.map(sp=>{const k=S.found[sp.id]||0;if(k)n++;const d=document.createElement('button');d.className='cell'+(k?'':' no');d.style.setProperty('--rc',RC[sp.r]);d.innerHTML=`<span class="pic"></span><b>${k?sp.name:'？？？'}</b><small>${RN[sp.r]}${k?' · '+k+' 條':''}</small>`;d.onclick=()=>{if(!k){say('還沒遇到這位朋友，去釣釣看吧！');return}g.querySelectorAll('.cell.sel').forEach(q=>q.classList.remove('sel'));d.classList.add('sel');$('dexFact').innerHTML=`<b>${sp.name}</b>${sp.fact}`;sayFact(sp)};g.appendChild(d);return[d,sp,k]});
  $('dexN').textContent=n+' / '+SP.length;$('dexBar').style.width=n/SP.length*100+'%';$('dexFact').textContent='點一點小魚，認識新朋友';openM('mDex');say('這是魚魚圖鑑！點一點，認識你的朋友。');
  // 一次畫一格，避免開圖鑑時卡住
  const my=++openDex.id;let i=0;(function step(){if(my!==openDex.id||i>=cells.length)return;const[d,sp,k]=cells[i++];const had=sp._a;d.firstChild.appendChild(thumb(sp,96,72,!k));if(!had)freeArt(sp);requestAnimationFrame(step)})()}
openDex.id=0;
// 一種的貼圖約 1.4MB，圖鑑畫完縮圖就放掉，不然 80 種會佔掉上百 MB
function freeArt(sp){if(showCatch.sp===sp||F.sp===sp||ents.some(e=>e.sp===sp)||wilds.some(w=>w.sp===sp))return;const a=sp._a;sp._a=null;for(const q of [a.cv,a.pec&&a.pec.cv,a.shell,a.head,a.front&&a.front.cv,a.rear&&a.rear.cv])if(q)q.width=0}
function decorThumb(id){const c=document.createElement('canvas');c.width=c.height=112;const x=c.getContext('2d');if(id==='plant'){const s=sprite(56,56,PLANT.rotala(rng(3),'#4a9a3a','#e8506a'));x.drawImage(s.cv,0,0,112,112)}else{const d=DECOR.find(q=>q.id===id),a=decorArt(id,2),k=106/Math.max(d.w,d.h);x.drawImage(a,56-d.w*k/2,108-d.h*k,d.w*k,d.h*k)}return c}
function shopRender(){const it=[{n:'好餌',d:'5 個，稀有魚比較愛吃',p:60,ic:'i-bait',c:'#5cb848',f:()=>S.bait.good+=5},{n:'極品餌',d:'5 個，傳說魚也會來',p:250,ic:'i-bait',c:'#e08a00',f:()=>S.bait.top+=5},{n:'大魚缸變大',d:`能住 ${S.cap} 條，變成 ${S.cap+4} 條`,p:100+(S.cap-8)*25,ic:'i-grow',c:'#1fa89c',f:()=>S.cap+=4},{n:'寶寶魚缸變大',d:`能住 ${S.cap2} 條，變成 ${S.cap2+2} 條`,p:100+(S.cap2-6)*25,ic:'i-heart',c:'#e85a80',f:()=>S.cap2+=2}];
  DECOR.forEach(d=>it.push({n:d.name,d:d.d,p:d.p,own:S.decor.includes(d.id),id:d.id,f:()=>{S.decor.push(d.id);buildTank()}}));$('shopCoin').textContent=S.coins;const l=$('shopList');l.innerHTML='';
  for(const q of it){const d=document.createElement('div');d.className='item';const p=document.createElement('span');p.className='pic';if(q.id)p.appendChild(decorThumb(q.id));else p.innerHTML=`<svg style="color:${q.c}"><use href="#${q.ic}"/></svg>`;d.appendChild(p);d.insertAdjacentHTML('beforeend',`<div><b>${q.n}</b><small>${q.d}</small></div>`);const b=document.createElement('button');b.className='buy';b.innerHTML=q.own?'已擁有':`<svg><use href="#i-coin"/></svg>${q.p}`;b.disabled=q.own;b.classList.toggle('poor',!q.own&&S.coins<q.p);
    b.onclick=()=>{if(S.coins<q.p){toast('金幣還差 '+(q.p-S.coins)+' 枚，餵魚可以賺金幣');say('金幣不夠喔，餵小魚可以賺金幣！');return}S.coins-=q.p;q.f();save();sfx.coin();say('買好了！謝謝你！');updHud();updFish();shopRender()};d.appendChild(b);l.appendChild(d)}}
function updSet(){$('swSound').setAttribute('aria-checked',!S.mute);$('swVoice').setAttribute('aria-checked',!S.voiceOff)}
function setMute(m){S.mute=m;save();updSet();if(AU.master)AU.master.gain.value=auGain()}
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>{sfx.click();closeM()});
document.querySelectorAll('.modal').forEach(m=>m.onclick=e=>{if(e.target===m)closeM()});
$('bGame').onclick=()=>{sfx.click();openM('mGame');say('想玩哪一個遊戲呢？')};
$('bDex').onclick=()=>{sfx.click();openDex()};
$('bFish').onclick=()=>{sfx.click();goFishing(true)};$('bHome').onclick=()=>{sfx.click();goFishing(false)};
$('bShop').onclick=()=>{sfx.click();shopRender();openM('mShop');say('這裡可以買魚餌和裝飾喔！')};
$('bSet').onclick=()=>{updSet();openM('mSet')};
$('tab0').onclick=()=>{sfx.click();setTank(0)};$('tab1').onclick=()=>{sfx.click();setTank(1)};$('bMove').onclick=()=>{sfx.click();openMove()};
$('bStop').onclick=()=>endFeed(true);$('gFeed').onclick=$('fAgain').onclick=startFeed;$('gMem').onclick=()=>{memStart();openM('mMem');say('翻開兩張牌，找出一樣的小魚！')};$('mAgain').onclick=memStart;
$('swSound').onclick=()=>setMute(!S.mute);$('swVoice').onclick=()=>{S.voiceOff=!S.voiceOff;save();updSet();if(S.voiceOff)Voice.stop();else say('語音開啟囉！')};
document.querySelectorAll('.bait').forEach(b=>b.onclick=()=>{if(F.st!=='idle')return;const k=b.dataset.b;if(k!=='normal'&&S.bait[k]<=0){toast(BAITS[k].name+'用完了，可以到商店買');say(BAITS[k].name+'用完了');return}S.sel=k;save();sfx.click();updFish();say(BAITS[k].name)});
document.addEventListener('pointerdown',()=>{auInit();if(Voice.acted)return;Voice.acted=true;setTimeout(()=>say('歡迎來到釣手水族箱！點一點水裡，餵小魚吃飯。按釣魚，可以釣到新朋友喔！',1),500)},{passive:true});
const TIPS=['小朋友，點一點水裡，可以餵小魚吃飯喔！','按釣魚，可以釣到新的朋友！','吃飽的小魚會長大喔！','集滿八顆幸運星，就會遇到很稀有的魚喔！','點一點小魚，聽聽牠在說什麼！','寶寶魚缸裡，可以讓小魚生寶寶喔！'];
setInterval(()=>{if(!fishing&&!FG.on&&!modalOpen())say(pickOf(TIPS),1)},60000);
addEventListener('resize',()=>{resize();if(fishing){initWilds();if(F.st!=='idle'){F.st='idle';updFish()}}});
resize();rebuild();updHud();updFish();updSet();
if(S.fishes.length===1&&Object.keys(S.found).length===1)setTimeout(()=>toast('只有一條小金魚，去釣新朋友吧！'),900);
if(document.fonts)document.fonts.load('20px Huninn');
requestAnimationFrame(loop);
