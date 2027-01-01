// 把一種魚做成：貼圖、法線圖、部位資料、圖鑑用的大圖（大圖直接用 App 的同一支 shader 畫）
const MID=px(.45),T35=TL*1.35;
// 只留真的看得到的眼睛：中間是黑的、右上有反光；被別的部位蓋住的不算
function seenEyes(cv){const c=cv.getContext('2d'),at=(x,y)=>{const d=c.getImageData(Math.round(x*HQ),Math.round(y*HQ),1,1).data;return d[3]<200?-1:(d[0]+d[1]+d[2])/3};return(cv.eyes||[]).filter(([x,y,r])=>{const a=at(x,y+r*.1),b=at(x+r*.27,y-r*.3);return a>=0&&a<75&&b>185})}
function atlasOf(parts){ // parts:[{n,cv,nm,crop:[x0,y0,x1,y1](單位),org:[x,y](單位，局部原點),k(單位→體長)}]
  const pad=3;let W=0,H=0;for(const p of parts){p.w=Math.ceil((p.crop[2]-p.crop[0])*HQ);p.h=Math.ceil((p.crop[3]-p.crop[1])*HQ);p.Y=H;W=Math.max(W,p.w);H+=p.h+pad}
  const a=mkCanvas(W,H),b=mkCanvas(W*NS,H*NS),x=a.getContext('2d'),y=b.getContext('2d');y.fillStyle='rgb(128,140,12)';y.fillRect(0,0,b.width,b.height);y.imageSmoothingQuality='high';const out=[];
  for(const p of parts){x.drawImage(p.cv,p.crop[0]*HQ,p.crop[1]*HQ,p.w,p.h,0,p.Y,p.w,p.h);y.drawImage(p.nm,p.crop[0]*HQ*NS,p.crop[1]*HQ*NS,p.w*NS,p.h*NS,0,p.Y*NS,p.w*NS,p.h*NS);
    const f=v=>+v.toFixed(5);out.push({n:p.n,r:[(p.crop[0]-p.org[0])*p.k,-(p.crop[3]-p.org[1])*p.k,(p.crop[0]-p.org[0]+p.w/HQ)*p.k,-(p.crop[1]-p.org[1])*p.k].map(f),uv:[0,p.Y/H,p.w/W,(p.Y+p.h)/H].map(f),o:(p.at||[0,0]).map(f),...(p.z?{z:f(p.z),s:p.s}:{}),...(p.n==='body'||p.n==='head'?{e:seenEyes(p.cv).map(e=>[(e[0]-p.org[0])*p.k,-(e[1]-p.org[1])*p.k,e[2]*p.k].map(f)),...(p.mouth?{m:[(p.mouth[0]-p.org[0])*p.k,-(p.mouth[1]-p.org[1])*p.k,p.mouth[2]*p.k,p.mouth[3]*p.k].map(f)}:{})}:{})})}
  return{a,b,parts:out}}
// ---------- 立體厚度 ----------
// 身體的橫切面是橢圓：寬度跟著身高走，扁的魚窄、圓的魚寬，往尾柄收細
const WD={puffer:.92,porcu:.95,box:.85,angler:.85,ranchu:.85,fancy:.72,catfish:.9,redtail:.9,cory:.82,mudskip:.85,axolotl:.9,robot:.85,dunk:.8,grouper:.72,flounder:.2,sunfish:.26,hatchet:.3,oar:.3,moray:.85,eel:.9,kiss:.5};
function bodyDepth(A,T,top,bot,u0){let mx=0;for(let i=0;i<=50;i++)mx=Math.max(mx,(top(i/50)-bot(i/50))/2);const k=WD[A.t]||clamp(.98-1.75*mx,.36,.86);
  return(u,v)=>{if(u<u0||u>1.03)return 0;const a=top(u),b=bot(u),h=(a-b)/2;if(h<=0)return 0;const t=(v-(a+b)/2)/h;if(Math.abs(t)>=1)return 0;return k*h*(1-.55*ss(.42,1,u))*Math.sqrt(1-ss(.9,1.03,u))*Math.sqrt(1-t*t)}}
