import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {loadLegacyGeography} from "../src/canon.mjs";
import {validateGlobe} from "../src/globe.mjs";
import {camera} from "../src/camera.mjs";
import {buildCanonMarkers,layoutCanonMarkers,focusAngles} from "../src/markers.mjs";
const load=async name=>JSON.parse(await readFile(new URL("../data/"+name+".json",import.meta.url),"utf8"));
const world=await load("legacy-world"),c=loadLegacyGeography(await load("legacy-geography"),world);
assert.equal(validateGlobe(c.mesh).cells,10242);
assert.equal(c.stats.countries,3);assert.equal(c.stats.provinces,8);assert.equal(c.stats.locations,47);assert.equal(c.stats.routes,1);
assert.deepEqual(c.stats.ownership.map(x=>x.cells),[44,7,19]);
assert.equal(c.stats.provinceCells,56);assert.equal(c.stats.ownedWaterCells,0);
assert.equal(c.world,world);assert.ok(Math.abs(c.area.reduce((a,b)=>a+b,0)-4*Math.PI)<1e-8);
const markers=buildCanonMarkers(c),states=markers.filter(m=>m.type==="state");
assert.equal(states.length,3);let cases=0;
for(const zoom of [1,2.2,3,5,7,10])for(const [w,h] of [[360,460],[900,650]])for(const m of states){
 const f=focusAngles(m.point,3.7),cam=camera(f.yaw,f.pitch),radius=Math.min(w,h)*.43*zoom;
 const project=p=>{const q=cam.forward(p);return{x:w/2+q[0]*radius,y:h/2-q[1]*radius,z:q[2]};};
 const {placed}=layoutCanonMarkers(markers,project,{w,h},zoom,m.id);
 assert.ok(placed.some(x=>x.marker.id===m.id));
 for(const a of placed)for(const b of placed)if(a!==b)assert.ok(!(a.rect.x<b.rect.x+b.rect.w&&a.rect.x+a.rect.w>b.rect.x&&a.rect.y<b.rect.y+b.rect.h&&a.rect.y+a.rect.h>b.rect.y));
 cases++;
}
console.log(c.stats,"Marker cases:",cases);
