#version 300 es
precision highp float;
// 真正有厚度的身體：左右兩面各一張網格，依厚度往外鼓，邊緣接合成一個封閉的立體
in vec3 aP;           // 網格 x,y；z＝這一點的半厚度（體長為 1）
uniform vec4 uRect;   // 局部座標 x0,y0,x1,y1（體長為 1，頭朝 +x，y 向上）
uniform vec4 uUV;     // 貼圖範圍
uniform vec4 uM;      // 部位的 2x2 變換
uniform vec2 uO;      // 部位的位移
uniform vec3 uZ;      // 部位離身體中線多遠、往外張開多少、哪一面（+1/-1）
uniform vec4 uPos;    // 螢幕 x,y（y 向下）、體長、俯仰角
uniform vec4 uWave;   // 相位、擺幅、鰭飄動、轉身彎曲
uniform vec2 uD;      // 這條魚在深度緩衝裡的位置與範圍
uniform float uYaw;
uniform vec2 uRes;
out vec2 vUV; out vec2 vW; out vec3 vR; out float vH; out vec2 vQ; flat out vec2 vK; // 局部座標；局部→貼圖的比例
const float CB=.9835,SB=.181; // 鏡頭略高，看得到一點背
void main(){
  vec2 q=mix(uRect.xy,uRect.zw,aP.xy);
  vQ=q; vK=(uUV.zw-uUV.xy)/(uRect.zw-uRect.xy)*vec2(1.,-1.);
  vec2 p=uO+vec2(uM.x*q.x+uM.z*q.y,uM.y*q.x+uM.w*q.y);
  float u=.45-p.x,up=max(0.,u),env=.1+up*up*1.05,a=uWave.x-u*3.1;
  float z=uWave.y*sin(a)*env,sl=uWave.y*(3.1*cos(a)*env-sin(a)*2.1*up);
  float fm=(smoothstep(.16,.5,abs(p.y))+smoothstep(1.02,1.5,u))*(1.-smoothstep(0.,.03,aP.z));
  float fa=uWave.x*1.35-u*7.+p.y*8.;
  z+=uWave.z*.05*sin(fa)*fm; sl+=uWave.z*.35*cos(fa)*fm;
  z+=uWave.w*(u-.45)*(u-.45)*1.3; sl-=uWave.w*(u-.45)*2.6;
  z+=uZ.x+uZ.y*abs(q.x)+uZ.z*aP.z;
  float y=p.y+uWave.z*.012*sin(fa*1.3+1.)*fm;
  float c=cos(uYaw),s=sin(uYaw),X=p.x*c+z*s,Z=-p.x*s+z*c,Y=y*CB-Z*SB;
  Z=Z*CB+y*SB; float k=1./(1.-clamp(Z,-1.2,1.2)*.36);
  vec2 r=vec2(X,Y)*k; float ca=cos(uPos.w),sa=sin(uPos.w);
  r=vec2(ca*r.x-sa*r.y,sa*r.x+ca*r.y)*uPos.z;
  vW=vec2(uPos.x+r.x,uPos.y-r.y);
  float e=uYaw-atan(sl);
  vR=vec3(cos(e),sin(e),uZ.z); vH=aP.z;
  vUV=mix(uUV.xy,uUV.zw,vec2(aP.x,1.-aP.y));
  gl_Position=vec4(vW.x/uRes.x*2.-1.,1.-vW.y/uRes.y*2.,uD.x-clamp(Z,-1.4,1.4)*uD.y,1.);
}
