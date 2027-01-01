// 場景的各個圖層。這裡只負責畫，水光、焦散、天空由 App 的 shader 即時算。
// 設計座標：寬 480，底砂在 y=900，往下 250；輸出 3 倍解析度
const DPR=3,W=480,H=1150,FLOOR=900,K=480/430;
const layer=(w=W,h=H)=>{const l=mkCanvas(w*DPR,h*DPR),c=l.getContext('2d');c.setTransform(DPR,0,0,DPR,0,0);return[l,c]};
const pickOf2=(R,a)=>a[R()*a.length|0];
// 用雜訊的斜率當受光，讓石頭、木頭、砂地有粗糙的表面
function relief(l,sx,sy,amt,o={}){const c=l.getContext('2d'),w=l.width,y0=(o.y0||0)*DPR|0,h=Math.min(l.height,(o.y1||H)*DPR)-y0,im=c.getImageData(0,y0,w,h),D=im.data;
  const f=(x,y)=>fbm(x/sx,y/sy)+.35*fbm(x/sx*4.7,y/sy*4.7)+.16*vn(x*.9,y*.9);let prev=new Float32Array(w+1);
  for(let y=0;y<h;y++){const row=new Float32Array(w+1);for(let x=0;x<w;x++){const q=(y*w+x)*4;if(!D[q+3]){row[x]=0;continue}const v=row[x]=f(x/DPR,(y+y0)/DPR),d=clamp(((v-(prev[x]||v))*1.2+(v-(x?row[x-1]||v:v))*.7)*5.2*amt+(v-.72)*amt*.6,-.5,.42);for(let k=0;k<3;k++)D[q+k]=d>0?D[q+k]+(255-D[q+k])*d*.55:D[q+k]*(1+d)}prev=row}
  c.save();c.setTransform(1,0,0,1,0,0);c.putImageData(im,0,y0);c.restore()}
// 只長在表面上緣的苔：找每個 x 最上面的不透明像素
function mossTop(z,l,x0,x1,y0,n,R,cols=['#2f7a3a','#58a63f','#8cc84a'],deep=7){const w=l.width,h=l.height,D=z.getImageData(0,0,w,h).data;for(let i=0;i<n;i++){const x=lerp(x0,x1,R()),X=clamp(x*DPR|0,0,w-1);if(vn(x/17,y0)<.42)continue;let Y=y0*DPR|0;while(Y<h&&D[(Y*w+X)*4+3]<200)Y++;if(Y>=h)continue;const y=Y/DPR+R()*R()*deep,col=cols[R()*cols.length|0];z.strokeStyle=blend(col,'#0e3018',R()*.5);z.lineWidth=.6+R()*.5;z.beginPath();z.moveTo(x,y+1);z.quadraticCurveTo(x+(R()-.5)*2,y-2,x+(R()-.5)*5,y-2-R()*4);z.stroke()}}
const stamp=(c,l,al=1,bl=0)=>{c.save();c.setTransform(1,0,0,1,0,0);c.globalAlpha=al;if(bl)c.filter=`blur(${bl*DPR}px)`;c.drawImage(l,0,0);c.restore()};

// ---------- 植物貼圖（切橫條左右搖） ----------
let SPR=DPR;
function sprite(w,h,fn){const s=mkCanvas(w*SPR,h*SPR),c=s.getContext('2d');c.scale(SPR,SPR);fn(c,w,h);return{cv:s,w,h}}
function ribbon(c,x,y,h,w,bend,col,R){ // 帶狀葉
  const L=[],Rr=[];for(let i=0;i<=16;i++){const u=i/16,xx=x+bend*u*u+Math.sin(u*5+x)*w*.5,ww=w*(1-Math.pow(u,2.4))*(.55+.45*Math.min(1,u*4));L.push([xx-ww/2,y-h*u]);Rr.push([xx+ww/2,y-h*u])}
  c.fillStyle=lin(c,0,y,0,y-h,[[0,mix(col,-.55)],[.5,col],[1,mix(col,.38)]]);c.beginPath();L.forEach((q,i)=>i?c.lineTo(...q):c.moveTo(...q));Rr.reverse().forEach(q=>c.lineTo(...q));c.fill();
  c.strokeStyle='rgba(255,255,220,.22)';c.lineWidth=Math.max(.6,w*.12);c.beginPath();for(let i=0;i<=16;i++){const q=L[i],z=Rr[16-i];i?c.lineTo((q[0]+z[0])/2,q[1]):c.moveTo((q[0]+z[0])/2,q[1])}c.stroke()}