const GS=n=>n==='body'||n==='shell'?[56,32]:[28,16]; // 網格大小；四肢和胸鰭小，用粗一點的
// 每個部位：2 位元組最大厚度（0＝平的，後面沒有資料），接著每個網格點 3 位元組：厚度、往輪廓靠攏的 dx、dy
function dimOf(parts){const o=[];for(const p of parts){const[TX,TY]=GS(p.n),N=(TX+1)*(TY+1);const g=p.grid=new Float32Array(N*3),put=(n,x,y,h)=>{g[n*3]=x;g[n*3+1]=y;g[n*3+2]=h};if(!p.th){for(let n=0;n<N;n++)put(n,n%(TX+1)/TX,(n/(TX+1)|0)/TY,0);o.push(0,0);continue}
  const th=(i,j)=>p.th(p.crop[0]+p.w/HQ*i/TX,p.crop[1]+p.h/HQ*(1-j/TY))*p.k,q=[];let mx=1e-4;
  for(let j=0;j<=TY;j++)for(let i=0;i<=TX;i++){const h=th(i,j);let dx=0,dy=0;
    // 輪廓外一格以內的點，移到最近的輪廓上，左右兩面才能密合
    if(h<=0){let best=.98;for(let k=0;k<32;k++){const a=k/32*6.2832,cx=Math.cos(a),cy=Math.sin(a);let r=0;for(let m=1;m<=14;m++){if(m*.07>=best+.07)break;if(th(i+cx*m*.07,j+cy*m*.07)>0){r=m*.07;break}}if(!r)continue;let lo=r-.07,hi=r;for(let m=0;m<5;m++){const z=(lo+hi)/2;th(i+cx*z,j+cy*z)>0?hi=z:lo=z}if(hi<best){best=hi;dx=cx*hi;dy=cy*hi}}}
    q.push([h,dx,dy]);mx=Math.max(mx,h)}
  const m=Math.min(65535,Math.round(mx*65535));o.push(m>>8,m&255);q.forEach(([h,dx,dy],n)=>{const i=n%(TX+1),j=n/(TX+1)|0,X=Math.round(dx*100),Y=Math.round(dy*100);o.push(Math.round(Math.max(0,h)/mx*255),X+128,Y+128);put(n,(i+X/100)/TX,(j+Y/100)/TY,h)})}return new Uint8Array(o)}
function bakeSprite(sp){
  const A=artOf(sp);let parts,meta;
  if(sp.kind==='turtle'){const k=1/T35,full=c=>[0,0,c.uw,c.uh],lim=n=>(x,y)=>n.E(x,y)*.85,sw=TL*(A.A.sea?.4:.37),shellTh=(x,y)=>{const c=Math.abs(x-30-TL/2)/(TL/2);if(c>=1)return 0;const D=sw*Math.sqrt(1-Math.pow(c,2.4)),h=y<A.rim?A.HT*Math.sqrt(1-Math.pow(c,2.56)):24*Math.sqrt(1-c*c),t=Math.abs(y-A.rim)/Math.max(h,1);return t>=1?0:D*Math.sqrt(1-t*t)},ry=A.HT*.42,cy=-A.rim+ry,sea=A.A.sea?1:0;
    parts=[{n:'front',cv:A.front.cv,nm:A.nm.front,org:[6,A.front.wd*.45],at:[(TL*.33-10)*k,-(ry+4)*k],th:lim(A.nm.front),z:.21,s:sea?.5:.12},{n:'rear',cv:A.rear.cv,nm:A.nm.rear,org:[6,A.rear.wd*.45],at:[(-TL*.3-10)*k,-(ry+4)*k],th:lim(A.nm.rear),z:.19,s:sea?.5:.12},
     {n:'head',mouth:A.mouth,cv:A.head,nm:A.nm.head,org:[10,42],at:[(TL*.38-10)*k,-(ry-20)*k],th:(x,y)=>A.nm.head.E(x,y)*1.05},{n:'tail',cv:A.tail,nm:A.nm.tail,org:[78,18],at:[(-TL*.43-10)*k,-(ry-4)*k],th:lim(A.nm.tail)},{n:'shell',cv:A.shell,nm:A.nm.shell,org:[0,0],at:[(-TL/2-40)*k,-cy*k],th:shellTh}].map(p=>({...p,k,crop:full(p.cv)}));meta={t:1,sea}}
  else{const k=1/BL,b=A.bbox;parts=[{n:'body',mouth:A.mouth,cv:A.cv,nm:A.nm,crop:b,org:[MID,CY],k,th:A.hf?(x,y)=>A.hf((NX-x)/BL,(CY-y)/BL)*BL:(x,y)=>A.nm.E(x,y)*(A.T.flap?.34:1)}];
    if(A.pec){const l=A.pec.l,[pu,pv]=A.T.pec;parts.push({n:'pec',cv:A.pec.cv,nm:A.pecNm,crop:[0,0,l*1.4+8,l*1.4+8],org:[l*1.4,l*.7],k,at:[.45-pu,pv],z:A.hf(pu,pv)*.9,s:.5})}
    meta={amp:A.T.amp||1,...(A.T.flap?{flap:1}:{}),box:[(b[0]-MID)*k,-(b[3]-CY)*k,(b[2]-MID)*k,-(b[1]-CY)*k].map(v=>+v.toFixed(4))}}
  const t=atlasOf(parts);const dim=dimOf(parts);return{tex:t.a,nrm:t.b,dim,grids:Object.fromEntries(parts.map(p=>[p.n,p.grid])),meta:{...meta,parts:t.parts}}}

