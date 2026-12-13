import assert from "node:assert/strict";
import {buildGlobe,validateGlobe} from "../src/globe.mjs";
import {makeTerrain,makeDrainage,validateTerrain} from "../src/terrain.mjs";
import {camera,clipHemisphere,pickCell} from "../src/camera.mjs";
const mesh=buildGlobe();validateGlobe(mesh);
for(let i=1;i<=24;i++){
 const seed="imperial-"+String(i).padStart(3,"0"),t=makeTerrain(mesh,seed);
 const result=validateTerrain(mesh,t,makeDrainage(mesh,t));
 assert.ok(result.landFraction>0.33&&result.landFraction<0.35);
 console.log(seed,result.landFraction,result.continents,result.largestLakeFraction,result.riverCells);
}
assert.deepEqual(makeTerrain(mesh),makeTerrain(mesh));
let tests=0;
for(let a=0;a<12;a++){
 const cam=camera(a*0.53,(a-5)*0.21);
 for(const cell of mesh.cells){
  const p=cam.forward(cell.center),q=cam.inverse(p);
  assert.ok(Math.hypot(...q.map((x,i)=>x-cell.center[i]))<1e-12);
  if(cell.id%37===0&&p[2]>0.001){assert.equal(pickCell(mesh,cam,p[0],p[1]),cell.id);tests++;}
 }
}
assert.equal(pickCell(mesh,camera(),2,0),-1);
assert.ok(clipHemisphere([[0,0,1],[1,0,0],[0,0.6,-0.8],[-1,0,0]]).every(p=>p[2]>=0));
console.log("Atlas II terrain + camera checks passed; "+tests+" picks.");