const PLANT={
 vallis:(R,col)=>(c,w,h)=>{for(let i=0;i<11;i++)ribbon(c,w/2+(R()-.5)*w*.5,h,h*(.55+R()*.43),4+R()*4,(R()-.5)*w*.5,blend(col,R()<.5?'#c6e05a':'#0f5a3a',R()*.35),R)},
 rotala:(R,a,b)=>(c,w,h)=>{const st=[];for(let i=0;i<13;i++)st.push([w*(.18+R()*.64),h*(.5+R()*.46),(R()-.5)*w*.28]);st.sort((p,q)=>q[1]-p[1]);
   for(const[x0,hh,bd] of st){const N=Math.round(hh/6);for(let i=0;i<=N;i++){const u=i/N,x=x0+bd*u*u,y=h-hh*u,col=blend(a,b,clamp((u-.25)*1.5,0,1)),l=(9+R()*3)*(1-u*.35);leaf(c,x,y,l,l*.32,-.35-R()*.3,mix(col,-.12+R()*.25).startsWith('rgb')?blend(col,'#ffffff',R()*.12):col);leaf(c,x,y,l,l*.32,Math.PI+.35+R()*.3,blend(col,'#0b2a1a',R()*.25))}}},
 fern:(R,col)=>(c,w,h)=>{for(let i=0;i<13;i++){const a=-Math.PI/2+(i-6)*.2+(R()-.5)*.15,l=h*(.62+R()*.32)*(1-Math.abs(i-6)*.03);leaf(c,w/2+(i-6)*1.2,h,l,l*.13,a,blend(col,R()<.5?'#a8d858':'#0a3a26',R()*.4))}},
 anubias:(R,col)=>(c,w,h)=>{for(let i=0;i<16;i++){const x=w*(.15+R()*.7),y=h*(.25+R()*.6),a=-Math.PI/2+(R()-.5)*2;c.strokeStyle='#2f5a2c';c.lineWidth=2;c.beginPath();c.moveTo(w/2,h);c.quadraticCurveTo((w/2+x)/2,h*.8,x,y);c.stroke();leaf(c,x,y,w*.3,w*.13,a,blend(col,'#8fd05a',R()*.3))}},
 kelp:(R,col)=>(c,w,h)=>{for(let k=0;k<4;k++){const x0=w*(.3+k*.13),hh=h*(.62+R()*.36),bd=(R()-.5)*w*.35;c.strokeStyle=mix(col,-.35);c.lineWidth=2.4;c.beginPath();c.moveTo(x0,h);c.quadraticCurveTo(x0,h-hh*.5,x0+bd,h-hh);c.stroke();const N=Math.round(hh/8);
   for(let i=1;i<=N;i++){const u=i/N,x=x0+bd*u*u,y=h-hh*u,s=i%2?1:-1,l=(20+R()*16)*(1.15-u*.45),q=blend(blend(col,'#0d3a3a',.45*(1-u)),'#c9b24a',R()*.3),dr=l*(.25+R()*.4);c.fillStyle=lin(c,x,0,x+s*l,0,[[0,mix(q,-.25)],[1,mix(q,.2)]]);c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x+s*l*.35,y-l*.32,x+s*l*.8,y-l*.1,x+s*l,y+dr);c.bezierCurveTo(x+s*l*.7,y+l*.12,x+s*l*.3,y+l*.06,x,y);c.fill()}}},
};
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
}
function sand(c,y0,cols,R,wave=5){
  c.fillStyle=lin(c,0,y0-6,0,H,[[0,cols[0]],[.4,cols[1]],[1,cols[2]]]);c.beginPath();c.moveTo(0,H);for(let x=0;x<=W+8;x+=8)c.lineTo(x,y0+Math.sin(x*.012+1)*wave+Math.sin(x*.031)*wave*.4);c.lineTo(W,H);c.fill();
  const n=W*(H-y0)/2.2;for(let i=0;i<n;i++){const y=y0+6+R()*(H-y0),s=.35+.9*(y-y0)/(H-y0);c.fillStyle=['rgba(255,255,255,.28)','rgba(60,35,10,.26)','rgba(255,235,190,.35)','rgba(110,75,40,.25)'][R()*4|0];c.fillRect(R()*W,y,s*1.3,s)}}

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
function heart(c,x,y,s,col){c.fillStyle=col;c.beginPath();c.moveTo(x,y+s*.45);c.bezierCurveTo(x-s*.95,y-s*.15,x-s*.5,y-s*.75,x,y-s*.25);c.bezierCurveTo(x+s*.5,y-s*.75,x+s*.95,y-s*.15,x,y+s*.45);c.fill()}
function coral(c,type,x,y,s,col,R){
  if(type==='branch'){const br=(x,y,l,a,w,d)=>{const x2=x+Math.cos(a)*l,y2=y+Math.sin(a)*l;c.lineCap='round';c.strokeStyle=mix(col,-.4+(4-d)*.1);c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke();c.strokeStyle=mix(col,.1+(4-d)*.08);c.lineWidth=w*.5;c.beginPath();c.moveTo(x-w*.16,y);c.lineTo(x2-w*.16,y2);c.stroke();if(d>0){const n=R()<.4?3:2;for(let i=0;i<n;i++)br(x2,y2,l*(.66+R()*.2),a+(i-(n-1)/2)*.75+(R()-.5)*.3,w*.68,d-1)}else{c.fillStyle=mix(col,.65);c.beginPath();c.arc(x2,y2,w*.55,0,7);c.fill()}};for(const a of [-.5,0,.5])br(x+a*s*.3,y,s*.3,-Math.PI/2+a,s*.11,3)}
  else if(type==='brain'){c.save();c.beginPath();c.ellipse(x,y,s*.62,s*.5,0,Math.PI,0);c.closePath();c.fillStyle=rad(c,x-s*.15,y-s*.38,2,s*.8,[[0,mix(col,.45)],[.5,col],[1,mix(col,-.55)]]);c.fill();c.clip();for(let i=0;i<16;i++){c.strokeStyle=i%2?rgba('#000000',.2):rgba('#ffffff',.22);c.lineWidth=s*.022;c.beginPath();for(let k=0;k<=26;k++){const u=k/26,xx=x-s*.65+u*s*1.3,yy=y-s*.52+i*s*.035+Math.sin(u*24+i*.9)*s*.03-Math.sin(u*Math.PI)*s*.06;k?c.lineTo(xx,yy):c.moveTo(xx,yy)}c.stroke()}c.restore()}
  else if(type==='fan'){const br=(x,y,l,a,w,d)=>{const x2=x+Math.cos(a)*l,y2=y+Math.sin(a)*l;c.strokeStyle=blend(col,'#ffffff',(6-d)*.05);c.lineWidth=w;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke();if(d>0){br(x2,y2,l*.84,a-.2-R()*.2,w*.76,d-1);br(x2,y2,l*.84,a+.2+R()*.2,w*.76,d-1)}};br(x,y,s*.27,-Math.PI/2,s*.06,6)}
  else if(type==='tube'){const t=[];for(let i=0;i<6;i++)t.push([x+(i-2.5)*s*.17+(R()-.5)*s*.05,s*(.4+R()*.6)]);for(const[tx,h] of t){const w=s*.085;c.fillStyle=lin(c,tx-w,0,tx+w,0,[[0,mix(col,.35)],[.4,col],[1,mix(col,-.5)]]);c.beginPath();c.moveTo(tx-w*.7,y);c.quadraticCurveTo(tx-w*.8,y-h*.5,tx-w,y-h);c.lineTo(tx+w,y-h);c.quadraticCurveTo(tx+w*.8,y-h*.5,tx+w*.7,y);c.fill();c.fillStyle=mix(col,.4);c.beginPath();c.ellipse(tx,y-h,w,w*.42,0,0,7);c.fill();c.fillStyle=mix(col,-.75);c.beginPath();c.ellipse(tx,y-h,w*.72,w*.28,0,0,7);c.fill()}}
  else{c.fillStyle=mix(col,-.45);c.fillRect(x-s*.05,y-s*.36,s*.1,s*.36);for(let i=0;i<3;i++){const w=s*(.62-i*.13),yy=y-s*(.3+i*.12);c.fillStyle=lin(c,0,yy-s*.06,0,yy+s*.07,[[0,mix(col,.4)],[.5,col],[1,mix(col,-.55)]]);c.beginPath();c.ellipse(x+(i-1)*s*.06,yy,w,s*.075,0,0,7);c.fill();for(let k=0;k<24;k++){c.fillStyle=rgba('#ffffff',.35);c.beginPath();c.arc(x+(i-1)*s*.06+(R()*2-1)*w*.9,yy-s*.03,s*.012,0,7);c.fill()}}}}