// ---------- WebGL：大圖 ----------
let gl,prog,loc={};
async function glInit(){const c=mkCanvas(900,600);gl=c.getContext('webgl2',{premultipliedAlpha:true,alpha:true,preserveDrawingBuffer:true,antialias:true});
  const src=async f=>(await fetch('../app/src/main/assets/shaders/'+f)).text(),sh=(t,s)=>{const q=gl.createShader(t);gl.shaderSource(q,s);gl.compileShader(q);if(!gl.getShaderParameter(q,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(q));return q};
  prog=gl.createProgram();gl.attachShader(prog,sh(gl.VERTEX_SHADER,await src('fish.vert')));gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,await src('fish.frag')));gl.bindAttribLocation(prog,0,'aP');gl.linkProgram(prog);gl.useProgram(prog);
  loc.ix={};for(const[TX,TY] of [[56,32],[28,16]]){const ix=[];for(let j=0;j<TY;j++)for(let i=0;i<TX;i++){const a=j*(TX+1)+i,b=a+TX+1;ix.push(a,a+1,b+1,a,b+1,b)}const e=gl.createBuffer();loc.ix[TX]=[e,ix.length];gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(ix),gl.STATIC_DRAW)}loc.vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,loc.vb);gl.enableVertexAttribArray(0);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);loc.c=c}
const U=n=>gl.getUniformLocation(prog,n);
function texOf(src,u,pre){gl.activeTexture(gl.TEXTURE0+u);const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,pre);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t}
// 與 App 的 Renderer.fish 相同的部位順序與角度：[部位, 角度, 上下縮放, 左右側(0＝中間), 張開, 變暗]
function poseParts(m,t,nr){const P=Object.fromEntries(m.parts.map(p=>[p.n,p])),o=[];
  if(m.t){const f=Math.sin(t*2),f2=Math.sin(t*2+1.7),g=Math.sin(t*2+.5),g2=Math.sin(t*2+2.4),A=m.sea?1.9:1.75,B=m.sea?.42:.36;
    const F=(s,f)=>[P.front,-(A+f*B),1,s,P.front.s+f*.1],R=(s,f)=>[P.rear,-(2.45+f*.28),1,s,P.rear.s+f*.06];
    o.push([...F(-nr,m.sea?f:g),.25],[...R(-nr,m.sea?f2:g2),.25],[P.tail,f*.05,1,0,0],[P.head,.08-Math.sin(t*1.1)*.05,1,0,0],[P.shell,0,1,0,0],F(nr,f),R(nr,f2))}
  else{const fl=Math.sin(t*4);if(P.pec)o.push([P.pec,.42-fl*.25,1,-nr,.5+fl*.3,.2]);o.push([P.body,0,m.flap?.84+.16*Math.sin(t*3):1,0,0]);if(P.pec)o.push([P.pec,.42-fl*.25,1,nr,.5+fl*.3])}return o}
