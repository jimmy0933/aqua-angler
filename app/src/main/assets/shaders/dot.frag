#version 300 es
precision highp float;
in vec2 vQ; in vec4 vC; flat in float vK; out vec4 o;
void main(){
  float l=length(vQ); if(l>1.) discard;
  if(vK<.5){ // 氣泡：邊緣亮、左上高光、右下反光
    float e=1.-smoothstep(.9,1.,l),rim=smoothstep(.55,.95,l); float a=(.06+rim*.5)*e;
    vec3 c=mix(vec3(.75,.95,1.),vec3(1.),rim)*a; float s=smoothstep(.3,.12,length((vQ-vec2(-.38,-.42))*vec2(1.,1.25)));
    float b=smoothstep(.9,.7,l)*smoothstep(.35,.95,dot(vQ,vec2(.6,.72)))*.45; c+=s*.95+b; o=vec4(c,clamp(a+s*.8,0.,1.))*vC.a;
  } else if(vK<1.5){ float a=pow(1.-l,1.8)*vC.a; o=vec4(vC.rgb*a,0.); }          // 光暈
  else if(vK<2.5){ float a=(1.-smoothstep(.86,1.,l))*vC.a,z=sqrt(max(0.,1.-l*l)); float d=clamp(dot(vec3(vQ.x,-vQ.y,z),normalize(vec3(-.4,.7,.6))),0.,1.); o=vec4(vC.rgb*(.45+.75*d)*a,a); } // 小球
  else if(vK<3.5){ float a=pow(1.-l,1.3)*vC.a; o=vec4(vC.rgb*a,a); }              // 影子
  else { float a=(1.-smoothstep(.3,1.,l))*vC.a; o=vec4(vC.rgb*a,a); }              // 浮塵、水滴
}
