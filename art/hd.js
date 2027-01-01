// 精細處理：逐像素的鱗片、皮膚紋理、鰭條、眼睛，以及打光用的法線圖。
// 法線圖：R=右 G=上 B=光澤（<.1 表示透光的鰭）
const ss=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
const H2=(x,y)=>{let h=Math.imul(x,374761393)+Math.imul(y,668265263)|0;h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967295};
function vn(x,y){const i=Math.floor(x),j=Math.floor(y);let f=x-i,g=y-j;f=f*f*(3-2*f);g=g*g*(3-2*g);return lerp(lerp(H2(i,j),H2(i+1,j),f),lerp(H2(i,j+1),H2(i+1,j+1),f),g)}
const fbm=(x,y)=>vn(x,y)*.5+vn(x*2.1+7,y*2.1+3)*.28+vn(x*4.3+1,y*4.3+9)*.22;
// 最近、次近細胞核距離（皮革般的小格紋）
function worley(x,y){const i=Math.floor(x),j=Math.floor(y);let a=9,b=9,id=0;for(let q=-1;q<2;q++)for(let p=-1;p<2;p++){const dx=i+p+.15+.7*H2(i+p,j+q)-x,dy=j+q+.15+.7*H2(i+p+57,j+q+13)-y,d=dx*dx+dy*dy;if(d<a){b=a;a=d;id=H2(i+p+91,j+q+37)}else if(d<b)b=d}return[Math.sqrt(a),Math.sqrt(b),id]}

function hdSkin(cv,o){
  const{top,bot,A,T,u0}=o,W=cv.width,H=cv.height,x=cv.getContext('2d'),im=x.getImageData(0,0,W,H),D=im.data,S0=new Uint8ClampedArray(D);
  const hm=new Float32Array(W*H),gl=new Float32Array(W*H),seed=A.c[0].charCodeAt(2)*7+A.t.length*31;
  const smooth=A.solid||['box','puffer','porcu','catfish','moray','loach','geel','mudskip','angler','crystal','flounder','axolotl','eel','glasscat','cloach','dunk','redtail','paddle','robot'].includes(A.t);
  const s0=(A.sc||.034)*BL*.86,str=smooth?0:A.sc?1:.42,RR=.62;
  let hx=0;for(let i=0;i<50;i++){const u=i/50;hx=Math.max(hx,(top(u)-bot(u))/2*BL)}
  const rows=2*hx/(s0*.5),cT=new Float32Array(W),cB=new Float32Array(W),rH=new Float32Array(W),ac=new Float32Array(W);let acc=0;
  for(let X=W-1;X>=0;X--){const u=(NX-X/HQ)/BL;cT[X]=CY-top(u)*BL;cB[X]=CY-bot(u)*BL;rH[X]=lerp(s0*.5,Math.max(.8,(cB[X]-cT[X])/rows),.6);acc+=1/HQ/(2*rH[X]);ac[X]=acc}
  for(let X=0;X<W;X++){const u=(NX-X/HQ)/BL;if(u<u0-.01||u>1.03)continue;const mid=(cT[X]+cB[X])/2,rh=rH[X],wpx=2*rh*HQ,a=ac[X];
    for(let Y=Math.max(0,(cT[X]*HQ|0)-1),Y1=Math.min(H-1,cB[X]*HQ+1);Y<=Y1;Y++){const k=Y*W+X,q=k*4;if(!D[q+3])continue;
      const ux=X/HQ,uy=Y/HQ,n1=fbm(ux/15+seed,uy/11),n2=vn(ux*1.5,uy*1.5+seed);
      const fade=str*ss(.2,.33,u)*(1-ss(.95,1.03,u)*.6);let sh=1,h=0,g=.5,Xs=X+(n1-.5)*6*HQ*.5,Ys=Y+(vn(ux/6+40,uy/6)-.5)*4*HQ*.5,cm=0;
      if(str>0){const b=(uy-mid)/rh;let ca=1e9,cb=0;const jb=Math.round(b);for(let j=jb-1;j<=jb+1;j++){const dy=(b-j)*.5;if(Math.abs(dy)>=RR)continue;const w=Math.sqrt(RR*RR-dy*dy),off=(j&1)?.5:0,c=Math.ceil(a-w-off)+off;if(c<=a+w&&c<ca){ca=c;cb=j}}
        const dx=a-ca,dy=(b-cb)*.5,r=Math.hypot(dx,dy)/RR,rim=ss(.8,.97,r);
        // 壓在前一片底下的陰影
        let d2=9;for(const[i,j] of [[-1,0],[-.5,1],[-.5,-1]])d2=Math.min(d2,Math.hypot(a-ca-i,(b-cb-j)*.5)-RR);
        const id=H2(Math.round(ca*2)+500,cb+500),shd=Math.exp(-Math.max(0,d2)*13),stri=Math.sin(Math.atan2(dy,dx+.5)*46)*.5+.5;
        sh=1+fade*(-.3*rim-.24*shd+(id-.5)*.17+.1*(1-rim)*ss(.2,.8,r)+(stri-.5)*.05);
        h=fade*(dx/RR*.75-rim*1.1);g=.5+fade*(.3*(1-rim)-.1*shd);cm=fade*(A.sc?.5:.25);
        if(cm>0){const Xc=X+(a-ca)*wpx*.8,Yc=Y-(b-cb)*rh*HQ*.8;Xs=lerp(Xs,Xc,.75);Ys=lerp(Ys,Yc,.75)}}
      else{const[w1,w2,wi]=worley(ux/2.6,uy/2.3);const e=ss(0,.35,w2-w1);const gk=A.solid?.35:1;sh=1+((e-.7)*.09+(wi-.5)*.06)*gk;h=e*.3*gk;g=A.solid?.42:.66}
      const Xi=clamp(Math.round(Xs),0,W-1),Yi=clamp(Math.round(Ys),0,H-1),z=(Yi*W+Xi)*4;let R0=D[q],G0=D[q+1],B0=D[q+2];R0=S0[q];G0=S0[q+1];B0=S0[q+2];
      const mixk=Math.max(cm,.35);if(S0[z+3]>250){R0=lerp(R0,S0[z],mixk);G0=lerp(G0,S0[z+1],mixk);B0=lerp(B0,S0[z+2],mixk)}
      const m=sh*(1+(n1-.5)*.2+(n2-.5)*.07),warm=(n1-.5)*12;
      D[q]=R0*m+warm;D[q+1]=G0*m;D[q+2]=B0*m-warm;hm[k]=h+(n2-.5)*.16;gl[k]=clamp(g+(A.shine?.25:0),0,1)}}
  x.save();x.setTransform(1,0,0,1,0,0);x.putImageData(im,0,0);x.restore();return{hm,gl,smooth}}

