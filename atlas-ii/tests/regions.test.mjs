import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {regionAddress,regionUV,visibleRegions,validateRegionPack,createRegionalStream} from "../src/regions.mjs";
import {cinematicLens} from "../src/cinematic.mjs";
import {viewOrientation} from "../src/orientation.mjs";
async function runRegionCacheChecks(load,pack){
 const check=(x,m)=>{if(!x)throw Error(m);};
 const timers=new Map(),listeners=new Map();let id=0,fetches=0,uploads=0,redraws=0,fail=false,active=0,serial=0;const bindings=new Map(),lookup=new Map();
 const runtime={document:{hidden:false,addEventListener:(n,f)=>listeners.set(n,f),removeEventListener:n=>listeners.delete(n)},Image:class{constructor(){this.naturalWidth=258;this.naturalHeight=258;}async decode(){}},setTimeout:(fn,delay)=>{const key=++id;timers.set(key,{fn,delay});return key;},clearTimeout:key=>timers.delete(key),URL:class{constructor(p,b){this.href=String(b)+p;}},AbortController:class{constructor(){this.signal={};}abort(){}},console:{warn(){}},fetch:async()=>{fetches++;return {ok:!fail,status:fail?404:200,json:async()=>pack};}};
 const gl={TEXTURE0:100,TEXTURE_2D:1,RGBA:2,UNSIGNED_BYTE:3,TEXTURE_WRAP_S:4,TEXTURE_WRAP_T:5,CLAMP_TO_EDGE:6,TEXTURE_MIN_FILTER:7,TEXTURE_MAG_FILTER:8,LINEAR:9,NEAREST:10,NO_ERROR:0,createTexture:()=>++serial,activeTexture:n=>{active=n;},bindTexture:(t,x)=>bindings.set(active,x),texImage2D(){},texParameteri(){},getError:()=>0,deleteTexture(){},texSubImage2D(...args){if(active===102)uploads++;if(active===103){const key=args[3]*32+args[2],p=args[8];if(p[3])lookup.set(key,p[1]*4+p[0]);else lookup.delete(key);}}};
 const {createRegionalStream,visibleRegions,cinematicLens,viewOrientation}=load(runtime);
 const flush=async()=>{let guard=0;while(timers.size){if(++guard>300)throw Error("Unbounded work");const [key,t]=[...timers].sort((a,b)=>a[1].delay-b[1].delay)[0];timers.delete(key);await t.fn();}};
 const opt={base:"https://example.invalid/",mobile:true,highPrecision:true,maxTexture:2048,fetcher:runtime.fetch},s=createRegionalStream(gl,opt);
 const v=viewOrientation(0,0),l=cinematicLens(430,700,5);
 s.update(v,cinematicLens(430,700,1),true);await flush();check(fetches===0,"No fetch at low zoom");
 s.update(v,l,true,()=>redraws++);await flush();check(s.diagnostics().resident>0&&s.diagnostics().resident<=16,"Capacity");check(s.diagnostics().packs<=4,"Pack bound");check(lookup.size===s.diagnostics().resident&&new Set(lookup.values()).size===lookup.size,"Lookup slots");check(s.update(v,l,true).ready,"Ready texture");
 const v2=viewOrientation(2.7,.6);s.update(v2,l,true);await flush();check(lookup.size===s.diagnostics().resident&&lookup.size<=16&&new Set(lookup.values()).size===lookup.size,"Eviction lookup");
 check(visibleRegions(v2,l,16).every(a=>lookup.has(a.key)),"Current view tiles");check(active===100,"Texture unit restoration");
 check(!s.update(v,cinematicLens(430,700,1),true).ready,"Zoom fallback");
 runtime.document.hidden=true;const old=fetches;s.update(v,l,true);await flush();check(fetches===old,"Hidden document");runtime.document.hidden=false;listeners.get("visibilitychange")();await flush();
 s.dispose();check(timers.size===0&&!listeners.size,"Disposal");
 fail=true;lookup.clear();const bad=createRegionalStream(gl,opt);bad.update(v,l,true);await flush();check(bad.diagnostics().resident===0&&bad.diagnostics().badPacks>0&&!bad.update(v,l,true).ready,"Failed pack fallback");bad.dispose();
 const low=createRegionalStream(gl,{...opt,highPrecision:false});const prev=fetches;low.update(v,l,true);await flush();check(fetches===prev&&!low.diagnostics().enabled,"Low precision fallback");low.dispose();
 return {fetches,uploads,redraws};
}
const packs=[];for(let y=0;y<4;y++)for(let x=0;x<4;x++)packs.push(validateRegionPack(JSON.parse(await readFile(new URL("../assets/regions/8k-"+x+"-"+y+".json",import.meta.url),"utf8"))));
for(let y=0;y<16;y++)for(let x=0;x<32;x++){const a=regionAddress(x,y);assert.equal(a.key,y*32+x);assert.equal(a.index,y%4*8+x%8);}
for(const z of [3.2,4,6,9,12])for(const w of [360,768,1440])for(const yaw of [-3.14,-1,0,1,3.14]){const a=visibleRegions(viewOrientation(yaw,0),cinematicLens(w,700,z),16);assert.ok(a.length&&a.length<=16);assert.equal(new Set(a.map(t=>t.key)).size,a.length);}
assert.deepEqual(regionUV([0,1,0]),[.5,0]);assert.throws(()=>validateRegionPack([]));
const saved=new Map();try{const stats=await runRegionCacheChecks(rt=>{for(const [k,v] of Object.entries(rt)){saved.set(k,Object.getOwnPropertyDescriptor(globalThis,k));Object.defineProperty(globalThis,k,{value:v,configurable:true,writable:true});}return {createRegionalStream,visibleRegions,cinematicLens,viewOrientation};},packs[0]);for(const [k,v] of saved){if(v)Object.defineProperty(globalThis,k,v);else delete globalThis[k];}saved.clear();console.log("Regional streaming checks passed",stats);}finally{for(const [k,v] of saved){if(v)Object.defineProperty(globalThis,k,v);else delete globalThis[k];}}
