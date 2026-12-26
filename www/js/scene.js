// ================= 畫布與場景 =================
const cv=document.getElementById('tank'),cx=cv.getContext('2d');
let DPRMAX=2,W=0,H=0,DPR=1,FLOOR=0,FS=100,SCALE=1,T=0; // FLOOR=底砂起點 y，FS=海面 y
const SURF=6;
let tankBG=null,seaBG=null,plants=[],kelp=[],snow=[],rays=[];
const layer=()=>{const l=mkCanvas(W*DPR,H*DPR),c=l.getContext('2d');c.setTransform(DPR,0,0,DPR,0,0);return[l,c]};
const lin=(c,x0,y0,x1,y1,st)=>{const g=c.createLinearGradient(x0,y0,x1,y1);st.forEach(s=>g.addColorStop(s[0],s[1]));return g};
const rad=(c,x,y,r0,r1,st)=>{const g=c.createRadialGradient(x,y,r0,x,y,r1);st.forEach(s=>g.addColorStop(s[0],s[1]));return g};
function rr(c,x,y,w,h,r){r=Math.min(r,w/2,h/2);c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}

// ---------- 植物貼圖（切橫條左右搖） ----------
function sprite(w,h,fn){const s=mkCanvas(w*DPR,h*DPR),c=s.getContext('2d');c.scale(DPR,DPR);fn(c,w,h);return{cv:s,w,h}}
function ribbon(c,x,y,h,w,bend,col,R){ // 帶狀葉
  const L=[],Rr=[];for(let i=0;i<=16;i++){const u=i/16,xx=x+bend*u*u+Math.sin(u*5+x)*w*.5,ww=w*(1-Math.pow(u,2.4))*(.55+.45*Math.min(1,u*4));L.push([xx-ww/2,y-h*u]);Rr.push([xx+ww/2,y-h*u])}
  c.fillStyle=lin(c,0,y,0,y-h,[[0,mix(col,-.55)],[.5,col],[1,mix(col,.38)]]);c.beginPath();L.forEach((q,i)=>i?c.lineTo(...q):c.moveTo(...q));Rr.reverse().forEach(q=>c.lineTo(...q));c.fill();
  c.strokeStyle='rgba(255,255,220,.22)';c.lineWidth=Math.max(.6,w*.12);c.beginPath();for(let i=0;i<=16;i++){const q=L[i],z=Rr[16-i];i?c.lineTo((q[0]+z[0])/2,q[1]):c.moveTo((q[0]+z[0])/2,q[1])}c.stroke()}
function leaf(c,x,y,l,w,a,col){c.save();c.translate(x,y);c.rotate(a);c.fillStyle=lin(c,0,0,l,0,[[0,mix(col,-.35)],[.6,col],[1,mix(col,.3)]]);c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(l*.45,-w,l,0);c.quadraticCurveTo(l*.45,w*.8,0,0);c.fill();c.strokeStyle='rgba(255,255,230,.22)';c.lineWidth=.6;c.beginPath();c.moveTo(l*.05,0);c.lineTo(l*.9,0);c.stroke();c.restore()}
const PLANT={
 vallis:(R,col)=>(c,w,h)=>{for(let i=0;i<11;i++)ribbon(c,w/2+(R()-.5)*w*.5,h,h*(.55+R()*.43),4+R()*4,(R()-.5)*w*.5,blend(col,R()<.5?'#c6e05a':'#0f5a3a',R()*.35),R)},
 rotala:(R,a,b)=>(c,w,h)=>{const st=[];for(let i=0;i<13;i++)st.push([w*(.18+R()*.64),h*(.5+R()*.46),(R()-.5)*w*.28]);st.sort((p,q)=>q[1]-p[1]);
   for(const[x0,hh,bd] of st){const N=Math.round(hh/6);for(let i=0;i<=N;i++){const u=i/N,x=x0+bd*u*u,y=h-hh*u,col=blend(a,b,clamp((u-.25)*1.5,0,1)),l=(9+R()*3)*(1-u*.35);leaf(c,x,y,l,l*.32,-.35-R()*.3,mix(col,-.12+R()*.25).startsWith('rgb')?blend(col,'#ffffff',R()*.12):col);leaf(c,x,y,l,l*.32,Math.PI+.35+R()*.3,blend(col,'#0b2a1a',R()*.25))}}},
 fern:(R,col)=>(c,w,h)=>{for(let i=0;i<13;i++){const a=-Math.PI/2+(i-6)*.2+(R()-.5)*.15,l=h*(.62+R()*.32)*(1-Math.abs(i-6)*.03);leaf(c,w/2+(i-6)*1.2,h,l,l*.13,a,blend(col,R()<.5?'#a8d858':'#0a3a26',R()*.4))}},
 anubias:(R,col)=>(c,w,h)=>{for(let i=0;i<16;i++){const x=w*(.15+R()*.7),y=h*(.25+R()*.6),a=-Math.PI/2+(R()-.5)*2;c.strokeStyle='#2f5a2c';c.lineWidth=2;c.beginPath();c.moveTo(w/2,h);c.quadraticCurveTo((w/2+x)/2,h*.8,x,y);c.stroke();leaf(c,x,y,w*.3,w*.13,a,blend(col,'#8fd05a',R()*.3))}},
 kelp:(R,col)=>(c,w,h)=>{for(let k=0;k<4;k++){const x0=w*(.3+k*.13),hh=h*(.62+R()*.36),bd=(R()-.5)*w*.35;c.strokeStyle=mix(col,-.35);c.lineWidth=2.4;c.beginPath();c.moveTo(x0,h);c.quadraticCurveTo(x0,h-hh*.5,x0+bd,h-hh);c.stroke();const N=Math.round(hh/8);
   for(let i=1;i<=N;i++){const u=i/N,x=x0+bd*u*u,y=h-hh*u,s=i%2?1:-1,l=(20+R()*16)*(1.15-u*.45),q=blend(blend(col,'#0d3a3a',.45*(1-u)),'#c9b24a',R()*.3),dr=l*(.25+R()*.4);c.fillStyle=lin(c,x,0,x+s*l,0,[[0,mix(q,-.25)],[1,mix(q,.2)]]);c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x+s*l*.35,y-l*.32,x+s*l*.8,y-l*.1,x+s*l,y+dr);c.bezierCurveTo(x+s*l*.7,y+l*.12,x+s*l*.3,y+l*.06,x,y);c.fill()}}},
};
function drawPlant(p){ // 底部固定、越高擺越多
  const n=9,sh=p.s.h/n,amp=p.amp;const dx=u=>(Math.sin(T*.9+p.ph+u*1.8)+Math.sin(T*.47+p.ph*2)*.5)*amp*u*u;
  cx.save();if(p.a!=null)cx.globalAlpha=p.a;for(let i=0;i<n;i++){const uT=1-i/n,uB=1-(i+1)/n,a=dx(uT),b=dx(uB);cx.save();cx.transform(1,0,(b-a)/sh,1,p.x-p.s.w/2+a,p.y-p.s.h+i*sh);cx.drawImage(p.s.cv,0,i*sh*DPR,p.s.cv.width,Math.min(sh*DPR+1,p.s.cv.height-i*sh*DPR),0,0,p.s.w,sh+.6);cx.restore()}cx.restore()}

