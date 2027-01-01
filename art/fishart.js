// 每種魚先畫成一張高解析圖（貼圖），再切成直條做擺尾變形。
// 單位座標：u 由鼻尖 0 到尾柄 1；v 向上為正，都以體長為 1。
function rng(seed){let s=seed%2147483647;if(s<=0)s+=2147483646;return()=>(s=s*16807%2147483647)/2147483647}
function hexRGB(h){if(h.length===4)h='#'+h[1]+h[1]+h[2]+h[2]+h[3]+h[3];const n=parseInt(h.slice(1),16);return[n>>16,n>>8&255,n&255]}
function mix(h,k){let c=hexRGB(h);c=c.map(v=>k>0?v+(255-v)*k:v*(1+k));return`rgb(${c[0]|0},${c[1]|0},${c[2]|0})`}
function rgba(h,a){const c=hexRGB(h);return`rgba(${c[0]},${c[1]},${c[2]},${a})`}
function blend(a,b,t){const x=hexRGB(a),y=hexRGB(b);return'#'+x.map((v,i)=>Math.round(v+(y[i]-v)*t).toString(16).padStart(2,'0')).join('')}
function mkCanvas(w,h){const c=document.createElement('canvas');c.width=Math.ceil(w);c.height=Math.ceil(h);return c}
const HQ=2.8,blurQ=n=>`blur(${n*HQ}px)`;
function artCv(w,h){const c=mkCanvas(w*HQ,h*HQ);c.getContext('2d').scale(HQ,HQ);c.uw=w;c.uh=h;return c}
const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t;
// 通過各點的平滑曲線
function spline(p,n){
  const out=[],m=p.length-1;
  for(let i=0;i<m;i++){const a=p[Math.max(0,i-1)],b=p[i],c=p[i+1],d=p[Math.min(m,i+2)];
    for(let k=0;k<n;k++){const t=k/n,t2=t*t,t3=t2*t;
      out.push([0,1].map(q=>.5*(2*b[q]+(c[q]-a[q])*t+(2*a[q]-5*b[q]+4*c[q]-d[q])*t2+(3*b[q]-a[q]-3*c[q]+d[q])*t3)))}}
  out.push(p[m]);return out}
function resample(p,n){const L=[0];for(let i=1;i<p.length;i++)L.push(L[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));
  const T=L[L.length-1]||1,o=[];let j=0;for(let i=0;i<n;i++){const d=T*i/(n-1);while(j<L.length-2&&L[j+1]<d)j++;const t=(d-L[j])/((L[j+1]-L[j])||1);o.push([lerp(p[j][0],p[j+1][0],t),lerp(p[j][1],p[j+1][1],t)])}return o}
function heightFn(p){const d=spline(p,14);return u=>{if(u<=d[0][0])return d[0][1];for(let i=1;i<d.length;i++)if(d[i][0]>=u){const a=d[i-1],b=d[i];return lerp(a[1],b[1],(u-a[0])/((b[0]-a[0])||1))}return d[d.length-1][1]}}

