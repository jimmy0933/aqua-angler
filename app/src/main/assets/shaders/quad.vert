#version 300 es
precision highp float;
in vec2 aP; uniform vec2 uRes; out vec2 vW;
void main(){ vW=aP*uRes; gl_Position=vec4(aP.x*2.-1.,1.-aP.y*2.,0.,1.); }