// ---------- 石頭、沉木、砂 ----------
function rock(c,x,y,rx,ry,seed,col){ // 有稜面的石頭
  const R=rng(seed),n=11,p=[];for(let i=0;i<n;i++){const a=Math.PI+i/(n-1)*Math.PI,k=.84+R()*.26;p.push([x+Math.cos(a)*rx*k,y+Math.sin(a)*ry*k])}
  const path=()=>{c.beginPath();c.moveTo(p[0][0],y+ry*.25);p.forEach(q=>c.lineTo(...q));c.lineTo(p[n-1][0],y+ry*.25);c.closePath()};
  c.save();path();c.fillStyle=lin(c,x-rx*.3,y-ry,x+rx*.4,y+ry*.2,[[0,mix(col,.42)],[.45,col],[1,mix(col,-.62)]]);c.fill();c.clip();
  const mid=[];for(let i=0;i<n;i++)mid.push([lerp(p[i][0],x+(R()-.5)*rx*.4,.4+R()*.2),lerp(p[i][1],y-ry*.2,.45+R()*.25)]);
  for(let i=0;i<n-1;i++){c.fillStyle=R()<.5?`rgba(255,255,245,${.05+R()*.15})`:`rgba(0,8,16,${.06+R()*.18})`;c.beginPath();c.moveTo(...p[i]);c.lineTo(...p[i+1]);c.lineTo(...mid[i+1]);c.lineTo(...mid[i]);c.fill()}
  for(let i=0;i<rx*ry/9;i++){c.fillStyle=R()<.5?'rgba(255,255,255,.07)':'rgba(0,0,0,.1)';c.fillRect(x+(R()*2-1)*rx*1.1,y-R()*ry*1.1,1+R()*3,1+R()*1.6)}
  c.strokeStyle='rgba(0,0,0,.22)';c.lineWidth=1;for(let i=0;i<5;i++){let qx=x+(R()*2-1)*rx*.7,qy=y-ry*(.5+R()*.5);c.beginPath();c.moveTo(qx,qy);for(let k=0;k<4;k++)c.lineTo(qx+=(R()-.5)*rx*.3,qy+=R()*ry*.25);c.stroke()}
  c.restore()}
function moss(c,x,y,w,n,R,cols=['#2f7a3a','#58a63f','#8cc84a']){for(let i=0;i<n;i++){const a=x+(R()-.5)*w,b=y+(R()-.5)*w*.14;c.strokeStyle=cols[R()*cols.length|0];c.lineWidth=1.1;c.beginPath();c.moveTo(a,b);c.lineTo(a+(R()-.5)*4,b-2-R()*5);c.stroke()}}
function wood(c,x,y,l,a,w,d,R){ // 沉木：遞迴分枝
  let q=[x,y],ang=a;const N=7;for(let i=0;i<N;i++){const w0=w*(1-i/N*.5),w1=w*(1-(i+1)/N*.5);ang+=(R()-.5)*.34;const z=[q[0]+Math.cos(ang)*l/N,q[1]+Math.sin(ang)*l/N],nx=-Math.sin(ang),ny=Math.cos(ang);
    c.fillStyle=lin(c,q[0]+nx*w0/2,q[1]+ny*w0/2,q[0]-nx*w0/2,q[1]-ny*w0/2,Math.cos(ang)<0?[[0,'#b08050'],[.35,'#74492a'],[1,'#26150c']]:[[0,'#26150c'],[.65,'#74492a'],[1,'#b08050']]);
    c.beginPath();c.moveTo(q[0]+nx*w0/2,q[1]+ny*w0/2);c.lineTo(z[0]+nx*w1/2,z[1]+ny*w1/2);c.arc(z[0],z[1],w1/2,ang+Math.PI/2,ang-Math.PI/2,true);c.lineTo(q[0]-nx*w0/2,q[1]-ny*w0/2);c.fill();
    c.strokeStyle='rgba(20,8,4,.3)';c.lineWidth=.8;for(let k=0;k<3;k++){const o=(R()-.5)*w0*.8;c.beginPath();c.moveTo(q[0]+nx*o,q[1]+ny*o);c.lineTo(z[0]+nx*o*.8,z[1]+ny*o*.8);c.stroke()}
    if(d>0&&i>1&&R()<.5)wood(c,z[0],z[1],l*(.4+R()*.25),ang+(R()<.5?-1:1)*(.5+R()*.5),w1*.62,d-1,R);q=z}
  if(d>1)moss(c,x+Math.cos(a)*l*.4,y+Math.sin(a)*l*.4-w*.4,l*.4,60,R)}
function sand(c,y0,cols,R,wave=5){
  c.fillStyle=lin(c,0,y0-6,0,H,[[0,cols[0]],[.4,cols[1]],[1,cols[2]]]);c.beginPath();c.moveTo(0,H);for(let x=0;x<=W+8;x+=8)c.lineTo(x,y0+Math.sin(x*.012+1)*wave+Math.sin(x*.031)*wave*.4);c.lineTo(W,H);c.fill();
  const n=Math.min(5200,W*(H-y0)/14);for(let i=0;i<n;i++){const y=y0+6+R()*(H-y0),s=.6+1.5*(y-y0)/(H-y0);c.fillStyle=['rgba(255,255,255,.28)','rgba(60,35,10,.26)','rgba(255,235,190,.35)','rgba(110,75,40,.25)'][R()*4|0];c.fillRect(R()*W,y,s*1.3,s)}}