const FORK=[[1.3,.24],[1.21,.1],[1.15,0],[1.21,-.1],[1.3,-.24]];
const ROUND=[[1.14,.17],[1.27,.13],[1.31,0],[1.27,-.13],[1.14,-.17]];
// 體型：top/bot 輪廓；d 背鰭、a 臀鰭、p 腹鰭、tail 尾鰭（[起點,終點,外緣]）；pec 胸鰭；eye [u,v,r]
const SHAPE={
 carp:{top:[[0,0],[.05,.05],[.16,.105],[.36,.15],[.6,.128],[.85,.07],[1,.052]],bot:[[0,0],[.04,-.035],[.15,-.09],[.4,-.135],[.7,-.095],[.88,-.052],[1,-.048]],
  d:[.36,.74,[[.4,.26],[.5,.25],[.66,.19],[.8,.16]]],a:[.74,.86,[[.8,-.18],[.88,-.17],[.92,-.1]]],p:[.42,.5,[[.49,-.23],[.57,-.21],[.57,-.13]]],tail:FORK,pec:[.27,-.07,.16],eye:[.105,.028,.024]},
 fancy:{top:[[0,0],[.05,.07],[.16,.17],[.36,.265],[.6,.22],[.84,.1],[1,.07]],bot:[[0,0],[.05,-.05],[.2,-.17],[.46,-.265],[.7,-.19],[.88,-.08],[1,-.06]],
  d:[.34,.74,[[.42,.46],[.54,.44],[.7,.32],[.84,.24]]],a:[.74,.88,[[.86,-.28],[.96,-.26],[.98,-.14]]],p:[.42,.52,[[.52,-.4],[.62,-.37],[.62,-.24]]],
  tail:[[1.3,.33],[1.52,.3],[1.5,.12],[1.3,.0],[1.52,-.1],[1.6,-.32],[1.4,-.42],[1.2,-.36]],pec:[.3,-.09,.17],eye:[.12,.06,.042]},
 guppy:{top:[[0,.01],[.06,.055],[.2,.095],[.4,.11],[.7,.085],[1,.065]],bot:[[0,.01],[.06,-.04],[.2,-.09],[.4,-.11],[.65,-.08],[1,-.06]],
  d:[.52,.68,[[.62,.27],[.8,.3],[.9,.2]]],a:[.58,.68,[[.66,-.18],[.74,-.16]]],p:[.4,.46,[[.46,-.17],[.52,-.16]]],
  tail:[[1.2,.27],[1.46,.34],[1.6,.22],[1.63,0],[1.6,-.22],[1.46,-.34],[1.2,-.27]],pec:[.28,-.02,.13],eye:[.11,.028,.036]},
 slim:{top:[[0,0],[.06,.05],[.2,.092],[.42,.115],[.68,.088],[.9,.05],[1,.042]],bot:[[0,0],[.05,-.04],[.2,-.095],[.42,-.125],[.68,-.088],[.9,-.048],[1,-.04]],
  d:[.5,.64,[[.56,.23],[.63,.23],[.7,.14]]],a:[.6,.84,[[.66,-.2],[.72,-.17],[.88,-.1]]],p:[.44,.5,[[.5,-.19],[.55,-.17]]],tail:[[1.24,.18],[1.17,.07],[1.12,0],[1.17,-.07],[1.24,-.18]],pec:[.29,-.03,.12],eye:[.1,.022,.042]},
 deep:{top:[[0,0],[.06,.05],[.2,.135],[.42,.2],[.68,.15],[.9,.065],[1,.052]],bot:[[0,0],[.06,-.05],[.2,-.14],[.42,-.2],[.68,-.15],[.9,-.062],[1,-.05]],
  d:[.42,.86,[[.48,.29],[.6,.27],[.8,.2],[.95,.15]]],a:[.45,.88,[[.52,-.29],[.65,-.28],[.84,-.2],[.97,-.14]]],p:[.36,.42,[[.42,-.27],[.48,-.25]]],tail:FORK,pec:[.28,-.03,.14],eye:[.1,.025,.036]},
 molly:{top:[[0,.01],[.06,.06],[.2,.12],[.42,.165],[.7,.125],[1,.09]],bot:[[0,.01],[.06,-.05],[.2,-.125],[.42,-.165],[.7,-.11],[1,-.08]],
  d:[.36,.7,[[.38,.38],[.52,.42],[.7,.36],[.82,.24]]],a:[.58,.7,[[.68,-.23],[.77,-.2]]],p:[.4,.47,[[.47,-.25],[.54,-.23]]],tail:[[1.18,.2],[1.3,.15],[1.32,0],[1.3,-.15],[1.18,-.2]],pec:[.29,-.03,.14],eye:[.11,.03,.035]},
 clown:{top:[[0,.0],[.05,.06],[.16,.13],[.38,.18],[.66,.145],[.88,.09],[1,.078]],bot:[[0,0],[.05,-.055],[.18,-.135],[.4,-.18],[.68,-.14],[.88,-.085],[1,-.072]],
  d:[.28,.86,[[.32,.24],[.44,.255],[.56,.225],[.7,.28],[.84,.25],[.93,.15]]],a:[.6,.86,[[.66,-.24],[.8,-.25],[.93,-.14]]],p:[.36,.46,[[.4,-.27],[.5,-.29],[.56,-.2]]],tail:ROUND,pec:[.31,-.03,.19],eye:[.115,.035,.034]},
 barb:{top:[[0,0],[.06,.05],[.18,.13],[.4,.21],[.66,.15],[.88,.075],[1,.062]],bot:[[0,0],[.06,-.05],[.2,-.14],[.42,-.2],[.68,-.14],[.88,-.07],[1,-.058]],
  d:[.42,.64,[[.48,.36],[.56,.34],[.7,.22]]],a:[.66,.8,[[.72,-.25],[.8,-.23],[.86,-.12]]],p:[.4,.48,[[.46,-.31],[.54,-.28]]],tail:FORK,pec:[.29,-.04,.13],eye:[.11,.03,.038]},
 angel:{top:[[0,0],[.08,.08],[.22,.2],[.45,.3],[.68,.24],[.88,.1],[1,.07]],bot:[[0,0],[.08,-.06],[.22,-.19],[.45,-.3],[.68,-.24],[.88,-.1],[1,-.065]],
  d:[.4,.86,[[.66,.72],[.92,.95],[1.0,.88],[.9,.5],[.94,.2]]],a:[.42,.88,[[.66,-.72],[.94,-1.0],[1.02,-.92],[.9,-.5],[.95,-.2]]],tail:[[1.3,.26],[1.38,.2],[1.32,0],[1.38,-.2],[1.3,-.26]],pec:[.3,-.02,.17],eye:[.12,.03,.038],threads:1},
 disc:{top:[[0,0],[.05,.09],[.18,.26],[.42,.38],[.68,.33],[.88,.16],[1,.09]],bot:[[0,0],[.06,-.08],[.2,-.25],[.44,-.37],[.7,-.32],[.88,-.15],[1,-.085]],
  d:[.22,.94,[[.3,.42],[.5,.49],[.72,.47],[.92,.34],[1.01,.18]]],a:[.42,.94,[[.5,-.45],[.7,-.46],[.92,-.33],[1.01,-.17]]],p:[.34,.42,[[.46,-.5],[.52,-.46]]],tail:[[1.2,.2],[1.27,.12],[1.26,0],[1.27,-.12],[1.2,-.2]],pec:[.3,-.02,.17],eye:[.13,.045,.036]},
 butterfly:{top:[[-.06,0],[.02,.025],[.1,.1],[.25,.28],[.48,.38],[.72,.33],[.9,.14],[1,.075]],bot:[[-.06,0],[.02,-.02],[.1,-.075],[.26,-.25],[.48,-.35],[.72,-.31],[.9,-.13],[1,-.07]],
  d:[.26,.92,[[.32,.42],[.55,.48],[.8,.46],[.97,.3],[.98,.16]]],a:[.5,.92,[[.58,-.43],[.8,-.44],[.97,-.28],[.98,-.15]]],p:[.36,.44,[[.44,-.46],[.52,-.42]]],tail:[[1.18,.17],[1.24,.08],[1.24,-.08],[1.18,-.17]],pec:[.33,-.03,.16],eye:[.17,.045,.034]},
 tang:{top:[[0,0],[.04,.07],[.14,.17],[.38,.245],[.66,.2],[.88,.085],[1,.055]],bot:[[0,0],[.05,-.06],[.16,-.165],[.4,-.24],[.68,-.19],[.88,-.08],[1,-.05]],
  d:[.2,.9,[[.26,.27],[.5,.33],[.76,.3],[.96,.17]]],a:[.42,.9,[[.5,-.3],[.74,-.29],[.96,-.16]]],p:[.32,.39,[[.4,-.31],[.46,-.27]]],tail:[[1.3,.25],[1.2,.12],[1.18,0],[1.2,-.12],[1.3,-.25]],pec:[.29,-.02,.17],eye:[.13,.075,.032]},
 puffer:{top:[[0,.02],[.04,.09],[.16,.2],[.4,.275],[.66,.19],[.86,.09],[1,.07]],bot:[[0,.02],[.04,-.05],[.16,-.24],[.38,-.36],[.62,-.27],[.82,-.09],[1,-.05]],
  d:[.72,.84,[[.82,.28],[.92,.27],[.93,.15]]],a:[.74,.84,[[.82,-.2],[.91,-.18],[.92,-.09]]],tail:[[1.16,.13],[1.24,.08],[1.24,-.07],[1.16,-.12]],pec:[.36,-.01,.18],eye:[.17,.1,.06]},
 betta:{top:[[0,0],[.06,.05],[.2,.1],[.42,.125],[.7,.105],[1,.08]],bot:[[0,0],[.06,-.045],[.2,-.1],[.42,-.125],[.7,-.1],[1,-.075]],
  d:[.5,.8,[[.58,.36],[.76,.48],[.98,.44],[1.05,.26]]],a:[.36,.96,[[.46,-.34],[.7,-.52],[.98,-.56],[1.12,-.38]]],p:[.26,.32,[[.38,-.42],[.44,-.4]]],
  tail:[[1.18,.42],[1.5,.54],[1.8,.4],[1.9,.05],[1.82,-.32],[1.52,-.52],[1.2,-.42]],pec:[.27,-.02,.14],eye:[.105,.022,.034]},
 lion:{top:[[0,0],[.05,.05],[.14,.125],[.34,.165],[.62,.13],[.86,.07],[1,.055]],bot:[[0,0],[.06,-.05],[.18,-.12],[.4,-.155],[.66,-.115],[.88,-.06],[1,-.05]],
  d:[.62,.86,[[.7,.3],[.82,.3],[.94,.15]]],a:[.64,.84,[[.74,-.26],[.84,-.25],[.92,-.12]]],tail:[[1.2,.2],[1.33,.14],[1.34,-.12],[1.2,-.19]],pec:null,eye:[.13,.05,.03],spines:1},
 mandarin:{top:[[0,0],[.05,.05],[.16,.115],[.36,.145],[.62,.115],[.86,.075],[1,.065]],bot:[[0,0],[.06,-.05],[.18,-.105],[.4,-.12],[.64,-.09],[.86,-.062],[1,-.055]],
  d:[.3,.86,[[.33,.42],[.44,.3],[.56,.32],[.78,.33],[.94,.18]]],a:[.58,.84,[[.64,-.22],[.8,-.24],[.93,-.12]]],p:[.28,.42,[[.24,-.3],[.4,-.34],[.52,-.22]]],tail:[[1.16,.2],[1.32,.18],[1.38,0],[1.32,-.17],[1.16,-.19]],pec:[.33,-.02,.22],eye:[.12,.075,.04]},
 parrot:{top:[[0,.01],[.03,.07],[.12,.15],[.34,.205],[.64,.17],[.88,.1],[1,.085]],bot:[[0,.01],[.03,-.05],[.14,-.14],[.36,-.195],[.66,-.155],[.88,-.09],[1,-.078]],
  d:[.24,.88,[[.28,.26],[.5,.285],[.78,.25],[.95,.16]]],a:[.56,.88,[[.62,-.24],[.8,-.225],[.95,-.14]]],p:[.32,.4,[[.4,-.29],[.47,-.26]]],tail:[[1.26,.22],[1.2,.1],[1.19,0],[1.2,-.1],[1.26,-.22]],pec:[.3,-.02,.17],eye:[.14,.07,.026],beak:1},
 sword:{top:[[0,.01],[.06,.05],[.2,.095],[.42,.125],[.7,.095],[1,.07]],bot:[[0,.01],[.06,-.045],[.2,-.1],[.42,-.13],[.7,-.088],[1,-.062]],
  d:[.42,.62,[[.5,.27],[.62,.28],[.7,.17]]],a:[.58,.68,[[.66,-.19],[.74,-.17]]],p:[.4,.46,[[.47,-.21],[.52,-.19]]],tail:[[1.16,.16],[1.25,.1],[1.25,-.06],[1.16,-.14]],pec:[.28,-.02,.13],eye:[.105,.025,.034],swordfin:1},
 ranchu:{top:[[0,.02],[.03,.11],[.12,.21],[.24,.235],[.46,.29],[.7,.23],[.88,.1],[1,.08]],bot:[[0,.02],[.03,-.07],[.12,-.17],[.28,-.24],[.5,-.29],[.74,-.2],[.9,-.09],[1,-.06]],
  a:[.76,.88,[[.86,-.25],[.94,-.22]]],p:[.42,.52,[[.52,-.4],[.6,-.36]]],tail:[[1.16,.3],[1.36,.3],[1.42,.12],[1.26,.02],[1.44,-.08],[1.42,-.28],[1.2,-.3]],pec:[.33,-.1,.15],eye:[.16,.05,.034],wen:1},
 angler:{top:[[0,.05],[.05,.15],[.18,.25],[.4,.28],[.66,.19],[.86,.09],[1,.075]],bot:[[0,-.1],[.05,-.17],[.18,-.27],[.42,-.29],[.66,-.19],[.86,-.085],[1,-.065]],
  d:[.62,.8,[[.7,.32],[.82,.31],[.88,.17]]],a:[.66,.82,[[.74,-.28],[.84,-.26],[.9,-.14]]],tail:[[1.18,.2],[1.32,.13],[1.32,-.12],[1.18,-.19]],pec:[.46,-.04,.16],eye:[.2,.1,.046],lure:1,jaw:1},
 arowana:{top:[[0,.045],[.06,.06],[.2,.078],[.45,.088],[.75,.08],[.92,.062],[1,.055]],bot:[[0,.045],[.04,-.01],[.1,-.06],[.28,-.105],[.55,-.115],[.8,-.08],[1,-.048]],
  d:[.74,.92,[[.82,.16],[.95,.17],[1.0,.1]]],a:[.62,.93,[[.7,-.185],[.86,-.19],[1.01,-.1]]],p:[.5,.55,[[.58,-.2],[.62,-.17]]],tail:[[1.1,.115],[1.2,.09],[1.23,0],[1.2,-.09],[1.1,-.11]],pec:[.21,-.07,.2],eye:[.085,.032,.021],barbels:1},
 moon:{top:[[0,0],[.05,.08],[.18,.24],[.42,.34],[.68,.28],[.88,.12],[1,.065]],bot:[[0,0],[.06,-.08],[.2,-.24],[.44,-.34],[.7,-.28],[.88,-.12],[1,-.06]],
  d:[.4,.92,[[.56,.6],[.72,.72],[.82,.5],[.96,.26],[1.0,.13]]],a:[.42,.92,[[.58,-.6],[.76,-.72],[.84,-.5],[.96,-.26],[1.0,-.12]]],tail:[[1.38,.3],[1.24,.12],[1.18,0],[1.24,-.12],[1.38,-.3]],pec:[.31,-.02,.17],eye:[.13,.045,.042]},
 phoenix:{top:[[0,0],[.05,.05],[.16,.11],[.36,.155],[.6,.13],[.85,.075],[1,.06]],bot:[[0,0],[.05,-.04],[.16,-.1],[.4,-.145],[.7,-.1],[.88,-.06],[1,-.055]],
  d:[.24,.84,[[.34,.38],[.44,.3],[.6,.48],[.7,.36],[.92,.46],[1.02,.22]]],a:[.56,.86,[[.7,-.28],[.86,-.36],[.98,-.18]]],p:[.36,.44,[[.52,-.34],[.6,-.3]]],
  tail:[[1.36,.3],[1.72,.5],[1.6,.24],[1.95,.18],[1.66,.02],[1.98,-.16],[1.6,-.2],[1.7,-.48],[1.34,-.3]],pec:[.27,-.05,.2],eye:[.105,.03,.027],crest:1},
 aurora:{top:[[0,0],[.06,.055],[.2,.12],[.42,.155],[.7,.12],[1,.08]],bot:[[0,0],[.06,-.05],[.2,-.12],[.42,-.155],[.7,-.11],[1,-.075]],
  d:[.28,.86,[[.42,.36],[.6,.5],[.84,.5],[1.06,.28]]],a:[.42,.94,[[.56,-.34],[.8,-.48],[1.08,-.34]]],p:[.3,.36,[[.44,-.38],[.5,-.34]]],
  tail:[[1.3,.32],[1.66,.52],[1.84,.42],[1.62,.12],[1.56,0],[1.62,-.12],[1.84,-.42],[1.66,-.52],[1.3,-.32]],pec:[.28,-.03,.17],eye:[.11,.028,.034]},
};

