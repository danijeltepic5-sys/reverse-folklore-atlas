import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {loadLegacyGeography} from "../src/canon.mjs";
import {buildSurfaceTile,sharedCornerRelief} from "../src/surface.mjs";
import {makePackedGeometry} from "../src/renderer.mjs";
const load=async name=>JSON.parse(await readFile(new URL("../data/"+name+".json",import.meta.url),"utf8"));
const canon=loadLegacyGeography(await load("legacy-geography"),await load("legacy-world"));
const mesh=canon.mesh,tile=buildSurfaceTile();
assert.equal(tile.length,65536);
assert.deepEqual(tile,buildSurfaceTile());
assert.throws(()=>buildSurfaceTile(100),RangeError);
for(let ch=0;ch<3;ch++){
 let wrap=0,inner=0,lo=255,hi=0;
 for(let y=0;y<128;y++)for(let x=0;x<128;x++){
  const v=tile[(y*128+x)*4+ch];
  lo=Math.min(lo,v);hi=Math.max(hi,v);
  const dx=Math.abs(v-tile[(y*128+(x+1)%128)*4+ch]),dy=Math.abs(v-tile[(((y+1)%128)*128+x)*4+ch]);
  if(x===127||y===127)wrap=Math.max(wrap,dx,dy);else inner=Math.max(inner,dx,dy);
 }
 assert.ok(hi-lo>50&&wrap<=inner+2);
}
const relief=sharedCornerRelief(mesh,canon),geo=makePackedGeometry(mesh,mesh.cells.map(()=>"#527864"),canon);
assert.equal(geo.count/3,61440);assert.equal(geo.buffer.byteLength,3686400);
const bytes=new Uint8Array(geo.buffer),view=new DataView(geo.buffer);let offset=0;
const coast=new Set(),shared=new Map();
for(const c of mesh.cells){
 for(let k=0;k<c.cornerIds.length;k++){
  const ids=[null,c.cornerIds[k],c.cornerIds[(k+1)%c.cornerIds.length]],points=[c.center,mesh.corners[ids[1]],mesh.corners[ids[2]]];
  for(let j=0;j<3;j++){
   for(let d=0;d<3;d++)assert.equal(view.getFloat32(offset+4*d,true),Math.fround(points[j][d]));
   assert.equal(bytes[offset+18],canon.land[c.id]?255:0);
   if(j===0)assert.equal(bytes[offset+19],canon.land[c.id]?Math.round(canon.relief[c.id]*255):0);
   else {const id=ids[j],h=bytes[offset+19];assert.equal(h,Math.round(relief[id]*255));if(shared.has(id))assert.equal(h,shared.get(id));shared.set(id,h);if(!canon.land[c.id])coast.add(id);}
   offset+=20;
  }
 }
}
for(const id of coast)assert.equal(relief[id],0);
assert.equal(shared.size,mesh.corners.length);
console.log("Surface checks passed",{cells:mesh.cells.length,sharedCorners:shared.size,waterCorners:coast.size,triangles:geo.count/3,textureBytes:87380});
