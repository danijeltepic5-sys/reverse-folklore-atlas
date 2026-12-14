import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {stopNetwork} from './planner.mjs';
const html=readFileSync('Imperial-Atlas-Continental.html','utf8');
function data(k){return JSON.parse(html.split('const '+k+'=')[1].split(';')[0])}
const src=data('RF2_ROUTES'),world=JSON.parse(html.match(/const RF2_WORLD=(.*?);(?:\r?\n|const )/)[1]);
const names=world.locations.filter(x=>!x.parent).map(x=>[x.id,x.name]);
const {net,services,plans}=stopNetwork(src,names);
const stations=new Map(world.locations.map(x=>[x.id,[x.lat,x.lon]]));
const rail=services.filter(r=>r.mode==='railway');
assert.equal(rail.length,191);
for(const r of rail){
 assert.deepEqual(r.geoPath[0],stations.get(r.a));
 assert.deepEqual(r.geoPath.at(-1),stations.get(r.b));
 assert(r.fare>=50&&r.fare<=100&&r.minutes>=4&&r.minutes<=5);
}
const ids=[...net.names.keys()],cost=Array.from({length:230},()=>Array(230).fill(Infinity));
for(const i of ids){
 cost[i][i]=0;
 for(const e of net.adj.get(i))if(['railway','ship','portal'].includes(e.mode))cost[i][e.to]=Math.min(cost[i][e.to],e.minutes);
}
for(const k of ids)for(const i of ids)for(const j of ids)cost[i][j]=Math.min(cost[i][j],cost[i][k]+cost[k][j]);
let count=0,max=0;
for(const i of ids)for(const j of ids)if(i!==j){
 const [p,alt]=plans(i,j);
 assert.equal(p.minutes,cost[i][j]);assert(Number.isFinite(p.minutes));assert.equal(p.path[0].from,i);assert.equal(p.path.at(-1).to,j);
 for(const option of [p,alt].filter(Boolean)){
  const legs=option.path;let price=0;
  for(const [n,e] of legs.entries()){
   if(n)assert.equal(e.from,legs[n-1].to);
   if(e.mode==='portal')assert(e.minutes===0&&e.fare===6000);if(e.mode==='ship')assert(e.fare>=500&&e.fare<=2500);
   price+=e.fare;
  }
  assert.equal(option.fare,price);
 }
 max=Math.max(max,p.legs);count++;
}
console.log({count,max,stops:ids.length,rail:rail.length,example:plans(1,20)[0]});