// ---------- 裝飾 ----------
const DECOR=[
 {id:'castle',name:'水底城堡',d:'小魚的豪宅',p:150,x:.36,dy:.1,w:124,h:118},
 {id:'wreck',name:'沉船殘骸',d:'海盜遺留的老船',p:300,x:.77,dy:-.02,w:172,h:122},
 {id:'chest',name:'寶箱',d:'會冒泡的寶藏',p:200,x:.6,dy:.34,w:74,h:66},
 {id:'statue',name:'神殿遺跡',d:'古老的石柱',p:250,x:.13,dy:.02,w:96,h:112},
 {id:'plant',name:'大水草叢',d:'茂密的水草',p:80},
];
const DECOR_DRAW={ // 原點在底部中央
 castle(c){const stone=(x,w,h,tone)=>{c.fillStyle=lin(c,x,0,x+w,0,[[0,mix(tone,.3)],[.4,tone],[1,mix(tone,-.45)]]);c.fillRect(x,-h,w,h);
   for(let r=0,y=0;y<h-3;y+=7,r++)for(let b=r%2?-6:0;b<w;b+=12){c.fillStyle=(r*7+b)%5<2?'rgba(255,255,255,.1)':'rgba(0,0,0,.07)';const a=Math.max(0,b)+.6,e=Math.min(w,b+12)-.6;if(e>a)c.fillRect(x+a,-y-6.4,e-a,5.8)}
   c.fillStyle=mix(tone,.12);for(let i=0;i<4;i++)c.fillRect(x-2+i*(w+4)/3.7,-h-6,(w+4)/6,8);c.fillRect(x-2,-h,w+4,3)};
  const roof=(x,w,h)=>{c.fillStyle=lin(c,x,0,x+w,0,[[0,'#f0785a'],[.45,'#c9432f'],[1,'#6e1c1a']]);c.beginPath();c.moveTo(x-5,-h-4);c.lineTo(x+w/2,-h-34);c.lineTo(x+w+5,-h-4);c.quadraticCurveTo(x+w/2,-h+2,x-5,-h-4);c.fill();c.strokeStyle='#5a4630';c.lineWidth=1.4;c.beginPath();c.moveTo(x+w/2,-h-33);c.lineTo(x+w/2,-h-45);c.stroke();c.fillStyle='#ffc52e';c.beginPath();c.moveTo(x+w/2,-h-45);c.lineTo(x+w/2+11,-h-41);c.lineTo(x+w/2,-h-37);c.fill()};
  stone(-14,28,66,'#c9b48a');roof(-14,28,66);stone(-32,64,42,'#d3c096');stone(-52,25,58,'#d8c69c');roof(-52,25,58);stone(28,25,50,'#cbb88c');roof(28,25,50);
  c.fillStyle='#22180f';c.beginPath();c.moveTo(-11,0);c.lineTo(-11,-18);c.arc(0,-18,11,Math.PI,0);c.lineTo(11,0);c.fill();c.strokeStyle='#8b7650';c.lineWidth=2.5;c.stroke();
  for(const[x,y] of [[-39.5,-42],[40.5,-36],[0,-54],[-22,-30],[22,-30]]){c.fillStyle='#2a1d12';c.beginPath();c.moveTo(x-3,y+8);c.lineTo(x-3,y);c.arc(x,y,3,Math.PI,0);c.lineTo(x+3,y+8);c.fill()}},
 wreck(c){c.save();c.translate(0,-22);c.rotate(-.16);
  c.strokeStyle='#4e3118';c.lineWidth=6;c.lineCap='round';c.beginPath();c.moveTo(-6,-16);c.lineTo(-2,-88);c.stroke();c.lineWidth=4;c.beginPath();c.moveTo(-34,-70);c.lineTo(30,-74);c.stroke();
  c.fillStyle=lin(c,0,-72,0,-28,[[0,'#d8d0b4'],[1,'#8f8a72']]);c.beginPath();c.moveTo(-32,-68);c.quadraticCurveTo(0,-62,28,-72);c.quadraticCurveTo(34,-50,24,-36);c.lineTo(15,-44);c.lineTo(8,-32);c.lineTo(-4,-42);c.lineTo(-14,-30);c.lineTo(-24,-40);c.quadraticCurveTo(-28,-54,-32,-68);c.fill();c.fillStyle='#3a3a34';c.beginPath();c.arc(-2,-54,6,0,7);c.fill();c.fillRect(-5,-50,6,5);
  const hull=()=>{c.beginPath();c.moveTo(-80,-28);c.quadraticCurveTo(-66,22,-14,24);c.quadraticCurveTo(52,24,82,-40);c.lineTo(56,-34);c.lineTo(48,-18);c.lineTo(20,-22);c.lineTo(12,-12);c.lineTo(-14,-20);c.lineTo(-38,-14);c.lineTo(-50,-26);c.closePath()};
  hull();c.fillStyle=lin(c,0,-36,0,26,[[0,'#a4703e'],[.5,'#6f4422'],[1,'#2c190c']]);c.fill();c.save();hull();c.clip();for(let i=0;i<8;i++){c.strokeStyle=i%2?'rgba(20,8,0,.55)':'rgba(255,220,170,.12)';c.lineWidth=1.6;c.beginPath();c.moveTo(-84,-26+i*7);c.quadraticCurveTo(0,-4+i*7,84,-38+i*8);c.stroke()}c.restore();
  for(const[x,y] of [[-42,-2],[-18,4],[8,4],[34,-4]]){c.fillStyle='#b98d3c';c.beginPath();c.arc(x,y,6,0,7);c.fill();c.fillStyle='#120b06';c.beginPath();c.arc(x,y,4,0,7);c.fill()}
  c.fillStyle='#140c06';c.beginPath();c.moveTo(48,2);c.lineTo(60,-6);c.lineTo(62,4);c.lineTo(52,12);c.fill();c.restore()},
 chest(c){c.fillStyle='rgba(255,214,90,.0)';const wd=[[0,'#b87a3c'],[.5,'#8a5424'],[1,'#4a2a10']];
  c.save();c.translate(-26,-27);c.rotate(-.55);c.fillStyle=lin(c,0,-20,0,0,wd);c.beginPath();c.moveTo(0,0);c.lineTo(52,0);c.lineTo(52,-8);c.quadraticCurveTo(26,-26,0,-8);c.fill();c.fillStyle='#e9b93a';for(const x of [5,41]){c.beginPath();c.moveTo(x,0);c.lineTo(x+6,0);c.lineTo(x+6,-13);c.lineTo(x,-11);c.fill()}c.restore();
  c.fillStyle='#3a1e08';c.fillRect(-26,-30,52,8);const R=rng(8);for(let i=0;i<34;i++){const x=-22+R()*44,y=-26-R()*9*(1-Math.abs(x)/26);c.fillStyle=['#ffd84a','#ffe98a','#eea81e'][i%3];c.beginPath();c.ellipse(x,y,4.4,2.7,R()-.5,0,7);c.fill();c.strokeStyle='rgba(140,80,0,.5)';c.lineWidth=.6;c.stroke()}c.fillStyle='#e8405a';c.beginPath();c.arc(9,-33,4,0,7);c.fill();c.fillStyle='#46d0e8';c.beginPath();c.arc(-10,-32,3.4,0,7);c.fill();
  c.fillStyle=lin(c,0,-26,0,0,wd);rr(c,-27,-25,54,25,3);c.fill();c.strokeStyle='rgba(30,12,0,.4)';c.lineWidth=1.2;for(const y of [-17,-9]){c.beginPath();c.moveTo(-26,y);c.lineTo(26,y);c.stroke()}
  c.fillStyle=lin(c,0,-25,0,0,[[0,'#ffe07a'],[1,'#b8781a']]);for(const x of [-23,16])c.fillRect(x,-25,7,25);rr(c,-6,-24,12,13,3);c.fill();c.fillStyle='#4a2608';c.beginPath();c.arc(0,-18,2,0,7);c.fill();c.fillRect(-1,-18,2,5)},
 statue(c){const col=(x,h,brk,k)=>{c.fillStyle=lin(c,x-9*k,0,x+9*k,0,[[0,'#f5f1e4'],[.4,'#d9d2bd'],[1,'#7d7866']]);c.beginPath();c.moveTo(x-9*k,0);c.lineTo(x-8*k,-h);if(brk){c.lineTo(x-3*k,-h-8);c.lineTo(x+2*k,-h-2);c.lineTo(x+8*k,-h-6)}else c.lineTo(x+8*k,-h);c.lineTo(x+9*k,0);c.fill();
   c.strokeStyle='rgba(60,50,30,.28)';c.lineWidth=1.6;for(let i=-2;i<=2;i++){c.beginPath();c.moveTo(x+i*3.4*k,-4);c.lineTo(x+i*3.1*k,-h+3);c.stroke()}
   c.fillStyle=lin(c,x-14*k,0,x+14*k,0,[[0,'#f8f4e8'],[1,'#8b8570']]);rr(c,x-14*k,-7,28*k,8,2);c.fill();if(!brk){rr(c,x-13*k,-h-5,26*k,6,2);c.fill()}};
  col(-28,86,0,1);col(6,86,0,1);c.fillStyle=lin(c,0,-112,0,-88,[[0,'#f5f0e0'],[1,'#a59e88']]);c.fillRect(-46,-97,70,8);c.beginPath();c.moveTo(-46,-98);c.lineTo(-11,-112);c.lineTo(10,-103);c.lineTo(14,-98);c.fill();col(36,44,1,.95)}
};
const decorCache={};
function decorArt(id,s){const key=id+s;if(decorCache[key])return decorCache[key];const d=DECOR.find(q=>q.id===id),q=mkCanvas(d.w*s,d.h*s),c=q.getContext('2d'),R=rng(id.length*77);c.scale(s,s);c.translate(d.w/2,d.h-3);c.save();DECOR_DRAW[id](c);c.restore();
  c.globalCompositeOperation='source-atop';for(let i=0;i<900;i++){c.fillStyle=R()<.5?'rgba(255,255,255,.07)':'rgba(0,0,0,.09)';c.fillRect((R()-.5)*d.w,-R()*d.h,1+R()*3,1+R()*2)}
  c.fillStyle=lin(c,0,-d.h,0,0,[[0,'rgba(200,255,240,.14)'],[.5,'rgba(0,40,40,0)'],[1,'rgba(0,30,30,.42)']]);c.fillRect(-d.w/2,-d.h,d.w,d.h);
  c.globalCompositeOperation='source-over';if(id!=='chest')moss(c,0,-3,d.w*.7,110,R);return decorCache[key]=q}