const NS=.6; // 法線圖相對貼圖的大小
function packN(d,i,nx,ny,g){const l=Math.hypot(nx,ny);if(l>.97){nx*=.97/l;ny*=.97/l}d[i]=(nx*.5+.5)*255;d[i+1]=(ny*.5+.5)*255;d[i+2]=clamp(g,0,1)*255;d[i+3]=255}
const lumOf=(D,i)=>(D[i]*.3+D[i+1]*.59+D[i+2]*.11)*D[i+3]/255;
function fishNormals(cv,bodyCv,skin,o){
  const{top,bot,u0,T,eye}=o,W=cv.width,H=cv.height,w=Math.ceil(W*NS),h=Math.ceil(H*NS),q=mkCanvas(w,h),x=q.getContext('2d'),im=x.createImageData(w,h),d=im.data;
  const BD=bodyCv.getContext('2d').getImageData(0,0,W,H).data,CD=cv.getContext('2d').getImageData(0,0,W,H).data,{hm,gl}=skin,st=2;
  for(let i=0;i<w;i++){const X=clamp(Math.round(i/NS),st,W-1-st),u=(NX-X/HQ)/BL,tp=CY-top(u)*BL,bt=CY-bot(u)*BL,mid=(tp+bt)/2,hh=Math.max(1,(bt-tp)/2),hn=Math.pow(clamp(1-(u-u0)/.16,0,1),2)*.75;
    for(let j=0;j<h;j++){const Y=clamp(Math.round(j/NS),st,H-1-st),k=Y*W+X,ba=u>u0-.02&&u<1.03?BD[k*4+3]/255:0,p=(j*w+i)*4;
      const lx=(lumOf(CD,(k+st)*4)-lumOf(CD,(k-st)*4))/255,ly=(lumOf(CD,(k-st*W)*4)-lumOf(CD,(k+st*W)*4))/255;
      let nx=-lx*.8,ny=.12-ly*.8,g=.05;
      if(ba>.02){const t=clamp((Y/HQ-mid)/hh,-1,1),gx=hm[k+st]-hm[k-st],gy=hm[k-st*W]-hm[k+st*W];
        let bx=hn-gx*.55-lx*.25,by=-Math.sign(t)*Math.pow(Math.abs(t),1.25)*.9-gy*.55-ly*.25,bg=.24+.7*gl[k];
        // 鰓蓋微微鼓起
        if(!T.nogill&&!T.jaw){const gd=(u-.245-.045*(1-t*t))/.03;if(Math.abs(gd)<1&&Math.abs(t)<.65)bx+=-gd*(1-Math.abs(gd))*.9}
        const ex=(X/HQ-eye[0])/eye[2],ey=(Y/HQ-eye[1])/eye[2],er=Math.hypot(ex,ey);if(er<1){bx=ex*.75;by=-ey*.75;bg=1}else if(er<1.5){const f=(1.5-er)*.8;bx-=ex/er*f*.5;by+=ey/er*f*.5}
        nx=lerp(nx,bx,ba);ny=lerp(ny,by,ba);g=lerp(g,bg,ba)}
      packN(d,p,nx,ny,g)}}
  x.putImageData(im,0,0);return q}