const boatSprite=()=>sprite(170,150,c=>{c.translate(78,112);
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
  const hull=()=>{c.beginPath();c.moveTo(-70,-14);c.quadraticCurveTo(0,-2,62,-20);c.quadraticCurveTo(54,18,24,24);c.lineTo(-40,24);c.quadraticCurveTo(-64,18,-70,-14);c.closePath()};hull();c.fillStyle=lin(c,0,-18,0,26,[[0,'#d99a54'],[.5,'#a8672c'],[1,'#5a3214']]);c.fill();c.save();hull();c.clip();c.strokeStyle='rgba(50,22,4,.4)';c.lineWidth=1.6;for(const y of [2,11,19]){c.beginPath();c.moveTo(-72,y-12);c.quadraticCurveTo(0,y,66,y-16);c.stroke()}c.restore();c.strokeStyle='#f6f0e0';c.lineWidth=5;c.lineCap='round';c.beginPath();c.moveTo(-70,-14);c.quadraticCurveTo(0,-2,62,-20);c.stroke()});

// ---------- 餵魚遊戲的食物 ----------
const FOOD=i=>sprite(64,64,c=>{c.translate(32,32);c.lineCap='round';c.lineJoin='round';
  if(i===0){c.strokeStyle='#f0603c';c.lineWidth=2;for(const a of [-9,-5]){c.beginPath();c.moveTo(12,-10);c.quadraticCurveTo(24,-18,27,a);c.stroke()}
    for(let k=0;k<7;k++){const a=-1.1-k*.52,r=14,w=9.5-k*.75;c.fillStyle=k%2?'#ff8a5e':'#ffb08a';c.beginPath();c.arc(Math.cos(a)*r,Math.sin(a)*r+4,w,0,7);c.fill()}c.fillStyle='#f0603c';c.beginPath();c.moveTo(-1,16);c.lineTo(14,10);c.lineTo(17,20);c.lineTo(8,24);c.fill();c.fillStyle='#ff9c74';c.beginPath();c.ellipse(9,-9,11,8,.5,0,7);c.fill();c.fillStyle='#1b1518';c.beginPath();c.arc(14,-9,2.6,0,7);c.fill();c.fillStyle='rgba(255,255,255,.55)';c.beginPath();c.ellipse(-8,-9,5,2.5,-.7,0,7);c.fill()}
  else if(i===1){const p=k=>[-22+k*7,Math.sin(k*1.05)*8+2];for(let k=0;k<7;k++){const[x,y]=p(k);c.fillStyle=rad(c,x-2,y-4,1,11,[[0,'#ffc0c8'],[1,'#e0607c']]);c.beginPath();c.arc(x,y,9,0,7);c.fill()}const[x,y]=p(6);c.fillStyle='#fff';c.beginPath();c.arc(x+3,y-3,3.6,0,7);c.fill();c.fillStyle='#1b1518';c.beginPath();c.arc(x+4,y-3,2,0,7);c.fill();c.strokeStyle='#8a2a44';c.lineWidth=1.8;c.beginPath();c.arc(x+3,y+2,3,.3,2.4);c.stroke()}
  else{for(const[a,col] of [[-.75,'#3f9a3c'],[.75,'#3f9a3c'],[-.35,'#5cb848'],[.35,'#5cb848'],[0,'#8ad65a']]){c.save();c.translate(0,20);c.rotate(a);c.fillStyle=col;c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-18,-14,-15,-40,0,-43);c.bezierCurveTo(15,-40,18,-14,0,0);c.fill();c.strokeStyle='#eef9d8';c.lineWidth=2.4;c.beginPath();c.moveTo(0,0);c.lineTo(0,-30);c.stroke();c.restore()}c.fillStyle='#f4fae4';c.beginPath();c.ellipse(0,20,8,5,0,0,7);c.fill()}});
