#version 300 es
precision highp float;
in vec2 vUV,vW; out vec4 o;
uniform sampler2D uTex,uCau; uniform vec4 uTint,uFog; uniform vec2 uC; // 焦散強度、比例
uniform float uT;
void main(){
  vec4 c=texture(uTex,vUV); if(c.a<.004) discard;
  float k=uC.x>0.?texture(uCau,vW/uC.y*vec2(.0052,.0036)+vec2(uT*.011,uT*.004)).r:0.;
  vec3 r=c.rgb*uTint.rgb*(1.+k*uC.x); r=mix(r,uFog.rgb*c.a,uFog.a);
  o=vec4(min(r,vec3(c.a)),c.a)*uTint.a;
}