function flatNormals(cv,g=.05){return genNormals(cv,{flat:1,g})}
// 沒有輪廓函數的部位：用到邊緣的距離鼓出立體感，可另外刻上格紋
function genNormals(cv,o={}){
  const W=cv.width,H=cv.height,c=cv.getContext('2d'),im=c.getImageData(0,0,W,H),D=im.data,hm=new Float32Array(W*H);
  const EY=cv.eyes||[],cell=(o.cell||0)*HQ,ec=o.edge&&hexRGB(o.edge);
  if(!o.flat){for(let Y=0;Y<H;Y++)for(let X=0;X<W;X++){const k=Y*W+X,q=k*4;if(D[q+3]<8||EY.some(e=>Math.hypot(X/HQ-e[0],Y/HQ-e[1])<e[2]*1.2))continue;const n1=fbm(X/HQ/13,Y/HQ/11),n2=vn(X/HQ*1.4,Y/HQ*1.4);let m=1+(n1-.5)*(o.mot||.2)+(n2-.5)*.08,h=(n2-.5)*.2;
      if(cell){const a=fbm(X/cell/4,Y/cell/4)*1.2,[w1,w2,wi]=worley(X/cell+a,Y/cell+a),e=ss(0,.3,w2-w1);m*=1+((e-.75)*.42+(wi-.5)*.16)*(o.amt||1);h+=e*.9*(o.amt||1);if(ec){const k2=(1-ss(.1,.3,w2-w1))*.85;for(let z=0;z<3;z++)D[q+z]=lerp(D[q+z]*(z?.95:.9),ec[z],k2)}}
      D[q]*=m;D[q+1]*=m;D[q+2]*=m;hm[k]=h}
    c.save();c.setTransform(1,0,0,1,0,0);c.putImageData(im,0,0);c.restore()}
  // 距離場（1/4 解析度）
  const F=4,w4=Math.ceil(W/F)+2,h4=Math.ceil(H/F)+2;let E=new Float32Array(w4*h4);
  if(!o.flat){for(let y=1;y<h4-1;y++)for(let x=1;x<w4-1;x++){const X=Math.min(W-1,(x-1)*F+2),Y=Math.min(H-1,(y-1)*F+2);E[y*w4+x]=D[(Y*W+X)*4+3]>120?1e6:0}
    const rel=(i,j,v)=>{if(E[j]+v<E[i])E[i]=E[j]+v};for(let y=1;y<h4-1;y++)for(let x=1;x<w4-1;x++){const i=y*w4+x;rel(i,i-1,1);rel(i,i-w4,1);rel(i,i-w4-1,1.414);rel(i,i-w4+1,1.414)}
    for(let y=h4-2;y>0;y--)for(let x=w4-2;x>0;x--){const i=y*w4+x;rel(i,i+1,1);rel(i,i+w4,1);rel(i,i+w4+1,1.414);rel(i,i+w4-1,1.414)}
    let mx=0;for(const v of E)mx=Math.max(mx,v);const Rm=Math.min(mx,(o.dome||60)*HQ/F);for(let i=0;i<E.length;i++){const t=1-Math.min(1,E[i]/Rm);E[i]=Math.sqrt(1-t*t)*Rm}
    for(let r=0;r<(o.soft||3);r++){const G=new Float32Array(E);for(let y=1;y<h4-1;y++)for(let x=1;x<w4-1;x++){const i=y*w4+x;E[i]=(G[i]*2+G[i-1]+G[i+1]+G[i-w4]+G[i+w4])/6}}}
  const w=Math.ceil(W*NS),h=Math.ceil(H*NS),q=mkCanvas(w,h),x=q.getContext('2d'),om=x.createImageData(w,h),d=om.data,st=2;
  const Es=(X,Y)=>{const a=clamp(X/F+.5,0,w4-2),b=clamp(Y/F+.5,0,h4-2),i=a|0,j=b|0,f=a-i,g=b-j;return lerp(lerp(E[j*w4+i],E[j*w4+i+1],f),lerp(E[j*w4+w4+i],E[j*w4+w4+i+1],f),g)};
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){const X=clamp(Math.round(i/NS),st,W-1-st),Y=clamp(Math.round(j/NS),st,H-1-st),k=Y*W+X;
    const lx=(lumOf(D,(k+st)*4)-lumOf(D,(k-st)*4))/255,ly=(lumOf(D,(k-st*W)*4)-lumOf(D,(k+st*W)*4))/255;let nx=-lx*.5,ny=.1-ly*.5;
    if(!o.flat){const ex=(Es(X+F*2,Y)-Es(X-F*2,Y))/4,ey=(Es(X,Y-F*2)-Es(X,Y+F*2))/4,l=Math.sqrt(ex*ex+ey*ey+1);nx+=-ex/l*.95-(hm[k+st]-hm[k-st])*.5;ny+=-ey/l*.95-(hm[k-st*W]-hm[k+st*W])*.5}
    packN(d,(j*w+i)*4,nx,ny,o.g==null?.55:o.g)}
  // 模糊後輪廓上的高度不是 0，扣掉它左右兩面才會在輪廓接合
  if(!o.flat){let m=0;for(const v of E)m=Math.max(m,v);const e0=.75*Math.sqrt(2*m);q.E=(x,y)=>{const e=Es(x*HQ,y*HQ);return e>e0?Math.sqrt(e*e-e0*e0)*F/HQ:0}} // 鼓起的高度（單位座標），做立體厚度用
  x.putImageData(om,0,0);return q}