const BL=250,NX=560,CY=290,SW=620,SH=580; // 貼圖：體長、鼻尖 x、中線 y、尺寸
const px=u=>NX-u*BL,py=v=>CY-v*BL;

// 畫一片鰭：B 基線、E 外緣（皆單位座標），漸層＋鰭條
function paintFin(c,B,E,col,o={}){
  const n=o.rays||16,b=resample(B,n*3+1),e=resample(E,n*3+1);
  for(let i=0;i<e.length;i++){const k=1+(o.scallop==null?.012:o.scallop)*Math.cos(i/3*Math.PI*2);e[i]=[lerp(b[i][0],e[i][0],k),lerp(b[i][1],e[i][1],k)]}
  const path=()=>{c.beginPath();b.forEach((q,i)=>i?c.lineTo(px(q[0]),py(q[1])):c.moveTo(px(q[0]),py(q[1])));for(let i=e.length-1;i>=0;i--)c.lineTo(px(e[i][0]),py(e[i][1]));c.closePath()};
  const mb=b[b.length>>1];let far=e[0],fd=0;for(const q of e){const d=Math.hypot(q[0]-mb[0],q[1]-mb[1]);if(d>fd){fd=d;far=q}}
  const a=o.alpha||[.96,.62];
  const g=c.createRadialGradient(px(mb[0]),py(mb[1]),2,px(mb[0]),py(mb[1]),fd*BL);
  g.addColorStop(0,rgba(col[0],a[0]));g.addColorStop(.45,rgba(blend(col[0],col[1],.35),lerp(a[0],a[1],.4)));g.addColorStop(1,rgba(col[1],a[1]));
  c.save();path();c.fillStyle=g;c.fill();path();c.clip();
  if(o.paint)o.paint(c,b,e);
  c.lineCap='round';
  if(!o.solid)finRays(c,b,e,col,fd);else finGrain(c,b,e,col);
  if(o.edge){c.strokeStyle=o.edge;c.lineWidth=o.edgeW||9;c.lineJoin='round';c.beginPath();e.forEach((q,i)=>i?c.lineTo(px(q[0]),py(q[1])):c.moveTo(px(q[0]),py(q[1])));c.stroke()}
  c.restore();
  c.strokeStyle=rgba('#ffffff',.22);c.lineWidth=.7;c.beginPath();e.forEach((q,i)=>i?c.lineTo(px(q[0]),py(q[1])):c.moveTo(px(q[0]),py(q[1])));c.stroke();
}
function wob(c,x,y,rx,ry,R,n=11,j=.35){const p=[];for(let i=0;i<n;i++){const a=i/n*6.283,k=1-j/2+R()*j;p.push([x+Math.cos(a)*rx*k,y+Math.sin(a)*ry*k])}
  c.beginPath();for(let i=0;i<=n;i++){const a=p[i%n],b=p[(i+1)%n],mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;i?c.quadraticCurveTo(a[0],a[1],mx,my):c.moveTo(mx,my)}c.closePath()}

