import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {timetable,journeys,modes} from './planner.mjs';
const read=async path=>JSON.parse(await readFile(new URL(path,import.meta.url),'utf8'));
const data=await read('./network.json'),net=timetable(data),ids=[...net.names.keys()];
const legacy=await read('../data/legacy-world.json');
assert.equal(legacy.locations.filter(l=>!l.parent&&net.names.get(l.id)===l.name).length,23);
assert.equal(legacy.locations.find(x=>x.id===8).name,'Valenthir docks');
assert.equal(net.names.get(48),'Valenthir Maritime Terminal');
assert.equal(journeys(net,48,'minutes',['ship']).get(68).fare,132);
assert.equal(journeys(net,1,'minutes',[]).size,0);
assert.equal(journeys(net,2,'minutes',['foot']).get(1).fare,0);
assert.equal(journeys(net,1).get(21).minutes,30);
assert.equal(journeys(net,1).get(21).fare,5015);
assert.equal(journeys(net,1,'minutes',['ship']).size,0);
let checks=0;
for(const key of ['minutes','fare','legs']){
 // Independent all-pairs minimum, primary criterion only.
 const d=ids.map((u,i)=>ids.map((v,j)=>i===j?0:Infinity));
 for(const [i,u] of ids.entries())for(const edge of net.adj.get(u)){
  const j=ids.indexOf(edge.to);
  d[i][j]=Math.min(d[i][j],key==='legs'?1:edge[key]);
 }
 for(let k=0;k<ids.length;k++)for(let i=0;i<ids.length;i++)for(let j=0;j<ids.length;j++)d[i][j]=Math.min(d[i][j],d[i][k]+d[k][j]);
 for(const [i,start] of ids.entries()){
  const routes=journeys(net,start,key);
  assert.equal(routes.size,ids.length-1);
  for(const [end,r] of routes){
   assert.equal(r[key],d[i][ids.indexOf(end)]);
   let here=start,minutes=0,fare=0;
   for(const e of r.path){assert.equal(e.from,here);here=e.to;minutes+=e.minutes;fare+=e.fare}
   assert.equal(here,end);assert.equal(minutes,r.minutes);assert.equal(fare,r.fare);checks++;
  }
 }
}
for(const mode of Object.keys(modes))for(const start of ids)for(const r of journeys(net,start,'minutes',[mode]).values())assert(r.path.every(e=>e.mode===mode));
console.log(checks,'directed itineraries checked across all three criteria');
