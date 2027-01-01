#version 300 es
precision highp float;
in vec2 aP; uniform vec2 uRes; uniform vec4 uRect; // x,y,w,h（左上角）
uniform vec4 uSw; // 擺幅、相位、旋轉、時間
uniform vec2 uPiv; out vec2 vUV,vW;
void main(){
  vec2 p=uRect.xy+aP*uRect.zw; float u=uSw.x<0.?aP.y:1.-aP.y,t=uSw.w;
  p.x+=(sin(t*.9+uSw.y+u*1.8)+sin(t*.47+uSw.y*2.)*.5+.22*sin(t*1.9+u*6.+aP.x*3.))*uSw.x*u*u;
  if(uSw.z!=0.){ float c=cos(uSw.z),s=sin(uSw.z); vec2 q=p-uPiv; p=uPiv+vec2(c*q.x-s*q.y,s*q.x+c*q.y); }
  vW=p; vUV=aP; gl_Position=vec4(p.x/uRes.x*2.-1.,1.-p.y/uRes.y*2.,0.,1.);
}
