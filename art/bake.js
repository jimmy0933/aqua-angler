// 把一種魚做成：貼圖、法線圖、部位資料、圖鑑用的大圖（大圖直接用 App 的同一支 shader 畫）
const MID=px(.45),T35=TL*1.35;
function atlasOf(parts){ // parts:[{n,cv,nm,crop:[x0,y0,x1,y1](單位),org:[x,y](單位，局部原點),k(單位→體長)}]
  const pad=3;let W=0,H=0;for(const p of parts){p.w=Math.ceil((p.crop[2]-p.crop[0])*HQ);p.h=Math.ceil((p.crop[3]-p.crop[1])*HQ);p.Y=H;W=Math.max(W,p.w);H+=p.h+pad}
  const a=mkCanvas(W,H),b=mkCanvas(W*NS,H*NS),x=a.getContext('2d'),y=b.getContext('2d');y.fillStyle='rgb(128,140,12)';y.fillRect(0,0,b.width,b.height);y.imageSmoothingQuality='high';const out=[];
  for(const p of parts){x.drawImage(p.cv,p.crop[0]*HQ,p.crop[1]*HQ,p.w,p.h,0,p.Y,p.w,p.h);y.drawImage(p.nm,p.crop[0]*HQ*NS,p.crop[1]*HQ*NS,p.w*NS,p.h*NS,0,p.Y*NS,p.w*NS,p.h*NS);
    const f=v=>+v.toFixed(5);out.push({n:p.n,r:[(p.crop[0]-p.org[0])*p.k,-(p.crop[3]-p.org[1])*p.k,(p.crop[0]-p.org[0]+p.w/HQ)*p.k,-(p.crop[1]-p.org[1])*p.k].map(f),uv:[0,p.Y/H,p.w/W,(p.Y+p.h)/H].map(f),o:(p.at||[0,0]).map(f)})}
  return{a,b,parts:out}}
function bakeSprite(sp){
  const A=artOf(sp);let parts,meta;
  if(sp.kind==='turtle'){const k=1/T35,full=c=>[0,0,c.uw,c.uh],ry=A.HT*.42,cy=-A.rim+ry,sea=A.A.sea?1:0;
    parts=[{n:'front',cv:A.front.cv,nm:A.nm.front,org:[6,A.front.wd*.45],at:[(TL*.33-10)*k,-(ry+4)*k]},{n:'rear',cv:A.rear.cv,nm:A.nm.rear,org:[6,A.rear.wd*.45],at:[(-TL*.3-10)*k,-(ry+4)*k]},
     {n:'head',cv:A.head,nm:A.nm.head,org:[10,42],at:[(TL*.38-10)*k,-(ry-20)*k]},{n:'tail',cv:A.tail,nm:A.nm.tail,org:[78,18],at:[(-TL*.43-10)*k,-(ry-4)*k]},{n:'shell',cv:A.shell,nm:A.nm.shell,org:[0,0],at:[(-TL/2-40)*k,-cy*k]}].map(p=>({...p,k,crop:full(p.cv)}));meta={t:1,sea}}
  else{const k=1/BL,b=A.bbox;parts=[{n:'body',cv:A.cv,nm:A.nm,crop:b,org:[MID,CY],k}];
    if(A.pec){const l=A.pec.l,[pu,pv]=A.T.pec;parts.push({n:'pec',cv:A.pec.cv,nm:A.pecNm,crop:[0,0,l*1.4+8,l*1.4+8],org:[l*1.4,l*.7],k,at:[.45-pu,pv]})}
    meta={amp:A.T.amp||1,...(A.T.flap?{flap:1}:{}),box:[(b[0]-MID)*k,-(b[3]-CY)*k,(b[2]-MID)*k,-(b[1]-CY)*k].map(v=>+v.toFixed(4))}}
  const t=atlasOf(parts);return{tex:t.a,nrm:t.b,meta:{...meta,parts:t.parts}}}

