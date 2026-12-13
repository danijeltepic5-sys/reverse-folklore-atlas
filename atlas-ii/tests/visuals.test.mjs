import {readFile} from "node:fs/promises";
import {loadLegacyGeography} from "../src/canon.mjs";
import {cinematicLens,lensRay,projectLens} from "../src/cinematic.mjs";
import {viewOrientation,transformView,rotateView} from "../src/orientation.mjs";
import {makePackedGeometry,makeRenderGeometry} from "../src/renderer.mjs";
import {buildCanonMarkers,layoutCanonMarkers} from "../src/markers.mjs";
import {destinationDetails,routePoints,projectedRoute} from "../src/destinations.mjs";
const GEOGRAPHY=JSON.parse(await readFile(new URL("../data/legacy-geography.json",import.meta.url),"utf8")),WORLD=JSON.parse(await readFile(new URL("../data/legacy-world.json",import.meta.url),"utf8"));
const canon=loadLegacyGeography(GEOGRAPHY,WORLD),mesh=canon.mesh,markers=buildCanonMarkers(canon),palette=mesh.cells.map(c=>canon.countries.get(WORLD.owners[c.id])?.color??(canon.land[c.id]?"#80916d":"#365662"));
const check=(x,m)=>{if(!x)throw Error(m);};
const p=makePackedGeometry(mesh,palette,canon),legacy=makeRenderGeometry(mesh,palette);
check(p.count===184320&&p.buffer.byteLength===3686400,"Packed geometry size");
const d=new DataView(p.buffer),b=new Uint8Array(p.buffer);
for(let i=0;i<p.count;i++){for(let j=0;j<3;j++){check(d.getFloat32(i*20+j*4,true)===legacy[i*6+j],"Position mismatch");check(Math.abs(b[i*20+12+j]/255-legacy[i*6+3+j])<1e-7,"Palette mismatch");}}
check(p.boundaries.every((n,i)=>i===0||n>0&&n%2===0),"Boundary classification");
let layouts=0,visible=0;const overlap=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
for(const [w,h] of [[360,460],[430,700],[900,650],[1600,900]])for(const z of [1,2.2,3.5,5,7.5,12])for(const state of markers.filter(m=>m.type==="state")){
 const l=cinematicLens(w,h,z),target=lensRay(0,0,l),orientation=rotateView(viewOrientation(),state.point,target);
 const proj=point=>{const q=projectLens(transformView(orientation,point),l);return q?{x:w/2+q.x*l.r,y:h/2-q.y*l.r,z:q.z}:null;};
 const obstacle={x:12,y:h*.67,w:Math.min(280,w-90),h:h*.30},r=layoutCanonMarkers(markers,proj,{w,h},z,state.id,new Map(),s=>s.length*7,[obstacle]);
 for(let i=0;i<r.placed.length;i++){const a=r.placed[i];check(a.opacity>=0&&a.opacity<=1,"Opacity");check(!overlap(a.rect,obstacle),"Panel overlap");check(a.rect.x>=0&&a.rect.y>=0&&a.rect.x+a.rect.w<=w&&a.rect.y+a.rect.h<=h,"Viewport bounds");for(let j=0;j<i;j++)check(!overlap(a.rect,r.placed[j].rect),"Marker overlap");visible++;}
 check(r.placed.some(x=>x.marker.id===state.id),"Focused state disappeared");
 layouts++;
}
let paths=0;for(const x of canon.locations.values()){const details=destinationDetails(canon,x.id);check(details.record.id===x.id&&details.path[0].parent==null||details.record.id===x.id&&!details.path[0].parent,"Hierarchy");paths++;}
for(const route of canon.routes.values()){const points=routePoints(canon,route);check(points.length===33&&points.every(p=>Math.abs(Math.hypot(...p)-1)<1e-9),"Route shape");check(projectedRoute(points,p=>({x:p[0],y:p[1],z:1}),{w:900,h:650}).startsWith("M"),"Route projection");check(route.status==="proposed","Route status changed");}
console.log({layouts,visible,paths,triangles:p.count/3,bufferBytes:p.buffer.byteLength,boundaries:p.boundaries});
