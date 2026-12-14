import {overviewSize,fetchOverview} from "./overview.mjs";
import {createRegionalStream} from "./regions.mjs";
import {lensBasis} from "./cinematic.mjs";
import {buildSurfaceTile,sharedCornerRelief} from "./surface.mjs";
export const vertexShader=`
attribute vec3 aPoint;
attribute vec4 aColor;
attribute vec4 aSurface;
uniform mat3 uView;
uniform vec2 uScale;
uniform vec3 uLens;
uniform vec3 uRight;
uniform vec3 uUp;
uniform vec3 uForward;
varying mediump vec4 vColor;
varying ATLAS_WORLD_PREC vec3 vNormal;
varying ATLAS_WORLD_PREC vec3 vWorld;
varying mediump vec4 vSurface;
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
 vWorld=aPoint;
 vSurface=aSurface;
}`;
export const fragmentShader=`
precision mediump float;
varying mediump vec4 vColor;
varying ATLAS_WORLD_PREC vec3 vNormal;
varying ATLAS_WORLD_PREC vec3 vWorld;
varying mediump vec4 vSurface;
uniform float uDetail;
uniform sampler2D uSurfaceTile;
uniform sampler2D uOverview;
uniform float uOverviewReady;
uniform sampler2D uRegionAtlas;
uniform sampler2D uRegionIndex;
uniform float uRegionMix;
uniform float uRegionAtlasSize;
vec3 surfacePigment(vec3 p,vec3 n){
 vec3 w=abs(n);w*=w;w*=w;w/=max(.001,w.x+w.y+w.z);
 return texture2D(uSurfaceTile,p.yz*22.0).rgb*w.x
      +texture2D(uSurfaceTile,p.xz*22.0).rgb*w.y
      +texture2D(uSurfaceTile,p.xy*22.0).rgb*w.z;
}
void main(){
 vec3 n=normalize(vNormal),world=normalize(vWorld);
 float land=step(.5,vSurface.z),relief=vSurface.w;
 vec3 sun=normalize(vec3(-.3,.5,1.0));
 vec3 shadedNormal=n;
 #ifdef ATLAS_DERIVATIVES
 // Differentiate the continuous relief field, not categorical cell colors.
 // Visual normal only: the geometry, camera and picking stay identical.
 vec3 reliefPoint=n*(1.0+relief*.009);
 vec3 slope=cross(dFdx(reliefPoint),dFdy(reliefPoint));
 float slopeLen=length(slope);
 if(slopeLen>0.0){
  slope/=slopeLen;
  if(dot(slope,n)<0.0)slope=-slope;
  shadedNormal=normalize(mix(n,slope,land*.60*uDetail));
 }
 #endif
 float light=.81+.19*max(0.0,dot(n,sun));
 light+=land*.24*(dot(shadedNormal,sun)-dot(n,sun));
 float rim=pow(1.0-max(0.0,n.z),3.0);
 vec3 base=vColor.rgb;
 if(uOverviewReady>.5){
  vec2 uv=vec2(fract(atan(world.x,world.z)/6.283185307+.5),.5-asin(clamp(world.y,-1.0,1.0))/3.141592654);
  vec3 original=texture2D(uOverview,uv).rgb;
  if(uRegionMix>.001){
   vec2 grid=vec2(fract(uv.x),clamp(uv.y,0.0,.999999))*vec2(32.0,16.0);
   vec4 cell=texture2D(uRegionIndex,(floor(grid)+.5)/vec2(32.0,16.0));
   if(cell.a>.5){
    vec2 slot=floor(cell.rg*255.0+.5);
    vec2 tileUV=(slot*258.0+1.0+fract(grid)*256.0)/uRegionAtlasSize;
    original=mix(original,texture2D(uRegionAtlas,tileUV).rgb,uRegionMix);
   }
  }
  base=mix(original,mix(original,vColor.rgb,.57),vColor.a);
 }
 vec3 col=base*light;
 // Mipmapped world-fixed texture: continuous triplanar blending, no longitude seam.
 // Uniform zoom branch avoids texture samples at planetary scale.
 if(uDetail>.005){
  vec3 pigment=surfacePigment(world,world)-vec3(.5);
  float detail=(pigment.r*.10+pigment.g*.08+pigment.b*.045)*uDetail;
  col*=1.0+detail*mix(.20,1.0,land);
 }
 col=mix(col,col*vec3(1.06,1.035,.96),land*relief*.32);
 col=mix(col,vec3(.36,.48,.51),rim*.075);
 // Each triangle fan's outer edge has a constant geographic classification.
 float kind=vSurface.y*255.0;
 float width=mix(.045,.018,uDetail);
 #ifdef ATLAS_DERIVATIVES
 width=clamp(fwidth(vSurface.x)*1.1,.008,.22);
 #endif
 float edge=(1.0-smoothstep(width*.2,width*1.7,vSurface.x))*step(.5,kind);
 vec3 ink=kind<1.5?vec3(.14,.24,.23):vec3(.78,.66,.43);
 col=mix(col,ink,edge*(kind<1.5?.62*(1.0-uOverviewReady):.82));
 gl_FragColor=vec4(clamp(col,0.0,1.0),1.0);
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

// Packed 20-byte vertex: XYZ float32, RGB uint8 + padding, edge distance,
// boundary kind (0 none / 1 coast / 2 country / 3 province), land and relief.
export function makePackedGeometry(mesh,palette,canon){
 const count=mesh.cells.reduce((s,c)=>s+c.cornerIds.length*3,0),buffer=new ArrayBuffer(count*20),f=new DataView(buffer),b=new Uint8Array(buffer);
 const rgb=s=>{if(/^#[0-9a-f]{6}$/i.test(s))return [1,3,5].map(i=>parseInt(s.slice(i,i+2),16));const m=s.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);if(m)return m.slice(1).map(Number);throw Error("Unsupported palette "+s);};
 const owner=canon?.world.owners,province=canon?.world.provinceOwners,land=canon?.land,relief=canon?.relief;
 let offset=0;const boundaries=[0,0,0,0],cornerRelief=sharedCornerRelief(mesh,canon);
 for(const c of mesh.cells){
  const id=c.id,color=rgb(palette[id]),isLand=land?land[id]:1,h=isLand?Math.max(0,Math.min(255,Math.round((relief?.[id]??0)*255))):0;
  for(let k=0;k<c.cornerIds.length;k++){
   const n=c.neighbors[k];
   const edge=land&&land[id]!==land[n]?1:owner&&owner[id]!==owner[n]?2:province&&province[id]!==province[n]?3:0;
   boundaries[edge]++;
   const pts=[c.center,mesh.corners[c.cornerIds[k]],mesh.corners[c.cornerIds[(k+1)%c.cornerIds.length]]];
   for(let j=0;j<3;j++){
    const p=pts[j];for(let d=0;d<3;d++)f.setFloat32(offset+d*4,p[d],true);
    b.set(color,offset+12);b[offset+15]=owner?.[id]&&canon.countries.has(owner[id])?255:0;b[offset+16]=j===0?255:0;b[offset+17]=edge;b[offset+18]=isLand?255:0;b[offset+19]=j===0?h:Math.round(cornerRelief[c.cornerIds[(k+j-1)%c.cornerIds.length]]*255);offset+=20;
   }
  }
 }
 return {buffer,count,boundaries};
}

export function createCanonRenderer(canvas,mesh,palette,canon,{overviewBase=null}={}){
 const gl=canvas.getContext("webgl",{alpha:true,antialias:true,depth:true,preserveDrawingBuffer:false});
 if(!gl)throw Error("WebGL is unavailable on this device");
 function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
 const derivatives=gl.getExtension('OES_standard_derivatives');
 const highPrecision=!!gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision,worldPrecision='#define ATLAS_WORLD_PREC '+(highPrecision?'highp':'mediump')+'\n';
 const vs=shader(gl.VERTEX_SHADER,worldPrecision+vertexShader),fs=shader(gl.FRAGMENT_SHADER,(derivatives?'#extension GL_OES_standard_derivatives : enable\n#define ATLAS_DERIVATIVES 1\n':'')+worldPrecision+(highPrecision?fragmentShader.replace('precision mediump float;','precision highp float;'):fragmentShader)),program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.deleteShader(vs);gl.deleteShader(fs);
 const data=makePackedGeometry(mesh,palette,canon),count=data.count,buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data.buffer,gl.STATIC_DRAW);
 const attrs=["aPoint","aColor","aSurface"].map(x=>gl.getAttribLocation(program,x)),uniforms=Object.fromEntries(["uView","uScale","uLens","uRight","uUp","uForward","uDetail","uSurfaceTile","uOverview","uOverviewReady","uRegionAtlas","uRegionIndex","uRegionMix","uRegionAtlasSize"].map(x=>[x,gl.getUniformLocation(program,x)]));
 gl.useProgram(program);for(const a of attrs)gl.enableVertexAttribArray(a);gl.vertexAttribPointer(attrs[0],3,gl.FLOAT,false,20,0);gl.vertexAttribPointer(attrs[1],4,gl.UNSIGNED_BYTE,true,20,12);gl.vertexAttribPointer(attrs[2],4,gl.UNSIGNED_BYTE,true,20,16);
 const texture=gl.createTexture();
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,128,128,0,gl.RGBA,gl.UNSIGNED_BYTE,buildSurfaceTile());
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.generateMipmap(gl.TEXTURE_2D);gl.uniform1i(uniforms.uSurfaceTile,0);
 // One resident overview, temporary replacement only during upload. Never block initial drawing.
 let overview=gl.createTexture(),loaded=0,desired=0,loading=false,quietTimer=0,lastDraw=0,notify=()=>{},disposed=false;
 const failed=new Set(),maxTexture=gl.getParameter(gl.MAX_TEXTURE_SIZE),mobile=matchMedia("(pointer:coarse)").matches,memory=Number(navigator.deviceMemory||0);
 gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,overview);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([128,128,128,255]));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.uniform1i(uniforms.uOverview,1);gl.activeTexture(gl.TEXTURE0);
 const regions=createRegionalStream(gl,{base:overviewBase?new URL("../regions/",overviewBase):null,mobile,highPrecision,maxTexture});
 gl.uniform1i(uniforms.uRegionAtlas,2);gl.uniform1i(uniforms.uRegionIndex,3);
 function schedule(){
  clearTimeout(quietTimer);
  if(!overviewBase||disposed||loading||desired<=loaded)return;
  if(![1024,2048,4096].some(s=>s>loaded&&s<=desired&&!failed.has(s)))return;
  quietTimer=setTimeout(loadNext,220);
 }
 async function loadNext(){
  if(disposed||loading||document.hidden)return;
  if(performance.now()-lastDraw<210){schedule();return;}
  const size=[1024,2048,4096].find(s=>s>loaded&&s<=desired&&!failed.has(s));if(!size)return;
  loading=true;
  try{
   const src=await fetchOverview(overviewBase,size),im=new Image();im.decoding="async";im.src=src;await im.decode();
   if(im.naturalWidth!==size||im.naturalHeight!==size/2)throw Error("Overview image dimensions");
   // Wait for camera input to settle before an expensive mobile texture upload.
   while(!disposed&&(document.hidden||performance.now()-lastDraw<210))await new Promise(r=>setTimeout(r,220));
   if(disposed)return;
   const candidate=gl.createTexture();gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,candidate);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,im);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.generateMipmap(gl.TEXTURE_2D);
   const error=gl.getError();if(error!==gl.NO_ERROR){gl.deleteTexture(candidate);gl.bindTexture(gl.TEXTURE_2D,overview);gl.activeTexture(gl.TEXTURE0);throw Error("Overview texture upload "+error);}
   gl.deleteTexture(overview);overview=candidate;loaded=size;gl.activeTexture(gl.TEXTURE0);notify();
  }catch(error){failed.add(size);console.warn("Atlas overview retained:",error.message);}
  finally{loading=false;schedule();}
 }
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)schedule();});
 gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);gl.frontFace(gl.CCW);gl.clearColor(0,0,0,0);
 let lost=false;canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();lost=true;disposed=true;clearTimeout(quietTimer);regions.dispose();canvas.dispatchEvent(new Event("atlasrenderlost"));});canvas.addEventListener("webglcontextrestored",()=>canvas.dispatchEvent(new Event("atlasrenderrestore")));
 return {triangles:count/3,bufferBytes:data.buffer.byteLength,surfaceTextureBytes:87380,overviewDiagnostics:()=>({loaded,desired,loading,failed:[...failed]}),regionalDiagnostics:()=>regions.diagnostics(),draw(m,l,onReady){
  if(lost)return;
  lastDraw=performance.now();if(onReady)notify=onReady;
  desired=overviewBase?overviewSize(l.zoom,maxTexture,memory,mobile,highPrecision):0;schedule();
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,overview);gl.activeTexture(gl.TEXTURE0);gl.uniform1f(uniforms.uOverviewReady,loaded?1:0);
  const region=regions.update(m,l,loaded>0,notify);gl.uniform1f(uniforms.uRegionMix,region.ready?region.mix:0);gl.uniform1f(uniforms.uRegionAtlasSize,region.size);
  const b=lensBasis(l);gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.uniformMatrix3fv(uniforms.uView,false,new Float32Array([m[0],m[3],m[6],m[1],m[4],m[7],m[2],m[5],m[8]]));
  gl.uniform2f(uniforms.uScale,2*l.r/l.w,2*l.r/l.h);gl.uniform3f(uniforms.uLens,l.k,l.qx,l.qy);
  gl.uniform1f(uniforms.uDetail,Math.min(1,Math.max(0,(l.zoom-1)/4)));gl.uniform3fv(uniforms.uRight,b.x);gl.uniform3fv(uniforms.uUp,b.y);gl.uniform3fv(uniforms.uForward,b.d);gl.drawArrays(gl.TRIANGLES,0,count);
 }};
}