// 蛋：白色底，App 依種類染色。v：0 平滑 1 有眼睛 2 有裂縫
const EGG=v=>sprite(64,72,c=>{const r=27;c.translate(32,37);c.fillStyle=rad(c,-r*.35,-r*.45,r*.1,r*1.6,[[0,'#ffffff'],[.5,'#f4f1f4'],[1,'#a58a9c']]);c.beginPath();c.ellipse(0,0,r*.88,r*1.05,0,0,7);c.fill();c.save();c.clip();for(let i=0;i<26;i++){c.fillStyle=`rgba(150,100,120,${.05+H2(i,3)*.12})`;c.beginPath();c.arc((H2(i,1)*2-1)*r*.9,(H2(i,2)*2-1)*r,1+H2(i,5)*2.6,0,7);c.fill()}c.restore();
  if(v>0)for(const x of [-.15,.3]){c.fillStyle='rgba(40,30,50,.72)';c.beginPath();c.arc(r*x,0,r*.14,0,7);c.fill();c.fillStyle='#fff';c.beginPath();c.arc(r*x+1.4,-1.5,r*.045,0,7);c.fill()}
  if(v>1){c.strokeStyle='rgba(110,50,60,.85)';c.lineWidth=1.8;c.lineJoin='round';c.beginPath();c.moveTo(-r*.8,-r*.25);for(let i=1;i<=6;i++)c.lineTo(-r*.8+i*r*.27,-r*.25+(i%2?-1:1)*r*.13);c.stroke()}
  c.fillStyle='rgba(255,255,255,.92)';c.beginPath();c.ellipse(-r*.32,-r*.5,r*.2,r*.12,-.6,0,7);c.fill()});

function grass(c,y0,y1,n,edge,R,cols=['#3f9a3c','#6cc04a','#2f7f3a','#9ad85a']){for(let i=0;i<n;i++){const t=Math.pow(i/n,.8),y=lerp(y0,y1,t),x=R()*W,e=edge(x/W,t);if(R()>e)continue;const h=(5+R()*8)*(.6+t*1.1)*K,bx=(R()-.5)*9,col=blend(cols[R()*4|0],'#0e3a22',(1-t)*.3*R()+R()*.18);c.strokeStyle=lin(c,0,y,0,y-h,[[0,mix(col,-.5)],[.6,col],[1,mix(col,.3)]]);c.lineWidth=.5+t*.75;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+(R()-.5)*3,y-h*.6,x+bx,y-h);c.stroke()}}

function tankLayer(){
  const[l,c]=layer(),R=rng(2024),fy=FLOOR,k=K;
  c.fillStyle=lin(c,0,0,0,H,[[0,'#bfeee4'],[.16,'#7fccc6'],[.5,'#358c95'],[.82,'#175058'],[1,'#103a42']]);c.fillRect(0,0,W,H);
  c.fillStyle=rad(c,W*.5,-H*.05,10,H*.75,[[0,'rgba(255,255,236,.8)'],[.35,'rgba(214,255,234,.3)'],[1,'rgba(180,255,230,0)']]);c.fillRect(0,0,W,H);
  // 三層遠景水草，越近越清楚
  for(const[bl,al,col,hh,st] of [[9,.4,'#3a9a80',.56,6],[4,.55,'#1f6f55',.4,7],[1.4,.62,'#1c5f45',.27,9]]){const[q,z]=layer();for(let i=0;i<W/st;i++){const x=R()*W,e=Math.abs(x/W-.47)*2,h=760*hh*(.3+e*.75)*(.6+R()*.4);if(i%3)ribbon(z,x,fy+20,h,4+R()*6,(R()-.5)*50,blend(col,R()<.5?'#8ac05a':'#0f4a4a',R()*.5),R);else for(let m=0;m<h/7;m++){for(const a of [-.4,Math.PI+.4])leaf(z,x+Math.sin(m*.2)*4,fy+20-m*7,12,3.6,a+(R()-.5)*.3,blend(col,i%2?'#c86a6a':'#9ac05a',R()*.4))}}stamp(c,q,al,bl)}
  // 沉木與石頭
  let[q,z]=layer();wood(z,W*.95,fy+26,340*k,-2.5,38*k,3,rng(41));wood(z,W*.87,fy+22,215*k,-1.9,25*k,2,rng(17));relief(q,5,16,.9,{y0:450});mossTop(z,q,20,470,560,2600,R);stamp(c,q);
  [q,z]=layer();rock(z,W*.2,fy+18,92*k,70*k,5,'#74807c');rock(z,W*.055,fy+24,72*k,48*k,9,'#66736f');rock(z,W*.9,fy+26,84*k,50*k,12,'#6d7a76');rock(z,W*.33,fy+20,38*k,24*k,14,'#7c8884');relief(q,15,12,1.25,{y0:700});
  mossTop(z,q,0,W,780,5200,R,undefined,16);stamp(c,q);
  // 後方草坡
  c.fillStyle=lin(c,0,fy-8,0,fy+40,[[0,'#2c6e35'],[1,'#1d4a2a']]);c.beginPath();c.moveTo(0,H);for(let x=0;x<=W+8;x+=4)c.lineTo(x,fy+6-Math.pow(Math.abs(x/W-.46)*2,2)*20+Math.sin(x*.05)*2);c.lineTo(W,H);c.fill();
  // 砂路
  [q,z]=layer();z.fillStyle=lin(z,0,fy,0,H,[[0,'#dccb9e'],[.5,'#c6ab74'],[1,'#8a6e40']]);z.beginPath();z.moveTo(W*.44,fy+8);z.bezierCurveTo(W*.36,fy+75,W*.1,fy+125,-10,H);z.lineTo(W+10,H);z.bezierCurveTo(W*.86,fy+112,W*.52,fy+87,W*.5,fy+8);z.fill();
  z.save();z.clip();for(let i=0;i<46000;i++){const y=fy+R()*(H-fy),s=.3+1.1*(y-fy)/(H-fy);z.fillStyle=['rgba(255,255,255,.4)','rgba(70,40,10,.3)','rgba(255,240,200,.4)','rgba(150,90,50,.25)'][i%4];z.fillRect(R()*W,y,s*1.3,s)}z.restore();relief(q,18,7,.55,{y0:fy});stamp(c,q);
  const edge=(x,t)=>{const a=.44-.44*Math.pow(t,1.1),r=.5+.46*Math.pow(t,1.5);return x<a||x>r?1:Math.max(0,1-Math.min(x-a,r-x)*28)*.6};
  grass(c,fy+4,H+8,30000,edge,R);
  [q,z]=layer();for(let i=0;i<38;i++){const t=R(),x=W*(.28+R()*.44),y=fy+16+t*(H-fy-24),r=(1.4+R()*4.4)*(.5+t);z.fillStyle='rgba(50,35,15,.35)';z.beginPath();z.ellipse(x+r*.2,y+r*.6,r*1.4,r*.5,0,0,7);z.fill();z.fillStyle=rad(z,x-r*.3,y-r*.4,.3,r*1.5,[[0,pickOf2(R,['#f2f0e6','#e0c8b0','#c8d0cc'])],[1,'#6f6c64']]);wob(z,x,y,r*1.3,r,R,9,.25);z.fill()}relief(q,5,4,.5,{y0:fy});stamp(c,q);
  return l}
