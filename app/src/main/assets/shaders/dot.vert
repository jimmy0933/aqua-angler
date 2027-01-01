#version 300 es
precision highp float;
in vec4 aA; in vec4 aB; in vec4 aC; // xy＋角落、半徑 xy＋種類、顏色
uniform vec2 uRes; out vec2 vQ; out vec4 vC; flat out float vK;
void main(){ vQ=aA.zw; vK=aB.z; vC=aC; vec2 p=aA.xy+aA.zw*aB.xy; gl_Position=vec4(p.x/uRes.x*2.-1.,1.-p.y/uRes.y*2.,0.,1.); }