const decorX=id=>DECOR.find(d=>d.id===id).x*W;

// ---------- 家裡的水草缸 ----------
function buildTank(){
  if(tank){buildNursery();return}
  const[l,c]=layer(),R=rng(2024),fy=FLOOR;
  c.fillStyle=lin(c,0,0,0,H,[[0,'#c8f0e4'],[.16,'#86cfc6'],[.5,'#3a9096'],[.85,'#175058'],[1,'#103a42']]);c.fillRect(0,0,W,H);
  c.fillStyle=rad(c,W*.5,-H*.05,10,H*.75,[[0,'rgba(255,255,236,.85)'],[.35,'rgba(214,255,234,.35)'],[1,'rgba(180,255,230,0)']]);c.fillRect(0,0,W,H);
  // 遠景：模糊的水草牆
  for(const[bl,al,col,hh] of [[7,.42,'#2f8a72',.52],[3.5,.6,'#1f6f55',.38]]){const[q,z]=layer();for(let i=0;i<W/9;i++){const x=R()*W,e=Math.abs(x/W-.5)*2,h=H*hh*(.35+e*.65)*(.6+R()*.4);if(i%3)ribbon(z,x,fy+20,h,5+R()*6,(R()-.5)*50,blend(col,R()<.5?'#8ac05a':'#0f4a4a',R()*.5),R);else for(let k=0;k<h/9;k++){const a=k%2?-.4:Math.PI+.4;leaf(z,x+Math.sin(k*.2)*4,fy+20-k*9,13,4,a,blend(col,'#c86a6a',R()*.35))}}c.save();c.setTransform(1,0,0,1,0,0);c.globalAlpha=al;c.filter=`blur(${bl*DPR}px)`;c.drawImage(q,0,0);c.restore()}
  // 沉木與主石
  const k=clamp(Math.min(W/430,H/760),.8,1.7);
  const[q,z]=layer();wood(z,W*.93,fy+26,Math.min(W*.72,300*k),-2.55,34*k,3,rng(41));wood(z,W*.86,fy+22,190*k,-1.9,22*k,2,rng(17));
  c.save();c.setTransform(1,0,0,1,0,0);c.drawImage(q,0,0);c.restore();
  rock(c,W*.2,fy+18,92*k,66*k,5,'#74807c');rock(c,W*.055,fy+24,72*k,44*k,9,'#66736f');rock(c,W*.9,fy+26,84*k,48*k,12,'#6d7a76');
  // 後方草坡
  c.fillStyle=lin(c,0,fy-8,0,fy+40,[[0,'#2c6e35'],[1,'#1d4a2a']]);c.beginPath();c.moveTo(0,H);for(let x=0;x<=W+8;x+=8)c.lineTo(x,fy+6-Math.pow(Math.abs(x/W-.46)*2,2)*20+Math.sin(x*.05)*2);c.lineTo(W,H);c.fill();
  // 砂路與前景草皮
  const lawn=(y0,y1,n,edge)=>{for(let i=0;i<n;i++){const t=Math.pow(i/n,.8),y=lerp(y0,y1,t),x=R()*W,e=edge(x/W,t);if(R()>e)continue;const h=(5+R()*7)*(.7+t*.9)*k;c.strokeStyle=blend(['#3f9a3c','#6cc04a','#2f7f3a','#9ad85a'][R()*4|0],'#0e3a22',(1-t)*.3*R());c.lineWidth=1+t*.8;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+(R()-.5)*4,y-h*.6,x+(R()-.5)*9,y-h);c.stroke()}};
  c.fillStyle=lin(c,0,fy,0,H,[[0,'#d9c493'],[.5,'#c2a56c'],[1,'#7f6438']]);c.beginPath();c.moveTo(W*.44,fy+8);c.bezierCurveTo(W*.36,fy+(H-fy)*.3,W*.1,fy+(H-fy)*.5,-10,H);c.lineTo(W+10,H);c.bezierCurveTo(W*.86,fy+(H-fy)*.45,W*.52,fy+(H-fy)*.35,W*.5,fy+8);c.fill();
  c.save();c.clip();for(let i=0;i<Math.min(5000,W*8);i++){const y=fy+R()*(H-fy),s=.7+1.8*(y-fy)/(H-fy);c.fillStyle=['rgba(255,255,255,.35)','rgba(70,40,10,.28)','rgba(255,240,200,.35)'][i%3];c.fillRect(R()*W,y,s*1.3,s)}c.restore();
  lawn(fy+4,H+6,Math.min(9000,W*13),(x,t)=>{const l=.44-.44*Math.pow(t,1.1),r=.5+.46*Math.pow(t,1.5);return x<l||x>r?1:Math.max(0,1-Math.min(x-l,r-x)*28)*.6});
  for(let i=0;i<16;i++){const t=R(),x=W*(.3+R()*.4),y=fy+20+t*(H-fy-30),r=(2+R()*4)*(.6+t);c.fillStyle=rad(c,x-r*.3,y-r*.4,.5,r*1.4,[[0,'#eceae0'],[1,'#7f7c72']]);c.beginPath();c.ellipse(x,y,r*1.3,r,0,0,7);c.fill()}
  tankBG=l;
  // 會搖的水草
  plants=[];const add=(x,dy,w,h,fn,amp,front,a)=>plants.push({x:x*W,y:FLOOR+dy,s:sprite(w*k,h*k,fn),amp:amp*k,ph:R()*9,front,a});
  add(.02,16,90,300,PLANT.vallis(R,'#4fa83e'),16);add(.14,8,80,220,PLANT.vallis(R,'#5fb548'),14);add(.3,10,84,120,PLANT.rotala(R,'#4f9a3a','#e8506a'),7);add(.99,12,100,270,PLANT.vallis(R,'#4a9f46'),16);
  add(.66,12,92,104,PLANT.rotala(R,'#6aa83a','#ff8a4a'),6);add(.8,20,84,74,PLANT.fern(R,'#2f8a4a'),5);add(.1,30,96,80,PLANT.fern(R,'#3a9a4a'),5,true);add(.92,40,84,58,PLANT.anubias(R,'#2a7a44'),3,true);
  if(S.decor.includes('plant')){add(.24,26,90,170,PLANT.rotala(R,'#4a9a3a','#c8408a'),8);add(.46,8,90,210,PLANT.vallis(R,'#8ac84a'),14);add(.52,12,90,130,PLANT.rotala(R,'#7ab83a','#ffb03a'),7)}
}
// ---------- 寶寶魚缸：粉色系，中間一個貝殼窩放蛋 ----------
const nestPos=()=>({x:W*.5,y:FLOOR+16,k:clamp(Math.min(W/430,H/760),.8,1.7)});
function buildNursery(){
  const[l,c]=layer(),R=rng(77),fy=FLOOR,k=nestPos().k;
  c.fillStyle=lin(c,0,0,0,H,[[0,'#ffc9b8'],[.25,'#fbbfc6'],[.6,'#c9b4dd'],[1,'#7f8fc4']]);c.fillRect(0,0,W,H);
  c.fillStyle=rad(c,W*.5,0,10,H*.7,[[0,'rgba(255,250,236,.55)'],[1,'rgba(255,250,236,0)']]);c.fillRect(0,0,W,H);
  for(let i=0;i<26;i++){const x=R()*W,y=R()*fy,r=(10+R()*34)*k;c.fillStyle=rad(c,x,y,r*.6,r,[[0,'rgba(255,255,255,.13)'],[.9,'rgba(255,255,255,.2)'],[1,'rgba(255,255,255,0)']]);c.beginPath();c.arc(x,y,r,0,7);c.fill()}
  const[q,z]=layer();for(let i=0;i<W/11;i++){const x=R()*W,e=Math.abs(x/W-.5)*2;ribbon(z,x,fy+20,H*.4*(.25+e*.75)*(.6+R()*.4),6+R()*7,(R()-.5)*60,blend('#9a86c8','#6fb8a8',R()),R)}
  c.save();c.setTransform(1,0,0,1,0,0);c.globalAlpha=.5;c.filter=`blur(${5*DPR}px)`;c.drawImage(q,0,0);c.restore();
  sand(c,fy+4,['#fffaf0','#f6e3cf','#c8a9a4'],R,4);
  const ball=(x,y,r,col,fuzzy)=>{c.fillStyle='rgba(110,70,90,.2)';c.beginPath();c.ellipse(x,y+r*.12,r*1.1,r*.25,0,0,7);c.fill();c.fillStyle=rad(c,x-r*.35,y-r*1.25,r*.1,r*1.5,[[0,mix(col,.5)],[.5,col],[1,mix(col,-.45)]]);c.beginPath();c.arc(x,y-r*.85,r,0,7);c.fill();
    if(fuzzy)for(let i=0;i<r*14;i++){const a=R()*6.283,d=Math.sqrt(R())*r,px0=x+Math.cos(a)*d,py0=y-r*.85+Math.sin(a)*d;c.strokeStyle=R()<.5?'rgba(190,230,120,.5)':'rgba(20,70,40,.3)';c.lineWidth=1;c.beginPath();c.moveTo(px0,py0);c.lineTo(px0+Math.cos(a)*4,py0+Math.sin(a)*4);c.stroke()}};
  ball(W*.13,fy+26,34*k,'#5f9f4c',1);ball(W*.24,fy+38,21*k,'#6fae52',1);ball(W*.87,fy+30,28*k,'#5f9f4c',1);
  for(let i=0;i<44;i++){const x=R()*W,y=fy+24+R()*(H-fy-30),r=(3+R()*7)*k*(.6+(y-fy)/(H-fy)*.7);c.fillStyle=rad(c,x-r*.3,y-r*.4,.5,r*1.4,[[0,'#ffffff'],[1,pickOf2(R,['#f0b8c0','#c9bfe6','#a9d6d2','#f3d3a4'])]]);c.beginPath();c.ellipse(x,y,r*1.3,r,0,0,7);c.fill()}
  // 貝殼窩
  const n=nestPos(),r=74*k;c.fillStyle='rgba(110,70,90,.25)';c.beginPath();c.ellipse(n.x,n.y+12*k,r*1.1,13*k,0,0,7);c.fill();
  const N=9;for(let i=0;i<N;i++){const a=Math.PI*(1.04+.92*i/(N-1)),x=n.x+Math.cos(a)*r,y=n.y+8*k+Math.sin(a)*r*1.02;c.fillStyle=lin(c,n.x,n.y,x,y,[[0,'#f58fa6'],[.55,'#ffc0c4'],[1,'#fff1e6']]);const b=.2;c.beginPath();c.moveTo(n.x,n.y+12*k);c.lineTo(n.x+Math.cos(a-b)*r,n.y+8*k+Math.sin(a-b)*r);c.arc(x,y,r*.2,a-1.5,a+1.5);c.lineTo(n.x,n.y+12*k);c.fill();c.strokeStyle='rgba(200,80,110,.3)';c.lineWidth=1.4;c.stroke()}
  c.fillStyle=lin(c,0,n.y-14*k,0,n.y+22*k,[[0,'#ffe9e0'],[1,'#ee94a6']]);c.beginPath();c.moveTo(n.x-r*.98,n.y-8*k);c.quadraticCurveTo(n.x,n.y+14*k,n.x+r*.98,n.y-8*k);c.quadraticCurveTo(n.x+r*.7,n.y+26*k,n.x,n.y+26*k);c.quadraticCurveTo(n.x-r*.7,n.y+26*k,n.x-r*.98,n.y-8*k);c.fill();
  tankBG=l;plants=[];const add=(x,dy,w,h,fn,amp,front)=>plants.push({x:x*W,y:FLOOR+dy,s:sprite(w*k,h*k,fn),amp:amp*k,ph:R()*9,front});
  add(.03,14,92,250,PLANT.vallis(R,'#7fc08a'),15);add(.17,10,92,150,PLANT.rotala(R,'#7fb86a','#ff8fb0'),8);add(.97,14,92,270,PLANT.vallis(R,'#86c8a0'),15);add(.82,10,92,130,PLANT.rotala(R,'#8fc070','#ffb48a'),7);add(.99,44,90,64,PLANT.anubias(R,'#4f9f6a'),3,true);add(.02,46,90,70,PLANT.fern(R,'#5fae6a'),4,true)}
