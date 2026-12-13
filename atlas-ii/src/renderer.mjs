import {lensBasis} from "./cinematic.mjs";
export const vertexShader=`
attribute vec3 aPoint;
attribute vec3 aColor;
uniform mat3 uView;
uniform vec2 uScale;
uniform vec3 uLens;
uniform vec3 uRight;
uniform vec3 uUp;
uniform vec3 uForward;
varying vec3 vColor;
varying vec3 vNormal;
void main(){
 vec3 p=uView*aPoint;
 float k=uLens.x;
 if(k<0.0001){
  gl_Position=vec4((p.xy-uLens.yz)*uScale,-p.z,1.0);
 }else{
  float depth=dot(vec3(k*p.xy,k*p.z-1.0),uForward);
  vec2 xy=vec2(dot(p,uRight)-uLens.y,dot(p,uUp)-uLens.z)*uScale;
  gl_Position=vec4(xy,1.0005*depth-0.002,depth);
 }
 vColor=aColor;
 vNormal=p;
}`;
export const fragmentShader=`
precision mediump float;
varying vec3 vColor;
varying vec3 vNormal;
void main(){
 vec3 n=normalize(vNormal);
 float light=0.80+0.20*max(0.0,dot(n,normalize(vec3(-0.3,0.5,1.0))));
 gl_FragColor=vec4(vColor*light,1.0);
}`;
export function makeRenderGeometry(mesh,palette){
 const data=new Float32Array(mesh.cells.reduce((s,c)=>s+c.cornerIds.length*18,0));let offset=0;
 function color(s){
  if(/^#[0-9a-f]{6}$/i.test(s))return [1,3,5].map(i=>parseInt(s.slice(i,i+2),16)/255);
  const m=s.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);if(m)return m.slice(1).map(Number).map(x=>x/255);
  throw Error("Unsupported palette color "+s);
 }
 for(const c of mesh.cells){
  const rgb=color(palette[c.id]);
  for(let i=0;i<c.cornerIds.length;i++)for(const p of [c.center,mesh.corners[c.cornerIds[i]],mesh.corners[c.cornerIds[(i+1)%c.cornerIds.length]]]){
   data.set(p,offset);data.set(rgb,offset+3);offset+=6;
  }
 }
 return data;
}
export function createCanonRenderer(canvas,mesh,palette){
 const gl=canvas.getContext("webgl",{alpha:false,antialias:true,depth:true,preserveDrawingBuffer:false});
 if(!gl)throw Error("WebGL is unavailable on this device");
 function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
 const vs=shader(gl.VERTEX_SHADER,vertexShader),fs=shader(gl.FRAGMENT_SHADER,fragmentShader),program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.deleteShader(vs);gl.deleteShader(fs);
 const data=makeRenderGeometry(mesh,palette),count=data.length/6,buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
 const attrs=["aPoint","aColor"].map(x=>gl.getAttribLocation(program,x)),uniforms=Object.fromEntries(["uView","uScale","uLens","uRight","uUp","uForward"].map(x=>[x,gl.getUniformLocation(program,x)]));
 gl.useProgram(program);for(let i=0;i<2;i++){gl.enableVertexAttribArray(attrs[i]);gl.vertexAttribPointer(attrs[i],3,gl.FLOAT,false,24,i*12);}
 gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);gl.frontFace(gl.CCW);gl.clearColor(20/255,37/255,34/255,1);
 let lost=false;canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();lost=true;canvas.dispatchEvent(new Event("atlasrenderlost"));});canvas.addEventListener("webglcontextrestored",()=>canvas.dispatchEvent(new Event("atlasrenderrestore")));
 return {triangles:count/3,draw(m,l){
  if(lost)return;
  const b=lensBasis(l);gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.uniformMatrix3fv(uniforms.uView,false,new Float32Array([m[0],m[3],m[6],m[1],m[4],m[7],m[2],m[5],m[8]]));
  gl.uniform2f(uniforms.uScale,2*l.r/l.w,2*l.r/l.h);gl.uniform3f(uniforms.uLens,l.k,l.qx,l.qy);
  gl.uniform3fv(uniforms.uRight,b.x);gl.uniform3fv(uniforms.uUp,b.y);gl.uniform3fv(uniforms.uForward,b.d);gl.drawArrays(gl.TRIANGLES,0,count);
 }};
}
