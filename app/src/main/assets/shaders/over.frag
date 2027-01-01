#version 300 es
precision highp float;
in vec2 vW; out vec4 o;
uniform sampler2D uCau; uniform vec2 uRes; uniform vec4 uA; // 水面 y、光束強度、是否海邊、下雨
uniform vec3 uCol; uniform vec4 uLh; // 燈塔 x,y、開關
uniform vec3 uW0,uW1; uniform float uT;
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
void main(){
  float y=vW.y-uA.x; vec3 add=vec3(0.); float al=0.; vec3 col=vec3(0.);
  if(y>-14.){
    float yy=max(y,0.),a=(vW.x-uRes.x*.62)/(yy+uRes.y*.55);
    float r=sin(a*17.+uT*.21)*.5+sin(a*31.-uT*.33+1.3)*.3+sin(a*53.+uT*.27+4.)*.2;
    r=smoothstep(.05,1.,r)*exp(-yy/uRes.y*2.1)*smoothstep(0.,30.,yy);
    add+=uCol*r*uA.y;
    if(uA.z<.5){ // 魚缸水面
      float s=6.+sin(vW.x*.03+uT*1.4)*2.4+sin(vW.x*.071-uT)*1.4;
      float t=texture(uCau,vec2(vW.x*.004,yy*.02-uT*.01)).r;
      add+=vec3(1.)*(t*.55+.16)*exp(-yy/20.); al=smoothstep(s+1.,s-1.,vW.y)*.45; col=vec3(1.)*al;
      add+=vec3(.5)*exp(-abs(vW.y-s)*.9);
    } else {
      float s=sin(vW.x*.026+uT*1.5)*3.+sin(vW.x*.06-uT*1.1)*1.2,s2=5.+sin(vW.x*.031-uT*1.2+2.)*3.4;
      float b=smoothstep(s-1.,s+1.,y)*(1.-smoothstep(s,s+46.,y)),b2=smoothstep(s2-1.,s2+1.,y)*(1.-smoothstep(s2,s2+62.,y));
      float t=texture(uCau,vec2(vW.x*.0032+uT*.01,yy*.012)).r;
      al=max(b*.62,b2*.45); col=mix(uW1,uW0,clamp(b*1.2,0.,1.))*al; col+=vec3(1.)*t*al*.5;
      float e=exp(-abs(y-s)*1.3); al=max(al,e*.75); col=mix(col,vec3(al),e*.8);
    }
  }
  if(uA.z>.5&&y<6.){
    if(uLh.z>.5){ vec2 d=vW-uLh.xy; float a=atan(d.y,d.x),b=3.1416+sin(uT*.5)*.3,l=length(d); float k=mod(a-b+3.1416,6.2832)-3.1416; add+=vec3(1.,.93,.68)*exp(-k*k*420.)*(1.-smoothstep(0.,uRes.x,l))*.55+vec3(1.,.9,.6)*exp(-l*.16); }
    if(uA.w>.5){ float rk=0.; for(int i=0;i<3;i++){ float f=float(i),s=7.+f*4.; vec2 q=vec2(vW.x+vW.y*.16,vW.y); float c=floor(q.x/s),v=620.+f*130.+h1(c+f*31.)*200.; float p=fract((q.y-uT*v)/(150.+h1(c*3.1+f)*90.)+h1(c+f*7.)); float k=smoothstep(.1,.0,abs(p-.1))*smoothstep(1.1,.2,abs(fract(q.x/s)-.5)*s); rk=max(rk,k*.34*step(h1(c*1.7+f),.6)); } col=col*(1.-rk)+vec3(.88,.94,1.)*rk; al=al+rk*(1.-al); }
  }
  o=vec4(col+add,al);
}