// ---------- WebGL：大圖 ----------
let gl,prog,loc={};
async function glInit(){const c=mkCanvas(900,600);gl=c.getContext('webgl2',{premultipliedAlpha:true,alpha:true,preserveDrawingBuffer:true,antialias:true});
  const src=async f=>(await fetch('../app/src/main/assets/shaders/'+f)).text(),sh=(t,s)=>{const q=gl.createShader(t);gl.shaderSource(q,s);gl.compileShader(q);if(!gl.getShaderParameter(q,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(q));return q};
  prog=gl.createProgram();gl.attachShader(prog,sh(gl.VERTEX_SHADER,await src('fish.vert')));gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,await src('fish.frag')));gl.bindAttribLocation(prog,0,'aP');gl.linkProgram(prog);gl.useProgram(prog);
  const nx=48,ny=10,v=[];for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){const a=i/nx,b=(i+1)/nx,d=j/ny,e=(j+1)/ny;v.push(a,d,b,d,b,e,a,d,b,e,a,e)}loc.n=v.length/2;
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);loc.c=c}
const U=n=>gl.getUniformLocation(prog,n);
function texOf(src,u,pre){gl.activeTexture(gl.TEXTURE0+u);const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,pre);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t}
// 與 App 的 FishPose.kt 相同的部位順序與角度
function poseParts(m,t,sw){const P=Object.fromEntries(m.parts.map(p=>[p.n,p])),o=[];
  if(m.t){const f=Math.sin(t*2),f2=Math.sin(t*2+1.7),fa=m.sea?1.9+f*.42:1.75+f*.36,ra=2.45+f2*.28;
    o.push([P.front,-(fa-.5),1,.03,.035,.45],[P.rear,-(ra-.35),1,0,.03,.45],[P.tail,f*.05,1],[P.head,.08-Math.sin(t*1.1)*.05,1],[P.shell,0,1],[P.front,-fa,1],[P.rear,-ra,1])}
  else{o.push([P.body,0,m.flap?.84+.16*Math.sin(t*3):1]);if(P.pec){const fl=Math.sin(t*4);o.push([P.pec,.42-fl*.3,.82+fl*.18])}}return o}
function drawGL(m,tex,nrm,cx,cy,size,t,sw,res,yaw=0){gl.uniform2f(U('uRes'),...res);gl.uniform1i(U('uTex'),0);gl.uniform1i(U('uNrm'),1);gl.uniform1i(U('uCau'),2);
  gl.uniform3f(U('uSun'),.62,.6,.52);gl.uniform3f(U('uAmbT'),.72,.76,.76);gl.uniform3f(U('uAmbB'),.42,.46,.54);gl.uniform4f(U('uFog'),0,0,0,0);gl.uniform4f(U('uOpt'),0,.3,1,0);gl.uniform1f(U('uScl'),1);
  gl.uniform4f(U('uPos'),cx,cy,size,0);gl.uniform4f(U('uWave'),t,m.t?0:.13*sw*m.amp,sw,0);gl.uniform1f(U('uYaw'),yaw);
  for(const[p,a,sy,dx=0,dy=0,dk=0] of poseParts(m,t,sw)){const ca=Math.cos(a),sa=Math.sin(a);gl.uniform4f(U('uRect'),...p.r);gl.uniform4f(U('uUV'),...p.uv);gl.uniform4f(U('uM'),ca,sa,-sa*sy,ca*sy);gl.uniform2f(U('uO'),p.o[0]+dx,p.o[1]+dy);gl.uniform4f(U('uFog'),.05,.12,.14,dk);gl.drawArrays(gl.TRIANGLES,0,loc.n)}}
function bakeHero(sp,B){const c=loc.c;gl.viewport(0,0,900,600);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);const a=texOf(B.tex,0,true),b=texOf(B.nrm,1,false),d=texOf(mkCanvas(2,2),2,false);
  const m=B.meta;let bx=m.box;if(m.t){const sea=m.sea;const sh=m.parts.find(p=>p.n==='shell');bx=[-.62,sea?-.62:-.42,.66,Math.max(.3,sh.o[1]+sh.r[3]-.02)]}const w=bx[2]-bx[0],h=bx[3]-bx[1],k=Math.min(860/w,560/h);drawGL(m,0,0,450-(bx[0]+bx[2])/2*k,300+(bx[1]+bx[3])/2*k,k,1,0,[900,600]);
  for(const t of [a,b,d])gl.deleteTexture(t);const o=mkCanvas(900,600);o.getContext('2d').drawImage(c,0,0);return o}
async function bakeAll(id){if(!gl)await glInit();const sp=BYID[id],B=bakeSprite(sp),h=bakeHero(sp,B),r={tex:B.tex.toDataURL('image/webp',.88),nrm:B.nrm.toDataURL('image/webp',.84),hero:h.toDataURL('image/webp',.84),meta:B.meta,size:[B.tex.width,B.tex.height]};sp._a=null;return r}