const PAT={ // k:{c,P(u,v)→像素,R,band,line,top,bot}
 band(k,uc,w,col,bend=0){const c=k.c;c.fillStyle=col;c.beginPath();for(let i=0;i<=16;i++){const v=1.1-i/16*2.2,q=k.P(uc-w/2+bend*(1-v*v),v);i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1])}for(let i=16;i>=0;i--){const v=1.1-i/16*2.2,q=k.P(uc+w/2+bend*(1-v*v),v);c.lineTo(q[0],q[1])}c.closePath();c.fill()},
 line(k,u0,u1,f,w,col){const c=k.c;c.strokeStyle=col;c.lineWidth=w;c.lineCap='round';c.lineJoin='round';c.beginPath();for(let i=0;i<=40;i++){const u=lerp(u0,u1,i/40),q=k.P(u,f(u));i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1])}c.stroke()},
 clown(k){for(const[u,w,b] of [[.25,.085,.035],[.55,.1,-.05],[.92,.06,0]]){PAT.band(k,u,w+.034,'#1b1210',b);PAT.band(k,u,w,'#fdfaf4',b)}},
 zebra(k){for(const v of [.62,.18,-.24,-.62])PAT.line(k,.16,1.02,()=>v,v===.62?5:8,'#24407e')},
 neon(k){const c=k.c;c.fillStyle='#e2261f';c.beginPath();for(let i=0;i<=20;i++){const q=k.P(lerp(.46,1.04,i/20),-.02);i?c.lineTo(...q):c.moveTo(...q)}for(let i=20;i>=0;i--)c.lineTo(...k.P(lerp(.46,1.04,i/20),-.85*Math.min(1,i/5)));c.fill();
   c.save();c.shadowColor='#4fe9ff';c.shadowBlur=14*HQ;PAT.line(k,.1,.9,u=>.3-.05*u,13,'#19c9f5');c.restore();PAT.line(k,.12,.86,u=>.38-.05*u,4,'#c4fbff')},
 guppy(k){const R=k.R;for(const[u,v,r,col] of [[.5,.2,11,'#ff6a2a'],[.64,-.2,13,'#2a3fb8'],[.78,.25,12,'#ff3f6a'],[.42,-.3,8,'#1d2a55'],[.88,-.1,10,'#ffb02a']]){k.c.fillStyle=col;const q=k.P(u,v);wob(k.c,q[0],q[1],r*1.3,r,R);k.c.fill()}},
 angel(k){for(const[u,w] of [[.13,.03],[.42,.07],[.74,.06],[.97,.04]])PAT.band(k,u,w,'rgba(28,26,30,.9)',-.02);const g=k.c.createLinearGradient(0,py(.3),0,py(.1));g.addColorStop(0,'rgba(214,160,40,.5)');g.addColorStop(1,'rgba(214,160,40,0)');k.c.fillStyle=g;k.c.fillRect(0,0,SW,SH)},
 tang(k){const c=k.c;c.fillStyle='#0a1236';c.beginPath();const T=[[.12,.62],[.3,.84],[.6,.88],[.86,.8],[1.02,.5],[.9,.1],[.74,-.12],[.5,-.05],[.36,.12],[.46,.34],[.66,.3],[.72,.46],[.5,.58],[.3,.46]];spline(T.concat([T[0]]),8).forEach((q,i)=>{const z=k.P(q[0],q[1]);i?c.lineTo(...z):c.moveTo(...z)});c.fill();
   c.fillStyle='#ffd21f';c.beginPath();c.moveTo(...k.P(.84,0));c.lineTo(...k.P(1.04,.9));c.lineTo(...k.P(1.04,-.9));c.fill()},
 discus(k){for(let i=0;i<9;i++){const v0=.92-i*.23;PAT.line(k,.12,1,u=>v0+Math.sin(u*17+i*1.9)*.055+(u-.5)*(v0>0?-.05:.05),6.5,i%2?'rgba(70,214,226,.92)':'rgba(40,150,205,.85)')}for(const u of [.14,.34,.52,.7,.88])PAT.band(k,u,.035,'rgba(90,20,10,.18)')},
 rainbow(k){const g=k.c.createLinearGradient(px(.2),0,px(.95),0);g.addColorStop(0,'rgba(40,120,230,.55)');g.addColorStop(.4,'rgba(60,210,200,.35)');g.addColorStop(.62,'rgba(255,190,60,.6)');g.addColorStop(1,'rgba(255,70,50,.9)');k.c.fillStyle=g;k.c.fillRect(0,0,SW,SH);for(const v of [.4,.1,-.2,-.5])PAT.line(k,.3,.96,()=>v,3.5,'rgba(255,240,180,.4)')},
 butterfly(k){for(let i=0;i<7;i++)PAT.line(k,.3+i*.02,.86,u=>.9-i*.24-(u-.3)*.25,2.6,'rgba(214,120,10,.5)');PAT.band(k,.17,.085,'#191418',-.02);PAT.band(k,.93,.05,'#191418');k.c.fillStyle='#191418';const q=k.P(.72,.5);k.c.beginPath();k.c.arc(q[0],q[1],20,0,7);k.c.fill();k.c.strokeStyle='#fff';k.c.lineWidth=4;k.c.stroke()},
 barb(k){for(const[u,w] of [[.12,.055],[.38,.08],[.68,.075],[.95,.05]])PAT.band(k,u,w,'rgba(18,22,24,.93)',.012)},
 puffer(k){const c=k.c,R=k.R;for(let i=0;i<46;i++){const u=.12+R()*.84,v=.95-R()*1.0,q=k.P(u,v);c.fillStyle=`rgba(62,48,10,${.5+R()*.4})`;wob(c,q[0],q[1],5+R()*7,4+R()*6,R);c.fill()}c.strokeStyle='rgba(120,100,60,.35)';c.lineWidth=2;for(let i=0;i<60;i++){const q=k.P(.2+R()*.6,-.95+R()*.8);c.beginPath();c.moveTo(q[0],q[1]);c.lineTo(q[0]-6,q[1]+2);c.stroke()}},
 lion(k){for(let i=0;i<15;i++){const u=.07+i*.066;PAT.band(k,u,i%2?.016:.03,i%2?'rgba(255,240,222,.75)':'rgba(255,236,214,.95)',.018)}},
 mandarin(k){const cols=['#ff8a1f','#ff7a10'];for(let i=0;i<7;i++){const v0=.9-i*.3;PAT.line(k,.1,1,u=>v0+Math.sin(u*23+i*2.3)*.16,13,'#0d2f8f');PAT.line(k,.1,1,u=>v0+Math.sin(u*23+i*2.3)*.16,8,cols[i%2])}for(let i=0;i<6;i++){const q=k.P(.08+i*.045,-.55+.1*Math.sin(i*2));k.c.fillStyle='#ffe14a';k.c.beginPath();k.c.arc(q[0],q[1],4,0,7);k.c.fill()}},
 parrot(k){const c=k.c,g=c.createLinearGradient(px(0),0,px(.3),0);g.addColorStop(0,'rgba(255,150,120,.95)');g.addColorStop(1,'rgba(255,120,150,0)');c.fillStyle=g;c.fillRect(0,0,SW,SH);PAT.line(k,.02,.24,u=>.55-u*1.2,6,'rgba(30,140,200,.9)');PAT.line(k,.03,.24,u=>-.2-u*.6,6,'rgba(30,140,200,.8)');const h=c.createLinearGradient(0,py(-.2),0,py(-.05));h.addColorStop(0,'rgba(255,220,90,.6)');h.addColorStop(1,'rgba(255,220,90,0)');c.fillStyle=h;c.fillRect(0,0,SW,SH)},
 sword(k){PAT.line(k,.16,1.02,()=>.05,7,'#7a100c');PAT.line(k,.16,1.02,()=>.24,4,'#ffd05a')},
 koi(k){const c=k.c;c.save();c.filter=blurQ(1.6);for(const[u,v,rx,ry] of [[.1,.5,30,20],[.36,.55,46,30],[.52,.3,30,24],[.78,.4,36,24]]){const q=k.P(u,v);const g=c.createRadialGradient(q[0],q[1],4,q[0],q[1],rx);g.addColorStop(0,'#e8351a');g.addColorStop(1,'#d8260f');c.fillStyle=g;wob(c,q[0],q[1],rx,ry,k.R,13,.5);c.fill()}for(const[u,v,r] of [[.24,.7,9],[.62,.62,11],[.68,-.1,7],[.9,.5,8]]){const q=k.P(u,v);c.fillStyle='#1d1b22';wob(c,q[0],q[1],r*1.4,r,k.R,9,.6);c.fill()}c.restore()},
 ranchu(k){const c=k.c;c.save();c.filter=blurQ(3);c.fillStyle='rgba(255,250,240,.96)';for(const[u,v,rx,ry] of [[.42,-.5,46,40],[.7,.1,34,40],[.52,.55,22,20]]){const q=k.P(u,v);wob(c,q[0],q[1],rx,ry,k.R,11,.5);c.fill()}c.restore()},
 angler(k){const c=k.c,R=k.R;for(let i=0;i<70;i++){const q=k.P(.1+R()*.9,R()*2-1);c.fillStyle=R()<.5?'rgba(10,6,30,.35)':'rgba(170,150,230,.2)';c.beginPath();c.arc(q[0],q[1],2+R()*5,0,7);c.fill()}c.save();c.shadowColor='#6ff5ff';c.shadowBlur=14*HQ;c.fillStyle='#a8fbff';for(let i=0;i<7;i++){const q=k.P(.42+i*.09,-.12+Math.sin(i)*.06);c.beginPath();c.arc(q[0],q[1],4,0,7);c.fill()}c.restore()},
 arowana(k){const g=k.c.createLinearGradient(px(.0),0,px(.26),0);g.addColorStop(0,'rgba(190,40,14,.55)');g.addColorStop(1,'rgba(190,40,14,0)');k.c.fillStyle=g;k.c.fillRect(0,0,SW,SH)},
 moon(k){const c=k.c,q=k.P(.6,.1);c.save();c.shadowColor='#fff';c.shadowBlur=20*HQ;c.fillStyle='rgba(255,247,200,.95)';c.beginPath();c.arc(q[0],q[1],30,.6,5.7);c.arc(q[0]+15,q[1],24,5.2,1.1,true);c.fill();c.restore();PAT.band(k,.14,.04,'rgba(60,80,140,.55)');PAT.band(k,.27,.025,'rgba(60,80,140,.35)',-.02);for(let i=0;i<22;i++){const z=k.P(.3+k.R()*.6,k.R()*1.8-.9);c.fillStyle='rgba(255,255,255,.8)';c.beginPath();c.arc(z[0],z[1],1+k.R()*2,0,7);c.fill()}},
 phoenix(k){for(let i=0;i<4;i++)PAT.line(k,.3,1.02,u=>.6-i*.4+Math.sin(u*14+i)*.1,5,'rgba(255,226,90,.75)')},
 aurora(k){const c=k.c,g=c.createLinearGradient(px(0),0,px(1),0);g.addColorStop(0,'rgba(120,60,240,.7)');g.addColorStop(.45,'rgba(60,150,255,.45)');g.addColorStop(1,'rgba(60,255,190,.8)');c.fillStyle=g;c.fillRect(0,0,SW,SH);for(let i=0;i<26;i++){const q=k.P(.2+k.R()*.75,k.R()*1.8-.9);c.fillStyle='rgba(225,255,250,.85)';c.beginPath();c.arc(q[0],q[1],1.4+k.R()*2.6,0,7);c.fill()}},
};

