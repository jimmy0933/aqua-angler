#version 300 es
precision highp float;
in vec2 vW; out vec4 o;
uniform sampler2D uTex,uRidge,uCau,uSky2; // uSky2：預先畫好的雲（r 濃度、g 受光）
 uniform vec2 uRes; uniform vec4 uL; // 底砂 y、比例、海面 y、海平線 y
uniform vec3 uSky[3],uWa[4],uSun,uGlow,uCloud,uShade,uAmb; uniform vec4 uS; // 太陽 x,y、月亮、雲量
uniform float uT,uRain,uCa;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
vec3 sky(vec2 w){
  float v=clamp(w.y/uL.w,0.,1.); vec3 c=v<.62?mix(uSky[0],uSky[1],v/.62):mix(uSky[1],uSky[2],(v-.62)/.38);
  vec2 d=(w-uS.xy)/uL.z; float l=length(d);
  if(uS.z>.5){ vec2 q=w*.22,g=floor(q),f=fract(q)-.5; float r=h(g); if(r>.93) c+=vec3(1.,1.,.93)*smoothstep(.24,.0,length(f+vec2(h(g+3.)-.5,h(g+5.)-.5)*.5))*(.35+.65*abs(sin(uT*(.5+r)+r*90.)))*(1.-v*.7); }
  c=mix(c,uGlow,clamp(exp(-l*4.2)*.75+exp(-l*16.)*.5,0.,.95));
  float disc=smoothstep(.078,.073,l); vec3 sc=uSun; if(uS.z>.5) sc*=.86+.2*n(d*36.)+.05; c=mix(c,sc,disc);
  // 雲
  vec2 q2=texture(uSky2,vec2(w.x/uRes.x,1.-w.y/uL.w)).rg; float k=q2.r;
  vec3 cc=mix(uShade,uCloud,q2.g); cc+=uGlow*exp(-l*3.)*.18; c=mix(c,cc,k*mix(.86,.97,uS.w));
  c=mix(c,vec3(.36,.42,.5),uRain*.45); return c;
}
void main(){
  vec3 c; float sl=uL.z+sin(vW.x*.026+uT*1.5)*3.+sin(vW.x*.06-uT*1.1)*1.2;
  if(vW.y<uL.w) c=sky(vW);
  else if(vW.y<sl){ // 海平線到船邊的海面
    float t=(vW.y-uL.w)/(uL.z-uL.w); c=mix(mix(uWa[1],uSky[2],.45),uWa[1],t);
    float x=(vW.x-uRes.x*.5)/(.25+t),yy=1./(.16+t); float a=n(vec2(x*.05,yy*9.-uT*.7)),b=n(vec2(x*.11+uT*.3,yy*21.+uT*.9));
    c+=(a*b-.22)*mix(.25,.42,t)*mix(vec3(1.),uSky[2],.5);
    float g=exp(-pow((vW.x-uS.x)/(uL.z*(.1+t*.28)),2.)); c+=uGlow*g*smoothstep(.42,.8,a*.5+b*.55)*(1.-uRain*.8)*.95;
    c=mix(c,vec3(.36,.42,.5),uRain*.3);
  } else {
    float v=max(0.,vW.y-uL.z)/(uRes.y-uL.z); c=v<.16?mix(uWa[0],uWa[1],v/.16):v<.55?mix(uWa[1],uWa[2],(v-.16)/.39):mix(uWa[2],uWa[3],(v-.55)/.45);
    vec2 d=vec2((vW.x-uRes.x*.5)/uL.y+240.,900.+(vW.y-uL.x)/uL.y);
    d+=vec2(sin(d.y*.035+uT*1.1)+sin(d.y*.013-uT*.7),cos(d.x*.03+uT*.9))*vec2(1.3,.7)*(1.-smoothstep(880.,960.,d.y)*.9);
    vec2 q=vec2(d.x/480.,(d.y-500.)/480.); vec2 r=q.y>0.?texture(uRidge,q).rg*smoothstep(0.,.05,q.y):vec2(0.);
    c=mix(c,mix(uWa[2],uWa[3],.35),r.r*.5); c=mix(c,mix(uWa[2],uWa[3],.75),r.g*.62);
    if(d.y>531.){ vec4 m=texture(uTex,vec2(d.x/480.,(d.y-530.)/620.))*smoothstep(532.,556.,d.y); float z=max(0.,(d.y-885.)/250.),fl=smoothstep(890.,950.,d.y);
      vec2 f=vec2((d.x-240.)*.0042/(.35+z),.95/(.3+z)); float k=texture(uCau,f+vec2(uT*.006,0.)).r+.6*texture(uCau,f*1.37+vec2(-uT*.005,.3)).r,w=texture(uCau,d*vec2(.004,.003)+vec2(0.,uT*.008)).r;
      vec3 s=m.rgb*uAmb*(1.+(k*fl+w*.6*(1.-fl))*uCa); float fog=mix(.38,.05,clamp(z*1.5,0.,1.)); s=mix(s,uWa[2]*m.a,fog); c=c*(1.-m.a)+s; }
  }
  vec2 v=vW/uRes-.5; c*=1.-dot(v,v)*.35; c+=(h(vW*.37+fract(uT))-.5)/190.; o=vec4(c,1.);
}
