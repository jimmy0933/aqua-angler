#version 300 es
precision highp float;
// 雲的濃度與受光，畫在小張的貼圖上，每幾幀更新一次
in vec2 vW; out vec4 o; uniform float uT,uAsp,uCov;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+vec2(17.,9.);a*=.5;}return s;}
void main(){
  float v=vW.y; vec2 p=vec2(vW.x*uAsp*1.5-uT*.008,v*1.05/(.55+.45*v))*vec2(1.,2.3);
  float w=fbm(p*1.7)*.5,a=fbm(p+w),b=fbm(p+vec2(-.07,-.13)+w),th=mix(.44,.17,uCov);
  o=vec4(smoothstep(th,th+.17,a)*(1.-smoothstep(.82,1.,v)*.7),clamp(.62+(a-b)*4.5,0.,1.),0.,1.);
}
