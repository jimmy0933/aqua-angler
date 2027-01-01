#version 300 es
precision highp float;
in vec2 vUV; in vec2 vW; in vec3 vR; in float vH; in vec2 vQ; flat in vec2 vK;
uniform sampler2D uTex,uNrm,uCau;
uniform vec3 uSun,uAmbT,uAmbB; uniform vec4 uFog; // fog.a=濃度
uniform float uFar;  // 1＝遠側那一面：只畫有厚度的身體，鰭不重複畫
uniform vec4 uOpt;   // 焦散強度、虹彩、透明度、剪影
uniform float uT,uScl;
uniform vec3 uEyeA,uEyeB; // 眼睛 x,y,半徑；半徑 0＝沒有
uniform vec4 uMouth;      // 嘴尖 x,y、長度、下彎
uniform vec4 uFace;       // 眼皮（0 開 1 閉）、笑眼、看向 x,y
uniform vec3 uFace2;      // 眼皮傾斜（負＝生氣）、眼睛大小、張嘴
out vec4 o;
vec2 gX,gY;
vec4 tex(vec2 d){return textureGrad(uTex,vUV+d*vK,gX,gY);} // d：局部座標的偏移

// 看別的地方、瞪大、眨眼、瞇起來笑
void eye(vec3 E,inout vec4 c,inout vec3 m){
  if(E.z<=0.)return; vec2 p=(vQ-E.xy)/E.z; float d=length(p); if(d>1.55)return;
  vec2 e=p/mix(uFace2.y,1.,smoothstep(.85,1.55,d)); float r=length(e);
  c=tex((e-uFace.zw*.3*(1.-smoothstep(.3,1.02,r))-p)*E.z);
  float w=fwidth(r)+.02,cv=sqrt(max(0.,1.-e.x*e.x*.9)),
    a=mix(1.2,-.6,uFace.x)*cv+uFace2.x*e.x*(1.-uFace.x),b=mix(-1.2,.45,uFace.y)*cv;
  b=max(b,mix(-1.2,a,smoothstep(.7,1.,uFace.x))); a=min(a,mix(1.2,b,smoothstep(.7,1.,uFace.y))); // 閉到底時上下眼皮合成一條線
  float k=min(1.,smoothstep(-w,w,e.y-a)+smoothstep(-w,w,b-e.y))*(1.-smoothstep(1.02,1.1+w,r));
  if(k<=0.)return;
  // 眼皮用旁邊的膚色（取糊一點的貼圖，不帶花紋）；上面超出頭頂就改取後面、下面
  float ld=log2(max(1.,E.z*abs(vK.x)*float(textureSize(uTex,0).x)*.55)); vec2 o0=vUV+(E.xy-vQ)*vK,f=E.z*vK;
  vec4 s=textureLod(uTex,o0+vec2(e.x*.8,1.75)*f,ld); if(s.a<.97)s=textureLod(uTex,o0+vec2(-1.8,e.y*.6)*f,ld); if(s.a<.97)s=textureLod(uTex,o0+vec2(e.x*.4,-1.8)*f,ld);
  s=vec4(s.rgb/max(s.a,.01)*(.93+.1*e.y),1.);
  float ln=min(abs(e.y-a),abs(e.y-b)); s.rgb=mix(s.rgb,vec3(.07,.04,.06),.85*(1.-smoothstep(.08,.08+w*1.5,ln)));
  c=mix(c,s,k); m=mix(m,vec3(e*.33+.5,.4),k);
}
// 下巴往下拉開，中間露出嘴裡；笑的時候嘴角上揚
void mouth(inout vec4 c,inout vec3 m){
  float l=uMouth.z; if(l<=0.)return; float s=(uMouth.x-vQ.x)/l; if(s<-.2||s>1.6)return;
  float q=clamp(s,0.,1.),y0=uMouth.y-uMouth.w*(2.*q*(1.-q)+.27*q*q),dy=y0-vQ.y,g=uFace2.z*l*.62*sqrt(1.-q);
  vec2 z=vec2(s-1.,dy/l)*2.6; float up=-uFace.y*l*.16*exp(-dot(z,z));
  if(dy>0.&&g>0.)up+=g*(1.-smoothstep(g,g+l*1.1,dy));
  if(up!=0.){c=tex(vec2(0.,up));m=textureLod(uNrm,vUV+vec2(0.,up)*vK,0.).rgb;}
  float w=fwidth(vQ.y),in_=smoothstep(0.,w*1.5,dy)*(1.-smoothstep(g-w*1.5,g,dy))*step(.0005,g);
  float a=texture(uTex,vUV).a; c=mix(c,vec4(mix(vec3(.2,.04,.07),vec3(.72,.27,.3),smoothstep(.45,.95,dy/max(g,1e-4))),1.)*a,in_*a); m=mix(m,vec3(.5,.5,.24),in_*a);
}
void main(){
  gX=dFdx(vUV); gY=dFdy(vUV);
  vec4 c=texture(uTex,vUV); vec3 m=texture(uNrm,vUV).rgb;
  mouth(c,m); eye(uEyeA,c,m); eye(uEyeB,c,m);
  if(c.a<.01||uFar>.5&&vH<.004) discard; vec2 t=m.rg*2.-1.;
  float fin=1.-smoothstep(.08,.2,m.b),gl=clamp((m.b-.24)/.76,0.,1.);
  vec3 n=vec3(t,sqrt(max(.03,1.-dot(t,t)))); n.z*=vR.z;
  n=vec3(n.x*vR.x+n.z*vR.y,n.y,-n.x*vR.y+n.z*vR.x);
  n=vec3(n.x,n.y*.9835-n.z*.181,n.z*.9835+n.y*.181); // 鏡頭略高
  n.z=mix(max(n.z,.03),abs(n.z)+.02,fin); n=normalize(n);
  vec3 L=normalize(vec3(-.28,.82,.5)),h=normalize(L+vec3(0,0,1));
  float d=dot(n,L),up=.5+.5*n.y;
  vec3 li=mix(uAmbB,uAmbT,up)+uSun*clamp(d*.85+.15,0.,1.);
  li=mix(li,uAmbT*.95+uSun*.5,fin);
  vec2 w=vW/uScl;
  float k=texture(uCau,w*vec2(.0052,.0036)+vec2(uT*.011,uT*.004)).r;
  li+=uSun*k*uOpt.x*mix(smoothstep(-.25,.9,n.y),.45,fin);
  float sp=pow(max(dot(n,h),0.),mix(14.,80.,gl))*gl*(1.-fin);
  float rim=pow(1.-n.z,3.)*(1.-fin);
  vec3 ir=.5+.5*cos(6.283*(vec3(0.,.33,.67)+n.x*.9+n.y*1.3));
  vec3 col=c.rgb*li+c.a*(uSun*sp*.75+(ir-.35)*uOpt.y*gl*(1.-fin)*(.35+.65*max(d,0.))+uAmbT*rim*.22*up);
  col=mix(col,uFog.rgb*c.a,uFog.a);
  col=mix(col,vec3(.02,.1,.17)*c.a,uOpt.w*.86);
  o=vec4(min(col,vec3(c.a)),c.a)*uOpt.z;
}