let FACE=null; // 檢查表情用：[眼皮, 笑, 看x, 看y, 眉斜, 眼大小, 張嘴]
function drawGL(B,cx,cy,size,t,sw,res,yaw=0){const m=B.meta,nr=Math.cos(yaw)<0?-1:1;gl.uniform2f(U('uRes'),...res);gl.uniform1i(U('uTex'),0);gl.uniform1i(U('uNrm'),1);gl.uniform1i(U('uCau'),2);
  gl.uniform3f(U('uSun'),.68,.66,.57);gl.uniform3f(U('uAmbT'),.7,.74,.74);gl.uniform3f(U('uAmbB'),.38,.42,.52);gl.uniform4f(U('uOpt'),0,.3,1,0);gl.uniform1f(U('uScl'),1);gl.uniform2f(U('uD'),0,.7);
  gl.uniform4f(U('uPos'),cx,cy,size,0);gl.uniform4f(U('uWave'),t,m.t?0:.13*sw*m.amp,m.t?0:sw,0);gl.uniform1f(U('uYaw'),yaw);
  for(const[p,a,sy,sd,sp,dk=0] of poseParts(m,t,nr)){const ca=Math.cos(a),sa=Math.sin(a),g=B.grids[p.n],v=g,ix=loc.ix[GS(p.n)[0]];gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ix[0]);
    gl.bindBuffer(gl.ARRAY_BUFFER,loc.vb);gl.bufferData(gl.ARRAY_BUFFER,v,gl.DYNAMIC_DRAW);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
    gl.uniform4f(U('uRect'),...p.r);gl.uniform4f(U('uUV'),...p.uv);gl.uniform4f(U('uM'),ca,sa,-sa*sy,ca*sy);gl.uniform2f(U('uO'),p.o[0],p.o[1]);gl.uniform4f(U('uFog'),.05,.12,.14,dk);
    {const e=FACE&&p.e||[],m=FACE&&p.m||[0,0,0,0],F=FACE||[0,0,0,0,0,1,0];gl.uniform3f(U('uEyeA'),...(e[0]||[0,0,0]));gl.uniform3f(U('uEyeB'),...(e[1]||[0,0,0]));gl.uniform4f(U('uMouth'),...m);gl.uniform4f(U('uFace'),F[0],F[1],F[2],F[3]);gl.uniform3f(U('uFace2'),F[4],F[5],F[6])}
    for(const fr of [1,0]){if(fr&&p.n==='pec')continue;gl.uniform1f(U('uFar'),fr);gl.uniform3f(U('uZ'),sd*(p.z||0),sd*sp,fr?-nr:nr);gl.drawElements(gl.TRIANGLES,ix[1],gl.UNSIGNED_SHORT,0)}}}
function withTex(B,fn){const a=texOf(B.tex,0,true),b=texOf(B.nrm,1,false),d=texOf(mkCanvas(2,2),2,false);fn();for(const t of [a,b,d])gl.deleteTexture(t)}
function shot(B,yaw,k,cx,cy,t=1){gl.viewport(0,0,900,600);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);drawGL(B,cx,cy,k,t,1,[900,600],yaw);const o=mkCanvas(900,600);o.getContext('2d').drawImage(loc.c,0,0);return o}
// 圖鑑大圖：3/4 側身。先試畫量範圍，再放大到剛好
function bakeHero(sp,B,yaw=-.5){let o;withTex(B,()=>{const k=230,q=bboxOf(shot(B,yaw,k,450,300)).map(v=>v*HQ),[x0,y0,x1,y1]=q,s=Math.min(870/(x1-x0),570/(y1-y0));o=shot(B,yaw,k*s,450-((x0+x1)/2-450)*s,300-((y0+y1)/2-300)*s)});return o}
// 檢查用：同一條魚的各種表情（只截頭部）
async function faces(id,list,z=1){if(!gl)await glInit();const B=bakeSprite(BYID[id]),P=B.meta.parts.find(p=>p.e),e=(P.e[0]||[.3,0,0]),o=mkCanvas(300*list.length,300),x=o.getContext('2d');x.fillStyle='#96cdcd';x.fillRect(0,0,o.width,300);withTex(B,()=>list.forEach((f,i)=>{FACE=f;const k=900*z,a=-.35,X=(P.o[0]+e[0])*Math.cos(a)*k;x.drawImage(shot(B,a,k,450-X+20*z,300+(P.o[1]+e[1])*k,0),300,150,300,300,i*300,0,300,300)}));FACE=null;return o.toDataURL('image/png')}
// 檢查用：一條魚轉一圈
async function turn(id,yaws){if(!gl)await glInit();const B=bakeSprite(BYID[id]),o=mkCanvas(450*yaws.length,300),x=o.getContext('2d');x.fillStyle='#96cdcd';x.fillRect(0,0,o.width,300);withTex(B,()=>yaws.forEach((y,i)=>x.drawImage(shot(B,y,B.meta.t?560:440,450+Math.cos(y)*(B.meta.t?0:60),300,1+i*.3),i*450,0,450,300)));return o.toDataURL('image/png')}
async function bakeAll(id){if(!gl)await glInit();const sp=BYID[id],B=bakeSprite(sp),h=bakeHero(sp,B),r={dim:Array.from(B.dim),tex:B.tex.toDataURL('image/webp',.88),nrm:B.nrm.toDataURL('image/webp',.84),hero:h.toDataURL('image/webp',.84),meta:B.meta,size:[B.tex.width,B.tex.height]};sp._a=null;return r}