function buildFish(sp){
  if(CUSTOM[sp.art.t])return CUSTOM[sp.art.t](sp);
  const A=sp.art,T=SHAPE[A.t],cv=artCv(SW,SH),R=rng(sp.id.length*97+sp.len*31+7),hk=A.h||1;
  let c=cv.getContext('2d');
  const u0=T.top[0][0],top0=heightFn(T.top.map(q=>[q[0],q[1]*hk])),bot0=heightFn(T.bot.map(q=>[q[0],q[1]*hk]));
  // 吻部收圓，不要像鉛筆尖
  const nr=u0===0&&!T.jaw&&!T.beak?.075:0,round=f=>u=>{if(!nr||u>=nr)return f(u);const a=f(nr),z=f(0),e=Math.sqrt(Math.max(0,1-Math.pow(1-Math.max(0,u)/nr,2)));return lerp(f(u),z+(a-z)*e,.62)},top=round(top0),bot=round(bot0);
  const base=(a,b,up)=>{const o=[];for(let i=0;i<=12;i++){const u=lerp(a,b,i/12),h=up?top(u):bot(u);o.push([u,h*(up?.86:.86)])}return o};
  const f=A.f,edge=A.edge,P=(u,v)=>{const t=top(u),b=bot(u),m=(t+b)/2;return[px(u),py(v>=0?m+(t-m)*v:m+(m-b)*v)]};
  const lionPaint=(cc,b,e)=>{if(A.pat!=='lion')return;for(let k=.2;k<1;k+=.22){cc.strokeStyle='rgba(110,24,12,.75)';cc.lineWidth=7;cc.beginPath();b.forEach((q,i)=>{const x=px(lerp(q[0],e[i][0],k)),y=py(lerp(q[1],e[i][1],k));i?cc.lineTo(x,y):cc.moveTo(x,y)});cc.stroke()}};
  const spotPaint=(cc,b,e)=>{if(A.pat==='guppy'){for(let i=0;i<34;i++){const j=R()*(b.length-1)|0,t=.25+R()*.7;cc.fillStyle=['#1d2a66','#ffd84a','#e02a5a','#2a7ad8'][i%4];cc.beginPath();cc.arc(px(lerp(b[j][0],e[j][0],t)),py(lerp(b[j][1],e[j][1],t)),3+R()*6,0,7);cc.fill()}}
    else if(A.pat==='mandarin'){for(let i=0;i<b.length;i+=5){cc.strokeStyle='#ff9a2a';cc.lineWidth=5;cc.beginPath();cc.moveTo(px(b[i][0]),py(b[i][1]));cc.lineTo(px(lerp(b[i][0],e[i][0],.85)),py(lerp(b[i][1],e[i][1],.85)));cc.stroke()}}else lionPaint(cc,b,e)};
  const opt={edge,edgeW:A.pat==='mandarin'?6:9,paint:spotPaint,solid:A.solid,...(A.solid?{alpha:[1,1],scallop:0}:{})};
  // 尾鰭
  if(T.tail){const tb=[];for(let i=0;i<=8;i++)tb.push([.9,lerp(top(.9)*.8,bot(.9)*.8,i/8)]);const big=T.tail.length>5;paintFin(c,tb,spline(T.tail,10),A.tailc||f,{...opt,rays:big?26:18,alpha:A.solid?[1,1]:big?[.97,.6]:[.97,.75]});
    if(A.pat==='tang'){c.strokeStyle='#0a1236';c.lineWidth=9;c.lineCap='round';for(const s of [1,-1]){c.beginPath();c.moveTo(px(.97),py(.05*s));c.quadraticCurveTo(px(1.14),py(.13*s),px(1.27),py(.23*s));c.stroke()}}}
  if(T.swordfin){const g=c.createLinearGradient(px(1),0,px(1.75),0);g.addColorStop(0,'#ffd23a');g.addColorStop(1,'#7be04a');c.fillStyle=g;c.beginPath();c.moveTo(px(.98),py(-.03));c.quadraticCurveTo(px(1.3),py(-.12),px(1.78),py(-.13));c.quadraticCurveTo(px(1.3),py(-.17),px(.98),py(-.065));c.fill();c.strokeStyle='#15120f';c.lineWidth=3;c.stroke()}
  // 背鰭/臀鰭/腹鰭
  if(T.d)paintFin(c,base(T.d[0],T.d[1],1),spline(T.d[2].map(q=>[q[0],q[1]*hk]),10),f,{...opt,rays:Math.max(9,Math.round((T.d[1]-T.d[0])*34))});
  if(T.a)paintFin(c,base(T.a[0],T.a[1],0),spline(T.a[2].map(q=>[q[0],q[1]*hk]),10),f,{...opt,rays:Math.max(7,Math.round((T.a[1]-T.a[0])*30))});
  if(T.p)paintFin(c,base(T.p[0],T.p[1],0),spline(T.p[2].map(q=>[q[0],q[1]*hk]),10),f,{...opt,rays:7});
  for(const m of T.more||[])paintFin(c,base(m[0],m[1],m[2]),spline(m[3],10),f,{...opt,rays:7});
  if(T.threads){c.strokeStyle=f[0];c.lineWidth=3.5;c.lineCap='round';for(const d of [0,.05]){c.beginPath();c.moveTo(px(.32+d),py(-.24));c.bezierCurveTo(px(.36+d),py(-.5),px(.55+d),py(-.7),px(.78+d*2),py(-.86));c.stroke()}}
  if(T.spines){for(let i=0;i<12;i++){const u=.16+i*.04,x=px(u),y=py(top(u)*.8),l=(.36-.012*Math.abs(i-4))*BL,a=-Math.PI/2-.12-i*.045,x2=x+Math.cos(a)*l,y2=y+Math.sin(a)*l;
      c.fillStyle='rgba(190,80,50,.42)';c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.quadraticCurveTo(x-9,y-l*.4,x-12,y);c.fill();
      for(let s=0;s<9;s++){c.strokeStyle=s%2?'#fbe9d6':'#7a2010';c.lineWidth=5-s*.4;c.beginPath();c.moveTo(lerp(x,x2,s/9),lerp(y,y2,s/9));c.lineTo(lerp(x,x2,(s+1)/9),lerp(y,y2,(s+1)/9));c.stroke()}}}
  if(T.crest)for(let i=0;i<4;i++){c.fillStyle=['#ffd84a','#ff8a2a','#ffc23a','#ff5a20'][i];c.beginPath();const u=.1+i*.035;c.moveTo(px(u),py(top(u)*.8));c.quadraticCurveTo(px(u+.06),py(.3-i*.01),px(u+.24),py(.36-i*.035));c.quadraticCurveTo(px(u+.13),py(.2),px(u+.05),py(top(u+.05)*.8));c.fill()}
  // 身體畫在另一層，尾柄淡出後再疊到鰭上，才不會有硬邊
  const finLayer=c,bodyCv=artCv(SW,SH);c=bodyCv.getContext('2d');
  const O=[];for(let i=0;i<=80;i++){const u=lerp(u0,1.015,Math.pow(i/80,2.4));O.push([px(u),py(top(u))])}for(let i=80;i>=0;i--){const u=lerp(u0,1.015,Math.pow(i/80,2.4));O.push([px(u),py(bot(u))])}
  const body=()=>{c.beginPath();O.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]));c.closePath()};
  c.save();body();c.clip();
  const cols=(fn)=>{for(let x=px(1.04)|0;x<=px(u0)+2;x+=.5){const u=(NX-x)/BL,t=py(top(u))-1,b=py(bot(u))+1;if(b-t<.5)continue;const g=c.createLinearGradient(0,t,0,b);fn(g,u);c.fillStyle=g;c.fillRect(x,t,.6,b-t)}};
  const C=A.c;cols(g=>{g.addColorStop(0,C[0]);g.addColorStop(.2,blend(C[0],C[1],.6));g.addColorStop(.42,C[1]);g.addColorStop(.74,blend(C[1],C[2],.7));g.addColorStop(1,C[2])});
  if(A.pat&&PAT[A.pat])PAT[A.pat]({c,P,R});
  // 鱗片：每片一道暗邊、一點亮面，往頭部淡出
  const skin=hdSkin(bodyCv,{top,bot,A,T,u0,R});
  // 體積感：上緣受光、腹部陰影
  cols(g=>{g.addColorStop(0,'rgba(255,255,255,.14)');g.addColorStop(.08,'rgba(255,255,255,.02)');g.addColorStop(.6,'rgba(0,0,0,0)');g.addColorStop(.9,'rgba(10,20,50,.12)');g.addColorStop(1,'rgba(10,20,50,.24)')});
  c.save();c.filter=blurQ(7);c.strokeStyle='rgba(255,255,255,.16)';c.lineWidth=11;c.lineCap='round';c.beginPath();for(let i=0;i<=24;i++){const q=P(lerp(.13,.84,i/24),.56);i?c.lineTo(...q):c.moveTo(...q)}c.stroke();c.restore();
  // 尾柄、頭部明暗
  let hg=c.createLinearGradient(px(1.02),0,px(.8),0);hg.addColorStop(0,'rgba(0,0,30,.22)');hg.addColorStop(1,'rgba(0,0,30,0)');c.fillStyle=hg;c.fillRect(0,0,SW,SH);
  // 側線
  PAT.line({c,P},.26,.96,u=>.12-.1*Math.sin(u*3),1.4,'rgba(0,0,0,.2)');
  // 鰓蓋
  const gu=T.jaw?.4:.245;if(!T.nogill){c.save();c.filter=blurQ(1.4);c.strokeStyle='rgba(20,5,20,.36)';c.lineWidth=4;c.beginPath();for(let i=0;i<=14;i++){const v=.62-i/14*1.3,q=P(gu+.045*(1-Math.pow((v+.03)/.65,2)),v);i?c.lineTo(...q):c.moveTo(...q)}c.stroke();
  c.strokeStyle='rgba(255,255,255,.3)';c.lineWidth=3;c.beginPath();for(let i=0;i<=14;i++){const v=.5-i/14*1.1,q=P(gu-.022+.045*(1-Math.pow((v+.03)/.65,2)),v);i?c.lineTo(...q):c.moveTo(...q)}c.stroke();c.restore()}
  if(T.lips){c.fillStyle=T.lips;c.beginPath();c.ellipse(px(.01),py((top(.02)+bot(.02))/2),15,17,0,0,7);c.fill()}
  if(T.wen){for(let i=0;i<34;i++){const u=.03+R()*.2,v=.98-R()*1.25,q=P(u,v),r=9+R()*7,g=c.createRadialGradient(q[0]+2,q[1]-4,1,q[0],q[1],r);g.addColorStop(0,'#ff9a6a');g.addColorStop(.7,'#ee4a24');g.addColorStop(1,'rgba(190,40,20,.75)');c.fillStyle=g;c.beginPath();c.arc(q[0],q[1],r,0,7);c.fill()}}
  // 嘴
  if(T.jaw){c.fillStyle='#0a0618';c.beginPath();c.moveTo(px(-.01),py(.03));c.quadraticCurveTo(px(.12),py(.02),px(.27),py(-.07));c.quadraticCurveTo(px(.14),py(-.16),px(.0),py(-.12));c.fill();c.fillStyle='#f3f7ff';for(let i=0;i<7;i++){const x=px(.02+i*.033);c.beginPath();c.moveTo(x-4,py(.02-i*.008));c.lineTo(x+4,py(.022-i*.008));c.lineTo(x,py(-.035-i*.008));c.fill();c.beginPath();c.moveTo(x-4,py(-.125));c.lineTo(x+4,py(-.125));c.lineTo(x,py(-.08));c.fill()}}
  else if(T.beak){c.fillStyle='#f7efd9';c.beginPath();c.moveTo(px(-.01),py(.045));c.quadraticCurveTo(px(.055),py(.04),px(.05),py(.008));c.quadraticCurveTo(px(.055),py(-.03),px(-.005),py(-.03));c.fill();c.strokeStyle='rgba(60,30,40,.6)';c.lineWidth=2;c.beginPath();c.moveTo(px(-.01),py(.008));c.lineTo(px(.05),py(.006));c.stroke()}
  else if(!T.nomouth){const my=(top(u0+.02)+bot(u0+.02))/2-.004;c.strokeStyle='rgba(40,10,20,.62)';c.lineWidth=3;c.lineCap='round';c.beginPath();c.moveTo(px(u0-.005),py(my));c.quadraticCurveTo(px(u0+.034),py(my-.03),px(u0+.072),py(my-.008));c.stroke()}
  c.restore();
  c.strokeStyle=rgba(blend(C[0],'#0a1020',.45),.55);c.lineWidth=1.8;body();c.stroke();
  // 眼睛
  const[eu,ev,er0]=T.eye,er=er0*BL*1.12,ex=px(eu),ey=py(ev),ir=A.iris||'#e8c04a';
  hdEye(c,ex,ey,er,ir);let g;
  // 鬚、燈
  if(A.barb||T.barbels){c.strokeStyle=C[1];c.lineWidth=3;c.lineCap='round';for(const d of T.barbels?[.02,.0]:[.035]){c.beginPath();c.moveTo(px(d),py(T.barbels?.02:-.02));c.quadraticCurveTo(px(d-.06),py(T.barbels?.05:-.05),px(d-(T.barbels?.16:.02)),py(T.barbels?.1-d*3:-.075));c.stroke()}}
  if(T.lure){c.strokeStyle='#4a3d84';c.lineWidth=5;c.lineCap='round';c.beginPath();c.moveTo(px(.2),py(.24));c.bezierCurveTo(px(.18),py(.5),px(-.02),py(.52),px(-.08),py(.34));c.stroke();const q=[px(-.08),py(.3)];g=c.createRadialGradient(q[0],q[1],2,q[0],q[1],46);g.addColorStop(0,'rgba(240,255,220,1)');g.addColorStop(.25,'rgba(140,250,255,.8)');g.addColorStop(1,'rgba(90,240,255,0)');c.fillStyle=g;c.beginPath();c.arc(q[0],q[1],46,0,7);c.fill()}
  c.save();c.globalCompositeOperation='destination-out';g=c.createLinearGradient(px(1.02),0,px(.9),0);g.addColorStop(0,'rgba(0,0,0,1)');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(0,0,px(.9),SH);c.restore();
  finLayer.drawImage(bodyCv,0,0,SW,SH);finLayer.canvas.eyes=bodyCv.eyes;c=finLayer;
  if(T.extra)T.extra(c,A);
  if(T.eyeTop)hdEye(c,ex,ey,er,ir); // 長嘴蓋住眼睛的魚，眼睛再畫一次
  // 胸鰭另存，才能單獨拍動
  let pec=null;
  if(T.pec){const l=T.pec[2]*BL,pc=artCv(l*1.4+8,l*1.4+8),pcx=pc.getContext('2d');pcx.translate(-NX+l*1.4,-CY+l*.7);const k=T.pec[2];paintFin(pcx,[[.0,.03*k/.15],[.0,-.03*k/.15]],spline([[k*.85,.3*k],[k*1.15,.08*k],[k*1.1,-.3*k],[k*.7,-.45*k]],8),f,{rays:9,alpha:A.solid?[1,1]:[.95,.5],solid:A.solid,edge,edgeW:7,...(A.solid?{scallop:0}:{})});pec={cv:pc,l}}
  if(T.spines){const l=.42;paintFin(c,[[.27,.02],[.31,-.08]],spline([[.6,.26],[.76,.1],[.78,-.12],[.66,-.32],[.46,-.38]],10),f,{rays:12,scallop:.09,alpha:[.92,.6],paint:lionPaint})}
  // 實際範圍，縮圖置中用
  // 嘴巴：[嘴尖 x, y, 長度, 下彎]，表情用
  const mouth=T.beak?[px(-.01),py(.008),.06*BL,.004*BL]:T.jaw||T.nomouth?null:[px(u0-.005),py((top(u0+.02)+bot(u0+.02))/2-.004),.077*BL,.03*BL];
  return{cv,pec,T,mouth,hf:bodyDepth(A,T,top,bot,u0),bbox:bboxOf(cv),nm:fishNormals(cv,bodyCv,skin,{top,bot,u0,T,A,eye:[ex,ey,er]}),pecNm:pec&&flatNormals(pec.cv,.0)};
}
function bboxOf(cv){const s=HQ*3,w=Math.floor(cv.width/s),h=Math.floor(cv.height/s),t=mkCanvas(w,h),x=t.getContext('2d',{willReadFrequently:true});x.drawImage(cv,0,0,w,h);const d=x.getImageData(0,0,w,h).data;let a=1e9,b=0,c0=1e9,e=0;for(let j=0;j<h;j++)for(let i=0;i<w;i++)if(d[(j*w+i)*4+3]>6){a=Math.min(a,i);b=Math.max(b,i);c0=Math.min(c0,j);e=Math.max(e,j)}const k=3;return[Math.max(0,a*k-3),Math.max(0,c0*k-3),Math.min(cv.uw||1e9,(b+1)*k+3),Math.min(cv.uh||1e9,(e+1)*k+3)]}
function artOf(sp){return sp._a||(sp._a=sp.kind==='turtle'?buildTurtle(sp):buildFish(sp))}

