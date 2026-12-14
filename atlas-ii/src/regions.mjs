// Atlas I's original 8192x4096 texture: 32x16 independently addressable
// 256px interiors with one-pixel gutters on all four sides.
import {lensRay} from "./cinematic.mjs";
export const REGION_COLS=32,REGION_ROWS=16,REGION_TILE=258;
export function regionAddress(x,y){
 if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||x>=32||y<0||y>=16)throw RangeError("Invalid regional tile");
 return {key:y*32+x,pack:"8k-"+Math.floor(x/8)+"-"+Math.floor(y/4)+".json",index:(y%4)*8+x%8};
}
export function regionUV(p){
 const u=Math.atan2(p[0],p[2])/(2*Math.PI)+.5,v=.5-Math.asin(Math.max(-1,Math.min(1,p[1])))/Math.PI;
 return [u-Math.floor(u),Math.max(0,Math.min(1-1e-9,v))];
}
export function visibleRegions(m,l,limit=16){
 const hits=new Map();
 for(let j=0;j<13;j++)for(let i=0;i<17;i++){
  const sx=(i/16-.5),sy=(.5-j/12),p=lensRay(sx*l.w/l.r,sy*l.h/l.r,l);if(!p)continue;
  const world=[m[0]*p[0]+m[3]*p[1]+m[6]*p[2],m[1]*p[0]+m[4]*p[1]+m[7]*p[2],m[2]*p[0]+m[5]*p[1]+m[8]*p[2]],uv=regionUV(world);
  const x=Math.floor(uv[0]*32),y=Math.floor(uv[1]*16),key=y*32+x;
  hits.set(key,(hits.get(key)||0)+2-Math.hypot(sx,sy));
 }
 return [...hits].sort((a,b)=>b[1]-a[1]||a[0]-b[0]).slice(0,limit).map(([key])=>regionAddress(key%32,Math.floor(key/32)));
}
export function validateRegionPack(a){
 if(!Array.isArray(a)||a.length!==32||a.some(s=>typeof s!=="string"||s.length>26000||s.length<24||s.length%4||!s.startsWith("UklGR")||!/^[A-Za-z0-9+/]+={0,2}$/.test(s)))throw Error("Invalid 8K regional pack");
 return a;
}
export function createRegionalStream(gl,{base=null,mobile=false,highPrecision=true,maxTexture=0,fetcher=fetch}={}){
 const side=mobile?4:6,size=side*REGION_TILE,capacity=side*side;
 const atlas=gl.createTexture(),index=gl.createTexture();
 const packs=new Map(),residents=new Map(),failed=new Set(),badPacks=new Set();
 let disposed=false,disabled=!base||!highPrecision||maxTexture<size,allocated=false,view=null,epoch=0,planned=-1,wanted=[],timer=0,busy=false,notify=()=>{},stamp=0,abort=null;
 function bind(unit,texture){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,texture);}
 function configure(unit,texture,filter,w,h,pixels){
  bind(unit,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter);
 }
 configure(2,atlas,gl.LINEAR,1,1,new Uint8Array([0,0,0,255]));
 configure(3,index,gl.NEAREST,32,16,new Uint8Array(32*16*4));gl.activeTexture(gl.TEXTURE0);
 function write(key,slot){
  const rgba=slot===null?[0,0,0,0]:[slot%side,Math.floor(slot/side),0,255];
  bind(3,index);gl.texSubImage2D(gl.TEXTURE_2D,0,key%32,Math.floor(key/32),1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(rgba));gl.activeTexture(gl.TEXTURE0);
  if(gl.getError()!==gl.NO_ERROR){disabled=true;throw Error("Regional lookup upload");}
 }
 function schedule(delay=180){
  clearTimeout(timer);if(disabled||disposed||!view||busy||document.hidden)return;
  timer=setTimeout(pump,delay);
 }
 async function packFor(a){
  if(packs.has(a.pack)){const p=packs.get(a.pack);packs.delete(a.pack);packs.set(a.pack,p);return p;}
  if(badPacks.has(a.pack))throw Error("Regional pack unavailable");
  const controller=new AbortController();abort=controller;const timeout=setTimeout(()=>controller.abort(),12000);
  try{
   const res=await fetcher(new URL(a.pack,base),{signal:controller.signal});if(!res.ok)throw Error("Regional HTTP "+res.status);
   const p=validateRegionPack(await res.json());if(disposed)throw Error("Regional stream disposed");
   packs.set(a.pack,p);while(packs.size>4)packs.delete(packs.keys().next().value);return p;
  }catch(e){if(!disposed)badPacks.add(a.pack);throw e;}
  finally{clearTimeout(timeout);if(abort===controller)abort=null;}
 }
 function allocate(){
  if(allocated)return true;
  configure(2,atlas,gl.LINEAR,size,size,null);gl.activeTexture(gl.TEXTURE0);
  if(gl.getError()!==gl.NO_ERROR){disabled=true;return false;}allocated=true;return true;
 }
 async function pump(){
  if(disposed||disabled||busy||!view||document.hidden)return;
  const startEpoch=epoch;
  if(planned!==epoch){
   wanted=visibleRegions(view.m,view.l,capacity);planned=epoch;
   for(const a of wanted){const r=residents.get(a.key);if(r)r.used=++stamp;}
  }
  const a=wanted.find(a=>!residents.has(a.key)&&!failed.has(a.key)&&!badPacks.has(a.pack));if(!a)return;
  busy=true;
  try{
   const p=await packFor(a);if(disposed||startEpoch!==epoch||document.hidden)return;
   const im=new Image();im.decoding="async";im.src="data:image/webp;base64,"+p[a.index];await im.decode();
   if(disposed||startEpoch!==epoch||document.hidden)return;
   if(im.naturalWidth!==258||im.naturalHeight!==258)throw Error("Regional image dimensions");
   if(!allocate())return;
   const used=new Set([...residents.values()].map(r=>r.slot));let slot=0;while(used.has(slot))slot++;
   if(slot>=capacity){
    const needed=new Set(wanted.map(a=>a.key)),victim=[...residents].filter(([key])=>!needed.has(key)).sort((a,b)=>a[1].used-b[1].used)[0];
    if(!victim)return;
    slot=victim[1].slot;write(victim[0],null);residents.delete(victim[0]);
   }
   bind(2,atlas);gl.texSubImage2D(gl.TEXTURE_2D,0,(slot%side)*258,Math.floor(slot/side)*258,gl.RGBA,gl.UNSIGNED_BYTE,im);gl.activeTexture(gl.TEXTURE0);
   if(gl.getError()!==gl.NO_ERROR)throw Error("Regional texture upload");
   write(a.key,slot);residents.set(a.key,{slot,used:++stamp});notify();
  }catch(e){if(!disposed&&startEpoch===epoch){failed.add(a.key);console.warn("Atlas regional overview fallback:",e.message);if(disabled)notify();}}
  finally{busy=false;if(!disposed&&!disabled&&view)schedule(startEpoch===epoch?65:180);}
 }
 const visibility=()=>{if(!document.hidden)schedule();};document.addEventListener("visibilitychange",visibility);
 return {update(m,l,overviewReady,onReady){
  if(onReady)notify=onReady;
  const next=!disabled&&overviewReady&&l.zoom>=3.2?{m:Array.from(m),l:{...l}}:null;
  const changed=!!next!==!!view||!!next&&!!view&&(next.m.some((x,i)=>x!==view.m[i])||["zoom","w","h","r","k","qx","qy"].some(k=>next.l[k]!==view.l[k]));
  if(changed){view=next;epoch++;clearTimeout(timer);schedule();}
  // Rebind on every draw. Other renderer operations use units 0 and 1.
  bind(2,atlas);bind(3,index);gl.activeTexture(gl.TEXTURE0);
  return {ready:!!view&&allocated&&residents.size>0,size,mix:Math.max(0,Math.min(1,(l.zoom-3.2)/1.3))};
 },diagnostics:()=>({enabled:!disabled,allocated,resident:residents.size,capacity,bytes:allocated?size*size*4+2048:2052,failed:failed.size,badPacks:badPacks.size,packs:packs.size}),dispose(){
  disposed=true;clearTimeout(timer);abort?.abort();document.removeEventListener("visibilitychange",visibility);packs.clear();residents.clear();gl.deleteTexture(atlas);gl.deleteTexture(index);
 }};
}