// 鰭條：由粗變細、末端分岔，條上有一節一節的骨節
function finRays(c,b,e,col,fd){
  const dark=blend(col[0],'#000000',.45),n=b.length,at=(i,t)=>{i=clamp(i,0,n-1);const a=Math.floor(i),z=Math.min(n-1,a+1),f=i-a;return[px(lerp(lerp(b[a][0],b[z][0],f),lerp(e[a][0],e[z][0],f),t)),py(lerp(lerp(b[a][1],b[z][1],f),lerp(e[a][1],e[z][1],f),t))]};
  const ray=(i0,i1,t0,t1,w0,w1,col)=>{c.strokeStyle=col;const N=7;let p=at(i0,t0);for(let k=1;k<=N;k++){const f=k/N,q=at(lerp(i0,i1,f),lerp(t0,t1,f));c.lineWidth=lerp(w0,w1,f);c.beginPath();c.moveTo(...p);c.lineTo(...q);c.stroke();p=q}};
  const big=fd>.16;
  // 膜上的明暗起伏
  for(let i=0;i<n-1;i+=1.5){const a=H2(i*7|0,n);ray(i,i,0,1,1.9,2.6,a<.5?rgba('#ffffff',.05+a*.07):rgba(dark,.04+(a-.5)*.1))}
  for(let i=0;i<n;i+=1.5){const m=i%3===0,br=.42+H2(i|0,7)*.2;ray(i,i,0,br,m?1.5:1,m?.9:.6,rgba(dark,m?.42:.26));
    for(const s of big?[-.55,-.18,.18,.55]:[-.4,.4])ray(i,i+s,br,1,.62,.3,rgba(dark,.3));
    ray(i+.16,i+.16,.02,br,.6,.4,rgba('#ffffff',.3));
    if(big&&m){c.save();c.setLineDash([.45,2.3]);ray(i,i,.2,.95,1.1,.6,rgba('#ffffff',.16));c.restore()}}}