const pickOf2=(R,a)=>a[R()*a.length|0];
function drawEgg(x,y,r,sp,prog,ph){const C=sp.kind==='turtle'?'#fff3dc':blend((sp.art.c||['','#ffffff'])[1],'#ffffff',.55),w=prog>.75?Math.sin(T*22+ph)*.16:Math.sin(T*2+ph)*.05;
  cx.save();cx.translate(x,y);cx.rotate(w);cx.fillStyle=rad(cx,-r*.35,-r*.45,r*.1,r*1.5,[[0,'#ffffff'],[.5,C],[1,blend(C,'#c0607c',.45)]]);cx.beginPath();cx.ellipse(0,0,r*.88,r*1.05,0,0,7);cx.fill();
  if(prog>.35){cx.fillStyle='rgba(40,30,50,.6)';cx.beginPath();cx.arc(-r*.15,0,r*.13,0,7);cx.arc(r*.3,0,r*.13,0,7);cx.fill()}
  if(prog>.75){cx.strokeStyle='rgba(120,60,70,.75)';cx.lineWidth=1.6;cx.beginPath();cx.moveTo(-r*.8,-r*.25);for(let i=1;i<=6;i++)cx.lineTo(-r*.8+i*r*.27,-r*.25+(i%2?-1:1)*r*.13);cx.stroke()}
  cx.fillStyle='rgba(255,255,255,.9)';cx.beginPath();cx.ellipse(-r*.32,-r*.5,r*.2,r*.12,-.6,0,7);cx.fill();cx.restore()}
function heart(c,x,y,s,col){c.fillStyle=col;c.beginPath();c.moveTo(x,y+s*.45);c.bezierCurveTo(x-s*.95,y-s*.15,x-s*.5,y-s*.75,x,y-s*.25);c.bezierCurveTo(x+s*.5,y-s*.75,x+s*.95,y-s*.15,x,y+s*.45);c.fill()}
function placeDecor(c,d){const k=clamp(Math.min(W/430,H/760),.8,1.7),s=k*1.12,a=decorArt(d.id,Math.round(s*DPR*10)/10),y=FLOOR+(H-FLOOR)*d.dy+8;c.fillStyle='rgba(10,25,15,.35)';c.beginPath();c.ellipse(d.x*W,y-2,d.w*s*.46,7*k,0,0,7);c.fill();c.drawImage(a,d.x*W-d.w*s/2,y-d.h*s,d.w*s,d.h*s)}

// ---------- 光影共用 ----------
let caustic=null;
function buildCaustic(){ // 可拼接的水紋光斑
  const n=192,q=mkCanvas(n,n),c=q.getContext('2d'),im=c.createImageData(n,n),R=rng(5),P=[];for(let i=0;i<22;i++)P.push([R()*n,R()*n]);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){let a=1e9,b=1e9;for(const p of P){let dx=Math.abs(x-p[0]),dy=Math.abs(y-p[1]);dx=Math.min(dx,n-dx);dy=Math.min(dy,n-dy);const d=Math.sqrt(dx*dx+dy*dy);if(d<a){b=a;a=d}else if(d<b)b=d}
    const v=Math.pow(clamp(1-(b-a)/13,0,1),2.6),i=(y*n+x)*4;im.data[i]=im.data[i+1]=255;im.data[i+2]=235;im.data[i+3]=v*255}
  c.putImageData(im,0,0);caustic=q}