function nurseryLayer(){
  const[l,c]=layer(),R=rng(77),fy=FLOOR,k=K;
  c.fillStyle=lin(c,0,0,0,H,[[0,'#ffd2c2'],[.3,'#fbbfc6'],[.62,'#c9b4dd'],[1,'#7f8fc4']]);c.fillRect(0,0,W,H);
  c.fillStyle=rad(c,W*.5,0,10,H*.7,[[0,'rgba(255,250,236,.6)'],[1,'rgba(255,250,236,0)']]);c.fillRect(0,0,W,H);
  for(let i=0;i<34;i++){const x=R()*W,y=R()*fy,r=(6+R()*36)*k;c.fillStyle=rad(c,x,y,r*.6,r,[[0,'rgba(255,255,255,.1)'],[.9,'rgba(255,255,255,.17)'],[1,'rgba(255,255,255,0)']]);c.beginPath();c.arc(x,y,r,0,7);c.fill()}
  for(const[bl,al,hh] of [[7,.45,.5],[2.4,.5,.32]]){const[q,z]=layer();for(let i=0;i<W/7;i++){const x=R()*W,e=Math.abs(x/W-.5)*2;ribbon(z,x,fy+20,760*hh*(.22+e*.8)*(.6+R()*.4),5+R()*7,(R()-.5)*60,blend('#9a86c8','#6fb8a8',R()),R)}stamp(c,q,al,bl)}
  let[q,z]=layer();sand(z,fy+4,['#fffaf0','#f6e3cf','#c8a9a4'],R,4);relief(q,24,7,.4,{y0:fy-10});stamp(c,q);
  const ball=(x,y,r,col)=>{c.fillStyle='rgba(110,70,90,.25)';c.beginPath();c.ellipse(x,y+r*.12,r*1.15,r*.25,0,0,7);c.fill();c.fillStyle=rad(c,x-r*.35,y-r*1.25,r*.1,r*1.5,[[0,mix(col,.4)],[.5,col],[1,mix(col,-.55)]]);c.beginPath();c.arc(x,y-r*.85,r,0,7);c.fill();
    for(let i=0;i<r*130;i++){const a=R()*6.283,d=Math.sqrt(R())*r,X=x+Math.cos(a)*d,Y=y-r*.85+Math.sin(a)*d,li=clamp(.5-(Math.sin(a)*d/r)*.6-(Math.cos(a)*d/r)*.25,0,1);c.strokeStyle=rgba(blend('#1d5a34','#c6ec86',li*R()),.75);c.lineWidth=.6;c.beginPath();c.moveTo(X,Y);c.lineTo(X+Math.cos(a)*3.4+(R()-.5)*2,Y+Math.sin(a)*3.4-1);c.stroke()}};
  ball(W*.13,fy+26,34*k,'#5f9f4c');ball(W*.24,fy+38,21*k,'#6fae52');ball(W*.87,fy+30,28*k,'#5f9f4c');
  for(let i=0;i<80;i++){const x=R()*W,t=R(),y=fy+22+t*(H-fy-30),r=(1.8+R()*7)*k*(.5+t*.7);c.fillStyle='rgba(110,70,90,.2)';c.beginPath();c.ellipse(x,y+r*.6,r*1.4,r*.5,0,0,7);c.fill();c.fillStyle=rad(c,x-r*.3,y-r*.4,.5,r*1.5,[[0,'#ffffff'],[.6,pickOf2(R,['#f6c6cc','#d8d0ee','#bce2de','#f6deb8'])],[1,'#a98fa8']]);wob(c,x,y,r*1.3,r,R,9,.2);c.fill()}
  // 貝殼窩：放射狀的肋，每條肋再刻細紋
  const n={x:W*.5,y:fy+16},r=78*k;c.fillStyle='rgba(110,70,90,.3)';c.beginPath();c.ellipse(n.x,n.y+14*k,r*1.15,14*k,0,0,7);c.fill();[q,z]=layer();
  const N=13;for(let i=0;i<N;i++){const a=Math.PI*(1.03+.94*i/(N-1)),b=Math.PI*.94/(N-1)*.56,rr2=r*(1+.04*Math.sin(i*1.7)),x=n.x+Math.cos(a)*rr2,y=n.y+8*k+Math.sin(a)*rr2*1.02,nx=-Math.sin(a),ny=Math.cos(a),wd=rr2*b;
    z.fillStyle=lin(z,x-nx*wd,y-ny*wd,x+nx*wd,y+ny*wd,[[0,'#e8788f'],[.45,'#ffd9d6'],[1,'#d9647f']]);z.beginPath();z.moveTo(n.x,n.y+12*k);z.lineTo(x-nx*wd,y-ny*wd);z.arc(x,y,wd,a-1.57,a+1.57);z.lineTo(n.x,n.y+12*k);z.fill();
    for(let m=3;m<14;m++){const f=m/14,ww=wd*f;z.strokeStyle=m%3?'rgba(255,255,255,.3)':'rgba(190,70,100,.28)';z.lineWidth=.9;z.beginPath();z.moveTo(lerp(n.x,x,f)-nx*ww,lerp(n.y+12*k,y,f)-ny*ww);z.quadraticCurveTo(lerp(n.x,x,f+.05),lerp(n.y+12*k,y,f+.05),lerp(n.x,x,f)+nx*ww,lerp(n.y+12*k,y,f)+ny*ww);z.stroke()}}
  z.fillStyle=rad(z,n.x,n.y+14*k,2,r*1.1,[[0,'rgba(180,50,90,.5)'],[1,'rgba(180,50,90,0)']]);z.globalCompositeOperation='source-atop';z.fillRect(0,0,W,H);z.globalCompositeOperation='source-over';
  z.fillStyle=lin(z,0,n.y-14*k,0,n.y+24*k,[[0,'#fff1ea'],[.5,'#ffc4c8'],[1,'#d9708a']]);z.beginPath();z.moveTo(n.x-r*.98,n.y-8*k);z.quadraticCurveTo(n.x,n.y+14*k,n.x+r*.98,n.y-8*k);z.quadraticCurveTo(n.x+r*.7,n.y+28*k,n.x,n.y+28*k);z.quadraticCurveTo(n.x-r*.7,n.y+28*k,n.x-r*.98,n.y-8*k);z.fill();relief(q,16,16,.25,{y0:780,y1:960});stamp(c,q);
  return l}
