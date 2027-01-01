#version 300 es
precision highp float;
in vec2 vUV; in vec2 vW; in vec3 vR; in float vH;
uniform sampler2D uTex,uNrm,uCau;
uniform vec3 uSun,uAmbT,uAmbB; uniform vec4 uFog; // fog.a=濃度
uniform float uFar;  // 1＝遠側那一面：只畫有厚度的身體，鰭不重複畫
uniform vec4 uOpt;   // 焦散強度、虹彩、透明度、剪影
uniform float uT,uScl;
out vec4 o;
void main(){
  vec4 c=texture(uTex,vUV); if(c.a<.01||uFar>.5&&vH<.004) discard;
  vec3 m=texture(uNrm,vUV).rgb; vec2 t=m.rg*2.-1.;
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