function drawCaustic(y0,y1,a,squash){cx.save();cx.beginPath();cx.rect(0,y0,W,y1-y0);cx.clip();cx.globalCompositeOperation='lighter';
  for(const[sx,sy,sc,al] of [[9,5,1.1,a],[-7,4,1.5,a*.8]]){const s=192*sc,h=s*squash;cx.globalAlpha=al;const ox=((T*sx)%s+s)%s,oy=((T*sy*squash)%h+h)%h;for(let x=ox-s;x<W;x+=s)for(let y=y0+oy-h;y<y1;y+=h)cx.drawImage(caustic,x,y,s,h)}cx.restore()}
let raySp=null;
function buildRay(){const w=64,h=128;raySp=mkCanvas(w,h);const c=raySp.getContext('2d');c.fillStyle=lin(c,0,0,w,0,[[0,'rgba(255,255,255,0)'],[.35,'rgba(255,255,255,.75)'],[.55,'rgba(255,255,255,1)'],[1,'rgba(255,255,255,0)']]);c.fillRect(0,0,w,h);c.globalCompositeOperation='destination-in';c.fillStyle=lin(c,0,0,0,h,[[0,'#000'],[.5,'rgba(0,0,0,.45)'],[1,'rgba(0,0,0,0)']]);c.fillRect(0,0,w,h)}
function drawRays(y0,a){cx.save();cx.globalCompositeOperation='lighter';const h=(H-y0)*.92;for(let i=0;i<7;i++){const u=i*.16+.02+Math.sin(T*.13+i*1.9)*.06,w=(34+i%3*34)*SCALE;cx.save();cx.globalAlpha=Math.max(0,a*(.5+.5*Math.sin(T*.45+i*2.1)));cx.transform(1,0,(u-.5)*.55,1,u*W,y0);cx.drawImage(raySp,-w/2,0,w,h);cx.restore()}cx.restore()}
function drawSnow(y0){cx.fillStyle='rgba(255,255,255,.34)';for(const s of snow){if(s.y<y0)continue;cx.beginPath();cx.arc(s.x+Math.sin(T*.4+s.ph)*8,s.y,s.r,0,7);cx.fill()}}
function drawBubble(b){cx.fillStyle=rad(cx,b.x,b.y,b.r*.4,b.r,[[0,'rgba(255,255,255,.04)'],[1,'rgba(255,255,255,.4)']]);cx.beginPath();cx.arc(b.x,b.y,b.r,0,7);cx.fill();cx.strokeStyle='rgba(255,255,255,.6)';cx.lineWidth=.8;cx.stroke();cx.fillStyle='rgba(255,255,255,.95)';cx.beginPath();cx.arc(b.x-b.r*.35,b.y-b.r*.4,b.r*.22,0,7);cx.fill()}

// ---------- 海邊 ----------
const TOD={
 dawn:{name:'清晨',sky:['#7f9be0','#f4b8b0','#ffe9bf'],sun:'#fff0cf',sunY:.72,glow:'255,214,170',cloud:'#ffe3dc',shade:'#b59ac0',w:['#6fc7cf','#2f8fb0','#1b5a8c','#0d2f5c'],isle:'#7d86a8',ra:.2},
 day:{name:'白天',sky:['#3f97e4','#8fd0f4','#e2f6f6'],sun:'#fffbe0',sunY:.3,glow:'255,250,210',cloud:'#ffffff',shade:'#b7cfe2',w:['#4fd0d4','#1f9cc4','#1464a0','#0a3468'],isle:'#5f9a8c',ra:.26},
 dusk:{name:'黃昏',sky:['#46489a','#e2758a','#ffc27a'],sun:'#ffd98a',sunY:.76,glow:'255,160,90',cloud:'#ffc2a8',shade:'#9a5a8c',w:['#5a9fb8','#2a6f9c','#1c457c','#0c2350'],isle:'#5c4f7c',ra:.18},
 night:{name:'夜晚',moon:1,sky:['#0b1440','#1d3272','#41639c'],sun:'#fff8da',sunY:.3,glow:'210,225,255',cloud:'#5a6da4',shade:'#2a3a70',w:['#2f6f9a','#17477c','#0d2a5c','#071536'],isle:'#1d2c56',ra:.13}
};
const WXN={clear:{name:'晴天'},cloud:{name:'多雲'},rain:{name:'下雨'}};
let ENV={tod:'day',wx:'clear'},cloudSp=[],boat=null;const LH={x:0,y:0};
function puff(w,h,col,shade,seed){return sprite(w,h,(c)=>{const R=rng(seed),b=[];for(let i=0;i<20;i++){const x=w*(.16+R()*.68),e=1-Math.pow(Math.abs(x/w-.5)*2,2);b.push([x,h*(.64-R()*.32*e),h*(.12+.12*e*R()+.03)])}for(const[x,y,r] of b){c.fillStyle=rad(c,x,y+r*.35,0,r,[[0,rgba(shade,.75)],[.6,rgba(shade,.35)],[1,rgba(shade,0)]]);c.beginPath();c.arc(x,y+r*.35,r,0,7);c.fill()}for(const[x,y,r] of b){c.fillStyle=rad(c,x-r*.15,y-r*.25,0,r*.95,[[0,rgba(col,.95)],[.55,rgba(col,.6)],[1,rgba(col,0)]]);c.beginPath();c.arc(x,y,r,0,7);c.fill()}})}
function coral(c,type,x,y,s,col,R){
  if(type==='branch'){const br=(x,y,l,a,w,d)=>{const x2=x+Math.cos(a)*l,y2=y+Math.sin(a)*l;c.lineCap='round';c.strokeStyle=mix(col,-.4+(4-d)*.1);c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke();c.strokeStyle=mix(col,.1+(4-d)*.08);c.lineWidth=w*.5;c.beginPath();c.moveTo(x-w*.16,y);c.lineTo(x2-w*.16,y2);c.stroke();if(d>0){const n=R()<.4?3:2;for(let i=0;i<n;i++)br(x2,y2,l*(.66+R()*.2),a+(i-(n-1)/2)*.75+(R()-.5)*.3,w*.68,d-1)}else{c.fillStyle=mix(col,.65);c.beginPath();c.arc(x2,y2,w*.55,0,7);c.fill()}};for(const a of [-.5,0,.5])br(x+a*s*.3,y,s*.3,-Math.PI/2+a,s*.11,3)}
  else if(type==='brain'){c.save();c.beginPath();c.ellipse(x,y,s*.62,s*.5,0,Math.PI,0);c.closePath();c.fillStyle=rad(c,x-s*.15,y-s*.38,2,s*.8,[[0,mix(col,.45)],[.5,col],[1,mix(col,-.55)]]);c.fill();c.clip();for(let i=0;i<16;i++){c.strokeStyle=i%2?rgba('#000000',.2):rgba('#ffffff',.22);c.lineWidth=s*.022;c.beginPath();for(let k=0;k<=26;k++){const u=k/26,xx=x-s*.65+u*s*1.3,yy=y-s*.52+i*s*.035+Math.sin(u*24+i*.9)*s*.03-Math.sin(u*Math.PI)*s*.06;k?c.lineTo(xx,yy):c.moveTo(xx,yy)}c.stroke()}c.restore()}
  else if(type==='fan'){const br=(x,y,l,a,w,d)=>{const x2=x+Math.cos(a)*l,y2=y+Math.sin(a)*l;c.strokeStyle=blend(col,'#ffffff',(6-d)*.05);c.lineWidth=w;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke();if(d>0){br(x2,y2,l*.84,a-.2-R()*.2,w*.76,d-1);br(x2,y2,l*.84,a+.2+R()*.2,w*.76,d-1)}};br(x,y,s*.27,-Math.PI/2,s*.06,6)}
  else if(type==='tube'){const t=[];for(let i=0;i<6;i++)t.push([x+(i-2.5)*s*.17+(R()-.5)*s*.05,s*(.4+R()*.6)]);for(const[tx,h] of t){const w=s*.085;c.fillStyle=lin(c,tx-w,0,tx+w,0,[[0,mix(col,.35)],[.4,col],[1,mix(col,-.5)]]);c.beginPath();c.moveTo(tx-w*.7,y);c.quadraticCurveTo(tx-w*.8,y-h*.5,tx-w,y-h);c.lineTo(tx+w,y-h);c.quadraticCurveTo(tx+w*.8,y-h*.5,tx+w*.7,y);c.fill();c.fillStyle=mix(col,.4);c.beginPath();c.ellipse(tx,y-h,w,w*.42,0,0,7);c.fill();c.fillStyle=mix(col,-.75);c.beginPath();c.ellipse(tx,y-h,w*.72,w*.28,0,0,7);c.fill()}}
  else{c.fillStyle=mix(col,-.45);c.fillRect(x-s*.05,y-s*.36,s*.1,s*.36);for(let i=0;i<3;i++){const w=s*(.62-i*.13),yy=y-s*(.3+i*.12);c.fillStyle=lin(c,0,yy-s*.06,0,yy+s*.07,[[0,mix(col,.4)],[.5,col],[1,mix(col,-.55)]]);c.beginPath();c.ellipse(x+(i-1)*s*.06,yy,w,s*.075,0,0,7);c.fill();for(let k=0;k<24;k++){c.fillStyle=rgba('#ffffff',.35);c.beginPath();c.arc(x+(i-1)*s*.06+(R()*2-1)*w*.9,yy-s*.03,s*.012,0,7);c.fill()}}}}