function finGrain(c,b,e,col){for(let i=0;i<b.length;i++){c.strokeStyle=rgba(i%2?'#ffffff':'#000000',.05);c.lineWidth=1.4;c.beginPath();c.moveTo(px(b[i][0]),py(b[i][1]));c.lineTo(px(e[i][0]),py(e[i][1]));c.stroke()}}

function hdEye(c,x,y,r,ir){
  // 記下眼睛的位置給表情用；後畫的蓋掉重疊的
  {const m=c.getTransform(),q=[(m.a*x+m.c*y+m.e)/HQ,(m.b*x+m.d*y+m.f)/HQ,r*Math.hypot(m.a,m.b)/HQ],v=c.canvas;v.eyes=(v.eyes||[]).filter(e=>Math.hypot(e[0]-q[0],e[1]-q[1])>e[2]+q[2]);v.eyes.push(q)}
  let g=c.createRadialGradient(x,y,r*.9,x,y,r*1.42);g.addColorStop(0,'rgba(15,8,18,.55)');g.addColorStop(1,'rgba(15,8,18,0)');c.fillStyle=g;c.beginPath();c.arc(x,y,r*1.42,0,7);c.fill();
  g=c.createRadialGradient(x,y,r*.5,x,y,r);g.addColorStop(0,mix(ir,.35));g.addColorStop(.45,ir);g.addColorStop(.82,mix(ir,-.3));g.addColorStop(.93,mix(ir,-.75));g.addColorStop(1,mix(ir,-.5));c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,7);c.fill();
  c.lineCap='butt';for(let i=0;i<72;i++){const a=i/72*6.2832,h=H2(i,r*10|0);c.strokeStyle=h<.5?`rgba(255,255,235,${.12+h*.4})`:`rgba(20,8,0,${h*.34})`;c.lineWidth=r*.035;c.beginPath();c.moveTo(x+Math.cos(a)*r*.6,y+Math.sin(a)*r*.6);c.lineTo(x+Math.cos(a+.04)*r*(.72+h*.2),y+Math.sin(a+.04)*r*(.72+h*.2));c.stroke()}
  g=c.createRadialGradient(x+r*.1,y+r*.15,0,x,y,r*.66);g.addColorStop(0,'#1a2030');g.addColorStop(.6,'#07070d');g.addColorStop(1,'#020204');c.fillStyle=g;c.beginPath();c.arc(x+r*.04,y,r*.64,0,7);c.fill();
  c.strokeStyle=mix(ir,.6);c.lineWidth=r*.05;c.globalAlpha=.7;c.beginPath();c.arc(x+r*.04,y,r*.65,0,7);c.stroke();c.globalAlpha=1;
  c.save();c.beginPath();c.arc(x,y,r,0,7);c.clip();g=c.createLinearGradient(0,y-r,0,y-r*.35);g.addColorStop(0,'rgba(0,0,10,.45)');g.addColorStop(1,'rgba(0,0,10,0)');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r);
  g=c.createRadialGradient(x-r*.1,y+r*.75,0,x-r*.1,y+r*.75,r*.8);g.addColorStop(0,'rgba(150,220,255,.4)');g.addColorStop(1,'rgba(150,220,255,0)');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.restore();
  c.fillStyle='rgba(255,255,255,.97)';c.beginPath();c.ellipse(x+r*.27,y-r*.3,r*.24,r*.2,-.5,0,7);c.fill();c.fillStyle='rgba(255,255,255,.55)';c.beginPath();c.arc(x-r*.28,y+r*.3,r*.1,0,7);c.fill()}
