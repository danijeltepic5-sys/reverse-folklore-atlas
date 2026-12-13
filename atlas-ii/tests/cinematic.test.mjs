import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {loadLegacyGeography} from "../src/canon.mjs";
import {cinematicLens,lensRay,projectLens,stepCinematicZoom,cinematicFocus} from "../src/cinematic.mjs";
import {viewOrientation,transformView,transformWorld,rotateView,rollView,sphericalBlend} from "../src/orientation.mjs";
import {camera} from "../src/camera.mjs";
import {makeRenderGeometry} from "../src/renderer.mjs";
import {buildCanonMarkers,layoutCanonMarkers} from "../src/markers.mjs";
const load=async path=>JSON.parse(await readFile(new URL("../data/"+path+".json",import.meta.url),"utf8"));
const canon=loadLegacyGeography(await load("legacy-geography"),await load("legacy-world"));
assert.equal(canon.stats.cells,10242);assert.deepEqual(canon.stats.ownership.map(x=>x.cells),[44,7,19]);
assert.equal(canon.stats.locations,47);assert.equal(canon.stats.provinces,8);assert.equal(canon.stats.routes,1);
let hits=0,focuses=0,misses=0;
for(const [w,h] of [[900,650],[360,460],[1600,900]])for(const z of [1,1.01,1.2,1.65,2,3,5.5,7.5,12,32])for(const edgeBlend of [0,1]){
 const l=cinematicLens(w,h,z,{edgeBlend});
 for(let a=-4;a<=4;a++)for(let b=-4;b<=4;b++){
  const x=a*w/(10*l.r),y=b*h/(10*l.r),p=lensRay(x,y,l);
  if(!p){misses++;continue;}const q=projectLens(p,l);
  assert.ok(q&&Math.hypot(q.x-x,q.y-y)<1e-8&&q.z>=-1e-8);hits++;
 }
 for(const p of [[0,0,1],[.6,.8,0],[-.6,-.8,0],[0,1,0]]){
  const f=cinematicFocus(p,0,l),q=projectLens(camera(f.yaw,f.pitch).forward(p),l);
  assert.ok(q&&Math.hypot(q.x,q.y)<1e-8);focuses++;
 }
}
assert.equal(hits,3934);assert.equal(misses,926);assert.equal(focuses,240);
assert.equal(cinematicLens(900,650,1).depression,90);assert.equal(cinematicLens(900,650,5.5).depression,35);
let m=viewOrientation(.4,.8);
for(let i=0;i<2000;i++){const a=[Math.cos(i*.91),0,Math.sin(i*.91)],b=[0,Math.sin(i*.17),Math.cos(i*.17)],n=rotateView(m,a,b),p=transformWorld(m,a),q=transformView(n,p);assert.ok(Math.hypot(...q.map((x,j)=>x-b[j]))<1e-10);m=rollView(n,.03);}
assert.ok(Math.abs(sphericalBlend([1,0,0],[-1,0,0],.5)[0])<1e-10);
for(const [start,target] of [[1,12],[12,1],[2,5.5]]){let z=start,v=0;for(let i=0;i<240;i++){const s=stepCinematicZoom(z,target,v,1000/60);assert.ok(s.zoom>=Math.min(z,target)&&s.zoom<=Math.max(z,target));z=s.zoom;v=s.velocity;}assert.equal(z,target);}
const geometry=makeRenderGeometry(canon.mesh,canon.mesh.cells.map(()=>"#527864"));assert.equal(geometry.length/18,61440);
for(let i=0;i<geometry.length;i+=18){const a=Array.from(geometry.slice(i,i+3)),b=Array.from(geometry.slice(i+6,i+9)),c=Array.from(geometry.slice(i+12,i+15)),u=b.map((x,j)=>x-a[j]),v=c.map((x,j)=>x-a[j]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];assert.ok(n.reduce((s,x,j)=>s+x*a[j],0)>0);}
const markers=buildCanonMarkers(canon),obstacle={x:0,y:0,w:150,h:130};
const layout=layoutCanonMarkers(markers,()=>({x:140,y:115,z:1}),{w:360,h:460},5,null,new Map(),s=>s.length*7,[obstacle]);
const overlap=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
for(const p of layout.placed)assert.ok(!overlap(p.rect,obstacle));
console.log("Cinematic tests passed:",{hits,misses,focuses,rotations:2000,triangles:geometry.length/18});