function reefLayer(){ // 白光下的海底，App 依時段染色；上緣透明
  const[l,c]=layer(),R=rng(99),fy=FLOOR,k=K;let[q,z]=layer();
  rock(z,-W*.02,fy+34,130*k,170*k,31,'#5d6f80');rock(z,W*1.03,fy+34,140*k,215*k,32,'#566a7c');rock(z,W*.62,fy+20,80*k,40*k,33,'#6a7c8a');rock(z,W*.36,fy+22,60*k,26*k,35,'#71828e');relief(q,20,15,1.3,{y0:600});
  // 石頭上長的小珊瑚與海藻
  mossTop(z,q,0,W,560,6000,R,['#7a5a8a','#4f8a6a','#c87a8a','#8ab06a'],26);stamp(c,q);
  [q,z]=layer();sand(z,fy+10,['#f3e6c0','#d8c496','#8a8272'],R);relief(q,30,6,.75,{y0:fy});stamp(c,q);
  [q,z]=layer();const S=[['fan',.14,20,122,'#a04ac8'],['branch',.83,22,104,'#ff6f61'],['table',.67,22,76,'#d98a4a'],['brain',.29,30,60,'#5fb08a'],['tube',.47,22,62,'#ffc23a'],['fan',.92,10,90,'#e0568a'],['branch',.05,44,76,'#ff9ac0'],['brain',.93,48,74,'#d8708a'],['tube',.76,46,48,'#9a6ae8'],['branch',.38,40,40,'#ffb04a'],['tube',.19,52,40,'#5ac0d0'],['table',.57,56,50,'#b86ac0'],['brain',.5,66,34,'#e0b050']];
  for(const[t,x,dy,s,col] of S){c.fillStyle='rgba(20,30,50,.35)';c.beginPath();c.ellipse(W*x,fy+dy+2,s*k*.55,s*k*.09,0,0,7);c.fill();coral(z,t,W*x,fy+dy,s*k,col,R)}relief(q,6,6,.55,{y0:600});stamp(c,q);
  // 海葵：一叢會發亮的觸手
  for(const[x,dy,s,col] of [[.71,62,20,'#ff9ad0'],[.27,76,17,'#8ae0c0'],[.1,92,20,'#ffc070']])for(let i=0;i<90;i++){const a=-Math.PI/2+(R()-.5)*2.5,L=s*k*(.7+R()*.6),x0=W*x+(R()-.5)*s*.9,y0=fy+dy+(R()-.5)*4,x1=x0+Math.cos(a)*L,y1=y0+Math.sin(a)*L*.85;c.strokeStyle=lin(c,x0,y0,x1,y1,[[0,mix(col,-.5)],[1,mix(col,.25)]]);c.lineWidth=1.7;c.lineCap='round';c.beginPath();c.moveTo(x0,y0);c.quadraticCurveTo(x0+(R()-.5)*8,(y0+y1)/2,x1,y1);c.stroke();c.fillStyle=mix(col,.6);c.beginPath();c.arc(x1,y1,1.25,0,7);c.fill()}
  for(let i=0;i<6;i++){const x=W*(.14+i*.15)+R()*20,y=fy+60+R()*110,r=(7+R()*4)*k,p=[];for(let j=0;j<10;j++){const a=j*Math.PI/5+i,q2=j%2?r*.42:r*1.25;p.push([x+Math.cos(a)*q2,y+Math.sin(a)*q2*.7])}c.fillStyle='rgba(20,30,50,.35)';c.beginPath();c.ellipse(x+1,y+3,r*1.1,r*.7,0,0,7);c.fill();c.fillStyle=rad(c,x,y-1,1,r*1.3,[[0,'#ffd89a'],[1,i%2?'#e85a2a':'#b84ab0']]);c.beginPath();for(let j=0;j<=10;j++){const a=p[j%10],b=p[(j+1)%10],m=[(a[0]+b[0])/2,(a[1]+b[1])/2];j?c.quadraticCurveTo(...a,...m):c.moveTo(...m)}c.fill();c.fillStyle='rgba(255,245,220,.75)';for(let j=0;j<10;j+=2)for(let m=1;m<6;m++){c.beginPath();c.arc(lerp(x,p[j][0],m/6.5),lerp(y,p[j][1],m/6.5),.7,0,7);c.fill()}}
  for(let i=0;i<70;i++){const t=R(),x=R()*W,y=fy+22+t*(H-fy-24),r=(1+R()*3.4)*(.6+t);c.fillStyle='rgba(20,30,50,.25)';c.beginPath();c.ellipse(x,y+r*.6,r*1.4,r*.5,0,0,7);c.fill();c.fillStyle=rad(c,x-r*.3,y-r*.4,.3,r*1.5,[[0,pickOf2(R,['#fff6ea','#ffd0c0','#d8e0ea'])],[1,'#8a7f80']]);wob(c,x,y,r*1.3,r,R,8,.25);c.fill()}
  const o=mkCanvas(W*DPR,620*DPR);o.getContext('2d').drawImage(l,0,-(H-620)*DPR);return o}