const lin2=(c,y0,y1,col)=>{const g=c.createLinearGradient(0,y0,0,y1);g.addColorStop(0,mix(col,.2));g.addColorStop(1,mix(col,-.35));return g};
// ================= 烏龜 =================
const TL=230; // 殼長
function buildTurtle(sp){
  const A=sp.art,R=rng(sp.len*53+sp.id.length),dome=(A.sea?.3:.4)*(A.dome||1),HT=dome*TL,w=TL+60,h=HT+110;
  const up=A.pat==='gem'?78:34,cv=artCv(w,h+up-34),c=cv.getContext('2d'),ox=30,rim=HT+up,eT=A.round||1.4; // 殼左緣 x、殼緣 y
  // (s 前後 0..1, e 仰角 0..1) → 像素；s=1 為頭側
  const Q=(s,e)=>{const th=Math.min(1.57,e*eT);return[ox+TL/2+(s-.5)*TL*Math.pow(Math.cos(th),.78),rim-Math.sin(th)*HT*(A.sea?1-.12*(1-s):1)]};
  const poly=(pts,sub=5)=>{c.beginPath();let st=true;for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];for(let k=0;k<sub;k++){const q=Q(lerp(a[0],b[0],k/sub),lerp(a[1],b[1],k/sub));st?c.moveTo(...q):c.lineTo(...q);st=false}}c.closePath()};
  // 腹甲
  let g=c.createLinearGradient(0,rim-4,0,rim+26);g.addColorStop(0,'#e9d79a');g.addColorStop(1,'#a88c4e');c.fillStyle=sp.id==='t_dragon'?'#c9a53a':g;c.beginPath();c.ellipse(ox+TL/2,rim+2,TL*.44,22,0,0,7);c.fill();
  if(A.pat==='spike')for(let i=0;i<5;i++){const s=.14+i*.18,q=Q(s,.8);c.fillStyle='#3a3522';c.beginPath();c.moveTo(q[0]-19,q[1]+12);c.quadraticCurveTo(q[0]-12,q[1]-28,q[0]-17,q[1]-34);c.quadraticCurveTo(q[0]+6,q[1]-20,q[0]+21,q[1]+12);c.fill()}
  if(A.pat==='dragon')for(let i=0;i<6;i++){const s=.1+i*.155,q=Q(s,.86);g=c.createLinearGradient(0,q[1]-34,0,q[1]+8);g.addColorStop(0,'#fff0a0');g.addColorStop(1,'#d8952a');c.fillStyle=g;c.beginPath();c.moveTo(q[0]-13,q[1]+12);c.quadraticCurveTo(q[0]-14,q[1]-18,q[0]-20,q[1]-32);c.quadraticCurveTo(q[0]+8,q[1]-18,q[0]+15,q[1]+12);c.fill()}
  if(A.pat==='gem')for(const[s0,l,w2,a] of [[.2,34,10,-.35],[.34,54,14,-.16],[.5,70,17,.02],[.66,50,14,.2],[.8,32,10,.36]]){const q=Q(s0,.84);c.save();c.translate(q[0],q[1]+14);c.rotate(a);for(const[x0,x1,col] of [[-w2,-w2*.2,'#2f7cd8'],[-w2*.2,w2*.45,'#a8e2fa'],[w2*.45,w2,'#7c62e0']]){c.fillStyle=col;c.beginPath();c.moveTo(x0,0);c.lineTo(x0*.95,-l*.72);c.lineTo(0,-l);c.lineTo(x1*.95,-l*.72);c.lineTo(x1,0);c.fill()}c.strokeStyle='rgba(255,255,255,.85)';c.lineWidth=1.5;c.beginPath();c.moveTo(-w2,0);c.lineTo(-w2*.95,-l*.72);c.lineTo(0,-l);c.lineTo(w2*.95,-l*.72);c.lineTo(w2,0);c.stroke();c.restore()}
  // 殼底
  const sil=()=>{c.beginPath();for(let i=0;i<=30;i++){const q=Q(0,i/30);i?c.lineTo(...q):c.moveTo(...q)}for(let i=30;i>=0;i--)c.lineTo(...Q(1,i/30));c.quadraticCurveTo(ox+TL/2,rim+18,...Q(0,0));c.closePath()};
  c.fillStyle=A.seam;sil();c.fill();c.save();sil();c.clip();
  const plate=(s0,s1,e0,e1,shape,i)=>{const m=.007,sm=(s0+s1)/2,em=(e0+e1)/2;let pts=shape==='hex'?[[s0+m,em],[lerp(s0,s1,.05),e0+m],[lerp(s0,s1,.95),e0+m],[s1-m,em],[lerp(s0,s1,.95),e1-m],[lerp(s0,s1,.05),e1-m]]:[[s0+m,e0+m],[s1-m,e0+m],[s1-m,e1-m],[s0+m,e1-m]];
    if(A.pat==='hawk'&&shape!=='rim')pts=[[s0-.035,em],[s0+.02,e0+m],[s1-m,e0+m],[s1-m,e1-m],[s0+.02,e1-m]];
    const q=Q(sm,em),r=TL*(s1-s0)*.75,base=blend(A.shell,'#000000',R()*.12);
    c.save();poly(pts);c.clip();const gg=c.createRadialGradient(q[0],q[1]-4,2,q[0],q[1],r);gg.addColorStop(0,mix(base,.3));gg.addColorStop(.55,base);gg.addColorStop(1,mix(base,-.4));c.fillStyle=gg;c.fillRect(0,0,w,h);
    if(A.pat==='gem'){const N=6,cs=['#a8e4fa','#4fb4ee','#2f7cd8','#7c62e0','#3f9ae6','#d884d8'];for(let a=0;a<N;a++){const a0=a/N*6.283+.3,a1=(a+1)/N*6.283+.3;c.fillStyle=rgba(cs[(a+i)%6],.85);c.beginPath();c.moveTo(q[0]+4,q[1]-4);c.lineTo(q[0]+Math.cos(a0)*r*1.6,q[1]+Math.sin(a0)*r*1.6);c.lineTo(q[0]+Math.cos(a1)*r*1.6,q[1]+Math.sin(a1)*r*1.6);c.fill();c.strokeStyle='rgba(255,255,255,.6)';c.lineWidth=1.2;c.stroke()}c.fillStyle='rgba(225,248,255,.45)';c.beginPath();for(let a=0;a<6;a++)c.lineTo(q[0]+4+Math.cos(a*1.047+.3)*r*.28,q[1]-4+Math.sin(a*1.047+.3)*r*.24);c.fill()}
    else if(A.pat==='razor'){c.lineCap='round';for(let k=0;k<11;k++){const x=q[0]+(k-5)*r*.17;c.strokeStyle=rgba(A.mark,.5+R()*.35);c.lineWidth=2+R()*2;c.beginPath();c.moveTo(q[0]+(k-5)*r*.05,q[1]-r*.7);c.quadraticCurveTo(x,q[1],x+r*(k-5)*.09,q[1]+r*.8);c.stroke()}}
    else if(A.pat==='redfoot'){const g2=c.createRadialGradient(q[0],q[1],1,q[0],q[1],r*.55);g2.addColorStop(0,'#ffd06a');g2.addColorStop(.45,'rgba(232,150,50,.9)');g2.addColorStop(1,'rgba(120,60,20,0)');c.fillStyle=g2;c.fillRect(0,0,w,h);for(let k=5;k>1;k--){c.strokeStyle='rgba(0,0,0,.3)';c.lineWidth=2;c.beginPath();for(let a=0;a<=6;a++)c.lineTo(q[0]+Math.cos(a*1.047)*r*.19*k,q[1]+Math.sin(a*1.047)*r*.15*k);c.stroke()}}
    else if(A.pat==='candy'){const cs=['#ff6a8c','#ffa04a','#ffdc4a','#6adc84','#4ac0ff','#9a7cff','#ff8ad4'],z=cs[(i+(shape==='rim'?3:s0>.5?2:0))%7],g2=c.createRadialGradient(q[0]+3,q[1]-5,1,q[0],q[1],r);g2.addColorStop(0,mix(z,.3));g2.addColorStop(.6,z);g2.addColorStop(1,mix(z,-.3));c.fillStyle=g2;c.fillRect(0,0,w,h);if(shape!=='rim'){c.strokeStyle='rgba(255,255,255,.8)';c.lineWidth=4;c.lineCap='round';c.beginPath();for(let a=0;a<30;a++){const an=a*.42,l=r*.028*a*.62;c.lineTo(q[0]+Math.cos(an)*l,q[1]+Math.sin(an)*l*.85)}c.stroke()}}
    else if(A.pat==='giant'){for(let k=6;k>0;k--){c.strokeStyle=k%2?'rgba(20,18,14,.34)':'rgba(240,235,220,.2)';c.lineWidth=2.6;c.beginPath();for(let a=0;a<=6;a++)c.lineTo(q[0]+Math.cos(a*1.047)*r*.17*k,q[1]+Math.sin(a*1.047)*r*.14*k);c.stroke()}}
    else if(A.pat==='star'||A.pat==='ray'||A.pat==='hawk'){const N=A.pat==='star'?(shape==='rim'?4:9):13;for(let a=0;a<N;a++){const an=a/N*6.283+R()*.25,l=r*1.3,wd=A.pat==='star'?.09:.05+R()*.05;c.fillStyle=A.pat==='star'?A.mark:rgba(A.pat==='hawk'?(a%2?'#f4c060':'#3a1606'):(a%2?'#d8c878':'#2c2810'),.62);c.beginPath();c.moveTo(q[0],q[1]);c.lineTo(q[0]+Math.cos(an-wd)*l,q[1]+Math.sin(an-wd)*l);c.lineTo(q[0]+Math.cos(an+wd)*l,q[1]+Math.sin(an+wd)*l);c.fill()}if(A.pat==='star'){c.fillStyle=A.mark;c.beginPath();c.arc(q[0],q[1],5,0,7);c.fill()}}
    else{c.strokeStyle='rgba(0,0,0,.16)';c.lineWidth=1.4;for(let k=1;k<4;k++){c.beginPath();c.ellipse(q[0],q[1],r*.22*k,r*.15*k,0,0,7);c.stroke()}
      if(A.pat==='slider'){c.strokeStyle=rgba(A.mark,.8);c.lineWidth=3;for(let k=-1;k<=1;k++){c.beginPath();c.moveTo(q[0]+k*9-4,q[1]-r);c.quadraticCurveTo(q[0]+k*13+8,q[1],q[0]+k*8,q[1]+r);c.stroke()}}
      if(A.pat==='map'){c.strokeStyle=rgba(A.mark,.75);c.lineWidth=2.4;for(let k=0;k<4;k++){c.beginPath();for(let a=0;a<=14;a++){const an=a/14*6.283,l=r*(.16+k*.2)*(1+.28*Math.sin(an*3+k*2+i));c.lineTo(q[0]+Math.cos(an)*l,q[1]+Math.sin(an)*l*.8)}c.stroke()}}
      if(A.pat==='box'){for(let a=0;a<8;a++){const an=a/8*6.283+R()*.5;c.fillStyle=rgba(A.mark,.92);wob(c,q[0]+Math.cos(an)*r*.42,q[1]+Math.sin(an)*r*.42,r*(.1+R()*.12),r*(.07+R()*.09),R,8,.5);c.fill()}}
      if(A.pat==='dragon'){c.strokeStyle=rgba('#7ff5dc',.5);c.lineWidth=2;c.beginPath();c.arc(q[0],q[1],r*.24,.5,5.2);c.stroke()}}
    c.restore()};
  for(let i=0;i<11;i++)plate(i/11,(i+1)/11,0,.2,'rim',i);
  for(let i=0;i<4;i++)plate(.04+i*.23,.04+(i+1)*.23,.2,.68,'hex',i);
  for(let i=0;i<5;i++)plate(i/5,(i+1)/5,.66,1.06,'hex',i);
  if(A.pat==='ridge'){c.fillStyle=lin2(c,rim-HT,rim,A.shell);c.fillRect(0,0,w,h);for(let j=0;j<6;j++){c.strokeStyle=j%2?'rgba(200,220,235,.4)':'rgba(4,10,18,.6)';c.lineWidth=j%2?3:5;const e=.1+(j>>1)*.3+(j%2)*.04;c.beginPath();for(let i=0;i<=30;i++)c.lineTo(...Q(i/30,e));c.stroke()}for(let i=0;i<70;i++){const q=Q(R(),R());c.fillStyle='rgba(235,245,255,.6)';c.beginPath();c.arc(q[0],q[1],1.4+R()*2.4,0,7);c.fill()}}
  if(A.pat==='soft'){c.fillStyle=lin2(c,rim-HT,rim,A.shell);c.fillRect(0,0,w,h);for(let i=0;i<70;i++){const q=Q(R(),R());c.fillStyle=i%2?rgba(A.mark,.4):'rgba(30,30,10,.25)';c.beginPath();c.ellipse(q[0],q[1],2+R()*6,2+R()*4,0,0,7);c.fill()}c.strokeStyle=rgba(A.mark,.7);c.lineWidth=8;c.beginPath();for(let i=0;i<=30;i++)c.lineTo(...Q(i/30,.04));c.stroke()}
  if(A.pat==='paint'){for(let i=0;i<22;i++){const q=Q(.02+i*.045,.1);c.strokeStyle='#ff4a2e';c.lineWidth=4;c.beginPath();c.arc(q[0],q[1],7,.6,4.4);c.stroke()}c.strokeStyle='rgba(255,196,70,.85)';c.lineWidth=3;for(const e of [.21,.67]){c.beginPath();for(let i=0;i<=30;i++)c.lineTo(...Q(i/30,e));c.stroke()}}
  if(A.pat==='lava'){c.save();c.globalCompositeOperation='lighter';for(let i=0;i<10;i++){const q=Q(R(),R()*.8),r=24+R()*34,gg=c.createRadialGradient(q[0],q[1],1,q[0],q[1],r);gg.addColorStop(0,'rgba(255,120,20,.6)');gg.addColorStop(1,'rgba(255,60,0,0)');c.fillStyle=gg;c.fillRect(0,0,w,h)}c.restore();c.save();c.shadowColor='#ff6a00';c.shadowBlur=10*HQ;c.strokeStyle='#ffd24a';c.lineWidth=3;c.lineJoin='round';for(let i=0;i<11;i++){let s=R(),e=R()*.9;c.beginPath();c.moveTo(...Q(s,e));for(let k=0;k<4;k++){s=clamp(s+(R()-.5)*.16,0,1);e=clamp(e+(R()-.5)*.34,0,1);c.lineTo(...Q(s,e))}c.stroke()}c.restore()}
  if(A.pat==='galaxy'){c.save();c.globalCompositeOperation='lighter';for(let i=0;i<9;i++){const q=Q(R(),R()),r=30+R()*40,gg=c.createRadialGradient(q[0],q[1],1,q[0],q[1],r);gg.addColorStop(0,['rgba(255,90,200,.55)','rgba(70,130,255,.55)','rgba(120,60,255,.5)'][i%3]);gg.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=gg;c.fillRect(0,0,w,h)}c.restore();for(let i=0;i<80;i++){const q=Q(R(),R()),s=i%9?1+R()*1.8:7;c.fillStyle='#fffbe0';c.beginPath();for(let j=0;j<8;j++){const a=j*Math.PI/4,l=j%2?s*.35:s;c.lineTo(q[0]+Math.cos(a)*l,q[1]+Math.sin(a)*l)}c.fill()}}
  if(A.pat==='candy'){const cs=['#ffffff','#ff4f7c','#ffe45a','#3ab8ff','#5ad86a'];c.lineCap='round';for(let i=0;i<46;i++){const q=Q(R(),.22+R()*.78),a=R()*3.1;c.strokeStyle=cs[i%5];c.lineWidth=3.2;c.beginPath();c.moveTo(q[0]-Math.cos(a)*3.5,q[1]-Math.sin(a)*3.5);c.lineTo(q[0]+Math.cos(a)*3.5,q[1]+Math.sin(a)*3.5);c.stroke()}}
  // 立體光
  g=c.createLinearGradient(0,rim-HT,0,rim+8);g.addColorStop(0,'rgba(255,255,255,.12)');g.addColorStop(.3,'rgba(255,255,255,.03)');g.addColorStop(.62,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,8,24,.5)');c.fillStyle=g;c.fillRect(0,0,w,h);
  c.save();c.filter=blurQ(6);c.fillStyle='rgba(255,255,255,.1)';c.beginPath();c.ellipse(ox+TL*.56,rim-HT*.82,TL*.2,7,.05,0,7);c.fill();c.restore();c.restore();
  // 皮膚紋理
  const skin=(x,wd,hg,fn)=>{const g=x.createLinearGradient(0,0,0,hg);g.addColorStop(0,mix(A.skin,.22));g.addColorStop(.55,A.skin);g.addColorStop(1,mix(A.skin,-.4));x.save();fn(x);x.fillStyle=g;x.fill();x.clip();
    if(A.sea);
    else if(A.head==='lines'){x.strokeStyle=rgba(A.mark,.85);x.lineWidth=3;for(let i=0;i<5;i++){x.beginPath();x.moveTo(0,hg*(.12+i*.2));x.bezierCurveTo(wd*.3,hg*(.05+i*.22),wd*.6,hg*(.2+i*.18),wd,hg*(.12+i*.2));x.stroke()}}
    else for(let i=0;i<70;i++){x.fillStyle=rgba(R()<.5?A.mark:'#000000',.28);x.beginPath();x.ellipse(R()*wd,R()*hg,3+R()*3,2+R()*2,0,0,7);x.fill()}
    if(A.spots)for(let i=0;i<26;i++){x.fillStyle=i%4?A.spots:'#ffb03a';x.beginPath();x.ellipse(wd*(.1+R()*.9),R()*hg,3.5+R()*4.5,2.6+R()*3,R()*3,0,7);x.fill()}
    x.restore();x.strokeStyle='rgba(10,14,10,.4)';x.lineWidth=1.6;fn(x);x.stroke()};
  // 頭（含頸）：原點在頸根
  const hd=artCv(130,90),x=hd.getContext('2d');
  skin(x,130,90,x=>{x.beginPath();x.moveTo(0,26);x.quadraticCurveTo(30,28,48,20);x.quadraticCurveTo(78,4,104,18);if(A.beak)x.quadraticCurveTo(124,28,122,50);else x.quadraticCurveTo(121,28,116,42);x.quadraticCurveTo(108,56,84,56);x.quadraticCurveTo(50,58,30,70);x.lineTo(0,74);x.closePath()});
  if(A.ear){x.fillStyle=A.ear;x.beginPath();x.ellipse(66,28,15,5.5,-.12,0,7);x.fill()}
  if(A.snout){x.fillStyle=mix(A.skin,-.1);x.beginPath();x.moveTo(104,22);x.lineTo(121,27);x.lineTo(121,43);x.lineTo(106,46);x.fill();x.fillStyle=A.snout;x.beginPath();x.ellipse(121,35,6,9.5,0,0,7);x.fill();x.strokeStyle='rgba(90,40,40,.5)';x.lineWidth=1.2;x.stroke();x.fillStyle='rgba(70,24,30,.85)';x.beginPath();x.ellipse(122,31,2,2.4,0,0,7);x.ellipse(122,39,2,2.4,0,0,7);x.fill()}
  if(A.horn){x.fillStyle='#f5d66a';x.strokeStyle='#8a5c12';x.lineWidth=1.5;for(const d of [0,14]){x.beginPath();x.moveTo(70-d,16);x.quadraticCurveTo(58-d,2,38-d,1);x.quadraticCurveTo(52-d,12,60-d,22);x.fill();x.stroke()}x.strokeStyle='#ffe890';x.lineWidth=3;x.lineCap='round';x.beginPath();x.moveTo(108,44);x.quadraticCurveTo(122,56,112,74);x.stroke()}
  x.strokeStyle='rgba(20,10,5,.65)';x.lineWidth=2.2;x.lineCap='round';x.beginPath();x.moveTo(A.beak?121:115,42);x.quadraticCurveTo(100,47,86,43);x.stroke();x.fillStyle='rgba(0,0,0,.55)';if(!A.snout){x.beginPath();x.arc(A.beak?116:111,28,1.7,0,7);x.fill()}
  hdEye(x,91,27,8.4,A.eye||'#d9b84a');
  // 前後肢：根部在左上，向後下伸
  const limb=(l,wd,claw)=>{const q=artCv(l+16,wd+20),z=q.getContext('2d');skin(z,l+16,wd+20,z=>{z.beginPath();if(A.sea){z.moveTo(4,10);z.bezierCurveTo(l*.4,-2,l*.85,wd*.2,l+4,wd+4);z.bezierCurveTo(l*.75,wd*.95,l*.35,wd*1.15,4,wd*.85)}else{z.moveTo(4,8);z.bezierCurveTo(l*.4,2,l*.75,4,l,wd*.28);z.quadraticCurveTo(l+8,wd*.7,l*.88,wd);z.bezierCurveTo(l*.6,wd*1.02,l*.3,wd*.95,4,wd*.8)}z.closePath()});
    if(claw){z.fillStyle='#efe6cd';for(let i=0;i<4;i++){const cx=l*.99+2-i*2.2,cy=wd*(.34+i*.19)+2;z.beginPath();z.moveTo(cx-6,cy-4);z.lineTo(cx+9,cy+1);z.lineTo(cx-6,cy+4);z.fill()}}return{cv:q,wd}};
  const front=A.sea?limb(172,54):limb(84,40,1),rear=A.sea?limb(82,38):limb(70,40,1);
  const tl=artCv(90,60),y=tl.getContext('2d');y.fillStyle=lin2(y,0,50,A.skin);y.beginPath();y.moveTo(76,8);y.quadraticCurveTo(42,18,A.beak||A.horn?8:36,34);y.quadraticCurveTo(48,36,80,30);y.fill();
  const leather=A.sea?{cell:12,amt:.5,dome:18,edge:A.mark}:{cell:5.5,amt:.7,dome:16};
  return{shell:cv,mouth:[A.beak?121:115,42,A.beak?35:29,5],head:hd,front,rear,tail:tl,rim,HT,A,w,h,nm:{shell:genNormals(cv,{dome:HT*.75,soft:5,mot:.28,cell:3.2,amt:.3,g:{giant:.34,razor:.36,redfoot:.44,candy:.34}[A.pat]||(A.pat==='soft'||A.pat==='ridge'?.5:.72)}),head:genNormals(hd,{...leather,g:.5}),front:genNormals(front.cv,{...leather,g:.45}),rear:genNormals(rear.cv,{...leather,g:.45}),tail:genNormals(tl,{...leather,g:.45})}};
}
