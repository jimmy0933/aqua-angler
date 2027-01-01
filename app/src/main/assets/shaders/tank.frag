#version 300 es
precision highp float;
in vec2 vW; out vec4 o;
uniform sampler2D uTex,uCau; uniform vec2 uRes; uniform vec4 uL; // 底砂 y、比例、視差、0 水草缸 1 寶寶缸
uniform float uT;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){
  vec2 d=vec2((vW.x-uRes.x*.5)/uL.y+240.+uL.z,900.+(vW.y-uL.x)/uL.y);
  float deep=smoothstep(885.,960.,d.y);
  // 隔著水看：輕微晃動
  d+=vec2(sin(d.y*.035+uT*1.1)+sin(d.y*.013-uT*.7),cos(d.x*.03+uT*.9))*vec2(1.,.6)*(1.-deep*.9);
  vec3 c=texture(uTex,d/vec2(480.,1150.)).rgb;
  float z=max(0.,(d.y-880.)/250.);
  vec2 f=vec2((d.x-240.)*.0042/(.35+z),.95/(.3+z));
  float k=texture(uCau,f+vec2(uT*.006,0.)).r+.6*texture(uCau,f*1.37+vec2(-uT*.005,.3)).r;
  float w=texture(uCau,d*vec2(.0035,.0024)+vec2(0.,uT*.008)).r;
  c+=c*(k*deep*.85+w*.28*(1.-deep)*smoothstep(300.,700.,d.y))*mix(vec3(1.,1.,.85),vec3(1.,.95,.92),uL.w);
  vec2 v=vW/uRes-.5; c*=1.-dot(v,v)*mix(.55,.28,uL.w);
  c+=(h(vW+uT)-.5)/190.; o=vec4(c,1.);
}