function ridgeLayer(){ // R=遠 G=近 的海底山脊（模糊）
  const w=480,h=480,o=mkCanvas(w,h),x=o.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,w,h);x.globalCompositeOperation='lighter';
  for(const[col,bl,hh,ph] of [['#f00',7,260,0],['#0f0',3,170,2]]){x.filter=`blur(${bl}px)`;x.fillStyle=col;x.beginPath();x.moveTo(-40,h+40);for(let i=-40;i<=w+40;i+=3){const e=Math.abs(i/w-.5);x.lineTo(i,h-60-hh*Math.max(0,.3+.4*Math.sin(i*.017+ph)+.2*Math.sin(i*.047+ph*2)+.12*(fbm(i/16,ph)-.5)*4)*(.5+e))}x.lineTo(w+40,h+40);x.fill()}return o}
function isleSprite(){return sprite(480,150,(c)=>{ // 灰階，依天色染色；燈塔在右邊
  const hz=148;for(const[g,h,off,f] of [[205,52,.4,.011],[120,36,2.1,.017]]){c.fillStyle=lin(c,0,hz-60,0,hz,[[0,`rgb(${g},${g},${g})`],[1,`rgb(${g+36},${g+36},${g+36})`]]);c.beginPath();c.moveTo(0,hz);for(let x=0;x<=482;x+=1.5)c.lineTo(x,hz-Math.max(0,h*(Math.sin(x*f+off)+.35*Math.sin(x*f*2.7+off)+.22*(fbm(x/9,off)-.5)*2+.06*fbm(x/1.6,off))));c.lineTo(482,hz);c.fill()}
  })}
function houseSprite(){return sprite(90,120,c=>{const x=50,b=108,h=78,w=9.5;c.fillStyle='#4d5a4e';wob(c,x-4,118,42,13,rng(3),14,.3);c.fill();c.fillStyle='#6f8a62';wob(c,x-4,114,34,8,rng(8),14,.4);c.fill();
  for(let i=0;i<5;i++){const y0=b-h*i/5,y1=b-h*(i+1)/5,w0=w*(1.25-i*.1),w1=w*(1.25-(i+1)*.1);c.fillStyle=lin(c,x-w,0,x+w,0,i%2?[[0,'#ff9078'],[.4,'#e0523e'],[1,'#7a221e']]:[[0,'#ffffff'],[.4,'#f0f0ee'],[1,'#8f98a6']]);c.beginPath();c.moveTo(x-w0,y0);c.lineTo(x-w1,y1);c.lineTo(x+w1,y1);c.lineTo(x+w0,y0);c.fill()}
  c.fillStyle='#38404c';c.fillRect(x-w,b-h-2,w*2,2.5);c.fillStyle='#fff3c0';c.fillRect(x-w*.55,b-h-w*1.3,w*1.1,w*1.3);c.strokeStyle='#38404c';c.lineWidth=.8;for(const d of [-.55,0,.55]){c.beginPath();c.moveTo(x+d*w,b-h);c.lineTo(x+d*w,b-h-w*1.3);c.stroke()}c.fillStyle='#b8382e';c.beginPath();c.moveTo(x-w*.85,b-h-w*1.3);c.lineTo(x,b-h-w*2.3);c.lineTo(x+w*.85,b-h-w*1.3);c.fill();c.fillStyle='#5a4636';c.fillRect(x-2.5,b-9,5,9)})}