function buildSea(){
  const E=TOD[ENV.tod],[l,c]=layer(),R=rng(99),k=clamp(Math.min(W/430,H/760),.8,1.7),hz=FS*.76; // hz=海平線
  c.fillStyle=lin(c,0,0,0,hz,[[0,E.sky[0]],[.62,E.sky[1]],[1,E.sky[2]]]);c.fillRect(0,0,W,hz+2);
  const sx=W*.7,sy=hz*E.sunY;if(E.moon)for(let i=0;i<120;i++){c.fillStyle=`rgba(255,255,245,${.2+R()*.7})`;c.beginPath();c.arc(R()*W,R()*hz*.9,.4+R()*1.1,0,7);c.fill()}
  c.fillStyle=rad(c,sx,sy,4,FS*1.1,[[0,`rgba(${E.glow},.95)`],[.18,`rgba(${E.glow},.5)`],[1,`rgba(${E.glow},0)`]]);c.fillRect(0,0,W,hz);
  c.fillStyle=E.sun;c.beginPath();c.arc(sx,sy,FS*.075,0,7);c.fill();if(E.moon){c.fillStyle='rgba(190,185,150,.45)';for(const[a,b,r] of [[-.3,-.2,.2],[.3,.25,.28],[-.1,.45,.14]]){c.beginPath();c.arc(sx+a*FS*.075,sy+b*FS*.075,r*FS*.075,0,7);c.fill()}}
  if(ENV.wx!=='clear'){c.fillStyle=ENV.wx==='rain'?'rgba(74,88,108,.62)':'rgba(140,152,168,.34)';c.fillRect(0,0,W,hz+2)}
  // 遠島，越遠越淡
  for(const[a,h,off,f] of [[.45,.2,.4,.011],[.85,.13,2.1,.017]]){c.fillStyle=blend(E.isle,ENV.wx==='rain'?'#8493a4':E.sky[2],1-a);c.beginPath();c.moveTo(0,hz);for(let x=0;x<=W+6;x+=6)c.lineTo(x,hz-Math.max(0,FS*h*(Math.sin(x*f+off)+.35*Math.sin(x*f*2.7+off)+.15*Math.sin(x*f*7))));c.lineTo(W,hz);c.fill()}
  {const x=W*.9,b=hz-FS*.03,h=FS*.3,w=FS*.036;c.fillStyle=blend(E.isle,'#000000',.15);c.beginPath();c.ellipse(x,hz,FS*.17,FS*.06,0,Math.PI,0);c.fill();for(let i=0;i<5;i++){const y0=b-h*i/5,y1=b-h*(i+1)/5,w0=w*(1.25-i*.1),w1=w*(1.25-(i+1)*.1);c.fillStyle=lin(c,x-w,0,x+w,0,i%2?[[0,'#f07a62'],[1,'#8f2a24']]:[[0,'#ffffff'],[1,'#9fa8b4']]);c.beginPath();c.moveTo(x-w0,y0);c.lineTo(x-w1,y1);c.lineTo(x+w1,y1);c.lineTo(x+w0,y0);c.fill()}
   c.fillStyle='#38404c';c.fillRect(x-w,b-h-2,w*2,2.5);c.fillStyle=E.moon||ENV.tod==='dusk'?'#fff3a0':'#cfe6ee';c.fillRect(x-w*.55,b-h-w*1.3,w*1.1,w*1.3);c.fillStyle='#a8322a';c.beginPath();c.moveTo(x-w*.85,b-h-w*1.3);c.lineTo(x,b-h-w*2.3);c.lineTo(x+w*.85,b-h-w*1.3);c.fill();LH.x=x;LH.y=b-h-w*.6}
  // 海面（海平線到剖面）
  c.fillStyle=lin(c,0,hz,0,FS,[[0,blend(E.w[1],E.sky[2],.42)],[1,E.w[1]]]);c.fillRect(0,hz,W,FS-hz+4);
  for(let i=0;i<150;i++){const t=R(),y=hz+1+t*t*(FS-hz),w=(5+t*34);c.fillStyle=R()<.5?`rgba(255,255,255,${.06+R()*.16})`:'rgba(0,30,70,.12)';c.beginPath();c.ellipse(R()*W,y,w,.6+t*1.3,0,0,7);c.fill()}
  if(ENV.wx!=='rain')for(let i=0;i<70;i++){const t=R(),y=hz+1+t*(FS-hz);c.fillStyle=`rgba(${E.glow},${.25+R()*.5})`;c.beginPath();c.ellipse(sx+(R()-.5)*FS*(.12+t*.4),y,3+R()*10*t+2,.8+t,0,0,7);c.fill()}
  // 水下
  c.fillStyle=lin(c,0,FS,0,H,[[0,E.w[0]],[.16,E.w[1]],[.55,E.w[2]],[1,E.w[3]]]);c.fillRect(0,FS,W,H-FS);
  const fy=FLOOR;for(const[bl,al,h] of [[9,.4,.3],[4,.55,.2]]){const[q,z]=layer();z.fillStyle=blend(E.w[3],E.w[2],bl>5?.6:.25);z.beginPath();z.moveTo(-20,H);for(let x=-20;x<=W+20;x+=14)z.lineTo(x,fy-H*h*Math.max(0,.35+.5*Math.sin(x*.012+bl)+.3*Math.sin(x*.041+bl*2))*(.5+Math.abs(x/W-.5)));z.lineTo(W+20,H);z.fill();c.save();c.setTransform(1,0,0,1,0,0);c.globalAlpha=al;c.filter=`blur(${bl*DPR}px)`;c.drawImage(q,0,0);c.restore()}
  rock(c,-W*.02,fy+34,130*k,150*k,31,'#4d6076');rock(c,W*1.03,fy+34,140*k,190*k,32,'#465a72');rock(c,W*.62,fy+20,70*k,34*k,33,'#5a6c80');
  sand(c,fy+10,['#f3e6c0','#d8c496','#8a8272'],R);
  coral(c,'fan',W*.13,fy+20,112*k,'#a04ac8',R);coral(c,'branch',W*.83,fy+22,96*k,'#ff6f61',R);coral(c,'table',W*.67,fy+22,72*k,'#d98a4a',R);coral(c,'brain',W*.29,fy+30,58*k,'#5fb08a',R);coral(c,'tube',W*.47,fy+22,58*k,'#ffc23a',R);coral(c,'branch',W*.05,fy+44,70*k,'#ff9ac0',R);coral(c,'brain',W*.93,fy+48,70*k,'#d8708a',R);coral(c,'tube',W*.76,fy+46,44*k,'#9a6ae8',R);
  for(let i=0;i<5;i++){const x=W*(.16+i*.17)+R()*20,y=fy+(H-fy)*(.35+R()*.4),r=9*k;c.save();c.translate(x,y);c.scale(1,.7);c.rotate(R()*6);c.fillStyle=rad(c,0,0,1,r*1.3,[[0,'#ffd08a'],[1,'#e85a2a']]);c.beginPath();for(let j=0;j<10;j++){const a=j*Math.PI/5,q=j%2?r*.48:r*1.2;c.lineTo(Math.cos(a)*q,Math.sin(a)*q)}c.closePath();c.lineJoin='round';c.lineWidth=3;c.strokeStyle='#f07a3a';c.stroke();c.fill();c.restore()}
  c.fillStyle=lin(c,0,fy-H*.2,0,H,[[0,'rgba(8,24,70,0)'],[1,rgba(E.w[3],.4)]]);c.fillRect(0,fy-H*.2,W,H);
  seaBG=l;
  const cc=ENV.wx==='rain'?'#9aa6b6':E.cloud,cs=ENV.wx==='rain'?'#56627a':E.shade;cloudSp=[];const n=ENV.wx==='clear'?4:7;for(let i=0;i<n;i++){const w=(120+R()*130)*k;cloudSp.push({s:puff(w,w*.52,cc,cs,60+i),x0:R()*(W+300),y:hz*(R()*.26)-w*.14,v:3+R()*6})}
  kelp=[];for(const[x,h,f] of [[.2,190,0],[.4,130,0],[.56,170,0],[.9,210,0],[-.01,260,1],[1.01,230,1]])kelp.push({x:x*W,y:fy+(f?46:20),s:sprite(74*k,h*k,PLANT.kelp(R,f?'#4a7a2c':'#5f8a34')),amp:14*k,ph:R()*9,front:f});
  buildBoat(k);
}
function buildBoat(k){boat={k,s:sprite(170*k,150*k,c=>{c.scale(k,k);c.translate(78,112);
  // 小釣手
  c.fillStyle='#2f5f9e';rr(c,-20,-26,24,24,7);c.fill();c.fillRect(-4,-20,16,12);
  c.fillStyle=lin(c,-24,0,8,0,[[0,'#ff8a6a'],[1,'#d8402e']]);rr(c,-23,-54,27,34,10);c.fill();c.fillStyle='rgba(255,255,255,.85)';for(const y of [-46,-37,-28])c.fillRect(-22,y,25,3.5);
  c.fillStyle='#f6cda6';c.beginPath();c.arc(-8,-66,14,0,7);c.fill();c.fillStyle='#4a2c1c';c.beginPath();c.arc(-11,-68,14,Math.PI*.62,Math.PI*1.75);c.quadraticCurveTo(-6,-72,-16,-58);c.fill();
  c.fillStyle='#f6cda6';c.beginPath();c.arc(-12,-64,3.6,0,7);c.fill();c.fillStyle='#22161a';c.beginPath();c.arc(0,-66,1.9,0,7);c.fill();c.fillStyle='rgba(255,110,90,.5)';c.beginPath();c.arc(-3,-60,3,0,7);c.fill();c.strokeStyle='#a0402e';c.lineWidth=1.6;c.lineCap='round';c.beginPath();c.arc(1,-61,3.4,.5,2.2);c.stroke();
  c.fillStyle=lin(c,0,-84,0,-72,[[0,'#ffe39a'],[1,'#d9a440']]);c.beginPath();c.ellipse(-8,-75,24,5.5,-.06,0,7);c.fill();c.beginPath();c.moveTo(-20,-76);c.quadraticCurveTo(-19,-91,-8,-91);c.quadraticCurveTo(3,-91,4,-77);c.fill();c.fillStyle='#e8553c';c.beginPath();c.moveTo(-20,-77);c.quadraticCurveTo(-8,-73,4,-78);c.lineTo(3.4,-81.5);c.quadraticCurveTo(-8,-77,-19.6,-81);c.fill();
  // 釣竿
  c.strokeStyle='#5a3818';c.lineWidth=3.4;c.beginPath();c.moveTo(6,-34);c.quadraticCurveTo(46,-74,84,-92);c.stroke();c.strokeStyle='#d9a25a';c.lineWidth=1.3;c.beginPath();c.moveTo(6,-35);c.quadraticCurveTo(46,-75,84,-92.5);c.stroke();c.fillStyle='#c4ccd4';c.beginPath();c.arc(17,-41,4.6,0,7);c.fill();c.fillStyle='#55606c';c.beginPath();c.arc(17,-41,1.8,0,7);c.fill();
  c.strokeStyle='#f0604a';c.lineWidth=8;c.beginPath();c.moveTo(-10,-46);c.quadraticCurveTo(0,-34,11,-38);c.stroke();c.fillStyle='#f6cda6';c.beginPath();c.arc(12,-38,4.6,0,7);c.fill();
  // 船
  const hull=()=>{c.beginPath();c.moveTo(-70,-14);c.quadraticCurveTo(0,-2,62,-20);c.quadraticCurveTo(54,18,24,24);c.lineTo(-40,24);c.quadraticCurveTo(-64,18,-70,-14);c.closePath()};hull();c.fillStyle=lin(c,0,-18,0,26,[[0,'#d99a54'],[.5,'#a8672c'],[1,'#5a3214']]);c.fill();c.save();hull();c.clip();c.strokeStyle='rgba(50,22,4,.4)';c.lineWidth=1.6;for(const y of [2,11,19]){c.beginPath();c.moveTo(-72,y-12);c.quadraticCurveTo(0,y,66,y-16);c.stroke()}c.restore();c.strokeStyle='#f6f0e0';c.lineWidth=5;c.lineCap='round';c.beginPath();c.moveTo(-70,-14);c.quadraticCurveTo(0,-2,62,-20);c.stroke()})}}
