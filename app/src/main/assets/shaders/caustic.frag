#version 300 es
precision highp float;
// 可無縫拼接的水紋光斑，每幀畫一張小圖給其他 shader 取用
in vec2 vW; uniform float uT; out vec4 o;
void main(){
  vec2 p=mod(vW*6.28318,6.28318)-250.,i=p; float c=1.,t=uT*.55+23.;
  for(int n=0;n<5;n++){ float q=t*(1.-3.5/float(n+1));
    i=p+vec2(cos(q-i.x)+sin(q+i.y),sin(q-i.y)+cos(q+i.x));
    c+=1./length(vec2(p.x/(sin(i.x+q)/.005),p.y/(cos(i.y+q)/.005))); }
  c=1.17-pow(c/5.,1.4); c=clamp(pow(abs(c),8.),0.,1.); o=vec4(c,c,c,1.);
}