function jellySprite(){return sprite(100,190,c=>{const R=rng(4);c.lineCap='round'; // 水母：白色半透明，App 染色
  for(let i=0;i<16;i++){const x=50+(i-7.5)*4.3,L=70+R()*60;c.strokeStyle=`rgba(255,255,255,${.25+R()*.3})`;c.lineWidth=.8+R()*.5;c.beginPath();c.moveTo(x,50);c.bezierCurveTo(x+(R()-.5)*14,50+L*.35,x+(R()-.5)*16,50+L*.7,x+(R()-.5)*14,50+L);c.stroke()}
  for(let i=0;i<4;i++){const x=50+(i-1.5)*9;c.strokeStyle='rgba(255,255,255,.32)';c.lineWidth=6;c.beginPath();c.moveTo(x,46);for(let k=1;k<=12;k++)c.lineTo(x+Math.sin(k*1.3+i)*(2+k*.45),46+k*6.5);c.stroke()}
  const bell=()=>{c.beginPath();c.moveTo(8,50);c.bezierCurveTo(6,16,30,6,50,6);c.bezierCurveTo(70,6,94,16,92,50);for(let i=0;i<8;i++){const a=92-i*10.5;c.quadraticCurveTo(a-5.25,58,a-10.5,50)}c.closePath()};
  bell();c.fillStyle=rad(c,42,26,4,58,[[0,'rgba(255,255,255,.55)'],[.55,'rgba(255,255,255,.32)'],[1,'rgba(255,255,255,.78)']]);c.fill();c.save();c.clip();for(let i=-6;i<=6;i++){c.strokeStyle='rgba(255,255,255,.28)';c.lineWidth=.9;c.beginPath();c.moveTo(50,8);c.quadraticCurveTo(50+i*6.5,18,50+i*7,54);c.stroke()}for(let i=0;i<4;i++){c.strokeStyle='rgba(255,255,255,.6)';c.lineWidth=2.4;c.beginPath();c.ellipse(32+i*12,30+(i%3?0:3),4.6,3.4,0,.4,5.6);c.stroke()}c.restore();c.strokeStyle='rgba(255,255,255,.6)';c.lineWidth=1;bell();c.stroke()})}
function decorSprite(d){SPR=5;const s=sprite(d.w,d.h,c=>{const R=rng(d.id.length*77);c.translate(d.w/2,d.h-3);DECOR_DRAW[d.id](c);if(d.id!=='chest')moss(c,0,-3,d.w*.7,260,R)});SPR=DPR;const c=s.cv.getContext('2d');const w=s.cv.width,h=s.cv.height,im=c.getImageData(0,0,w,h),D=im.data,f=(x,y)=>fbm(x/42,y/42)+.3*fbm(x/9,y/9);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const q=(y*w+x)*4;if(!D[q+3])continue;const v=f(x,y),e=clamp((v-f(x-3,y-3))*3.2+(v-.65)*.4,-.4,.35)*(d.id==='chest'?.5:1),g=1-.35*Math.pow(y/h,3);for(let k=0;k<3;k++)D[q+k]=clamp((e>0?D[q+k]+(255-D[q+k])*e*.6:D[q+k]*(1+e))*g,0,255)}c.setTransform(1,0,0,1,0,0);c.putImageData(im,0,0);return s}

function bakeScene(){
  const img={},meta={plants:{tank:[],nurse:[],sea:[],decor:[]},decor:DECOR},put=(n,c,q=.88)=>img[n]=c.toDataURL('image/webp',q);
  put('tank',tankLayer(),.86);put('nurse',nurseryLayer(),.86);put('reef',reefLayer(),.86);put('ridge',ridgeLayer(),.9);
  put('jelly',jellySprite().cv);put('isle',isleSprite().cv);put('house',houseSprite().cv);SPR=5;put('boat',boatSprite().cv);put('heart',sprite(40,40,c=>{heart(c,20,24,34,'#ff6f93');c.fillStyle='rgba(255,255,255,.55)';c.beginPath();c.ellipse(12,14,4,2.6,-.6,0,7);c.fill()}).cv);SPR=4;
  for(let i=0;i<3;i++){put('food'+i,FOOD(i).cv);put('egg'+i,EGG(i).cv)}SPR=DPR;
  for(const d of DECOR)if(d.w)put('d_'+d.id,decorSprite(d).cv);
  let R=rng(2024),set;const k=K,add=(x,dy,w,h,fn,amp,front)=>{const n=`p_${set}${meta.plants[set].length}`;put(n,sprite(w*k,h*k,fn).cv);meta.plants[set].push({n,x,dy,w:w*k,h:h*k,amp:amp*k,f:front?1:0,ph:+(R()*9).toFixed(2)})};
  set='tank';add(.02,16,90,330,PLANT.vallis(R,'#4fa83e'),16);add(.14,8,80,240,PLANT.vallis(R,'#5fb548'),14);add(.3,10,84,124,PLANT.rotala(R,'#4f9a3a','#e8506a'),7);add(.99,12,100,290,PLANT.vallis(R,'#4a9f46'),16);add(.66,12,92,108,PLANT.rotala(R,'#6aa83a','#ff8a4a'),6);add(.8,20,84,78,PLANT.fern(R,'#2f8a4a'),5);add(.21,24,70,86,PLANT.rotala(R,'#5a9a3a','#ffb04a'),5);add(.1,30,96,84,PLANT.fern(R,'#3a9a4a'),5,1);add(.92,40,84,62,PLANT.anubias(R,'#2a7a44'),3,1);
  set='decor';add(.24,26,90,170,PLANT.rotala(R,'#4a9a3a','#c8408a'),8);add(.46,8,90,210,PLANT.vallis(R,'#8ac84a'),14);add(.52,12,90,130,PLANT.rotala(R,'#7ab83a','#ffb03a'),7);
  set='nurse';add(.03,14,92,270,PLANT.vallis(R,'#7fc08a'),15);add(.17,10,92,160,PLANT.rotala(R,'#7fb86a','#ff8fb0'),8);add(.97,14,92,290,PLANT.vallis(R,'#86c8a0'),15);add(.82,10,92,136,PLANT.rotala(R,'#8fc070','#ffb48a'),7);add(.99,44,90,66,PLANT.anubias(R,'#4f9f6a'),3,1);add(.02,46,90,74,PLANT.fern(R,'#5fae6a'),4,1);
  set='sea';for(const[x,h,f] of [[.2,190,0],[.4,130,0],[.56,170,0],[.9,210,0],[-.01,260,1],[1.01,230,1]])add(x,f?46:20,74,h,PLANT.kelp(R,f?'#4a7a2c':'#5f8a34'),14,f);
  return{img,meta}}