const boatPos=()=>({x:W*.2,y:FS+Math.sin(T*1.3)*2.6,a:Math.sin(T*1.1)*.022});
function rodTip(){const b=boatPos(),k=boat.k;return[b.x+84*k*Math.cos(b.a)+92*k*Math.sin(b.a),b.y-14*k-92*k+84*k*b.a]}
function drawBoat(){const b=boatPos(),k=boat.k;cx.save();cx.translate(b.x,b.y-14*k);cx.rotate(b.a);cx.drawImage(boat.s.cv,-78*k,-112*k,boat.s.w,boat.s.h);cx.restore()}

function resize(){DPR=Math.min(DPRMAX,window.devicePixelRatio||1);W=innerWidth;H=innerHeight;if(!W||!H)return;cv.width=W*DPR;cv.height=H*DPR;cx.setTransform(DPR,0,0,DPR,0,0);
  FLOOR=H-Math.max(130,H*.21);FS=clamp(H*.33,150,330);SCALE=clamp(Math.min(W/400,H/640),.85,1.7);
  snow=[];for(let i=0;i<46;i++)snow.push({x:Math.random()*W,y:Math.random()*H,r:.5+Math.random()*1.3,v:2+Math.random()*5,ph:Math.random()*9});
  if(!caustic){buildCaustic();buildRay()}buildTank();if(fishing)buildSea()}
