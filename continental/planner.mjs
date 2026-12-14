// Compact read-only timetable. No world ownership or map coordinates cross revisions.
export const modes={railway:'Rail',ship:'Ship',foot:'Walk',carriage:'Carriage',portal:'Portal'};
export function timetable(data){
 const names=new Map(data.sites),adj=new Map([...names.keys()].map(id=>[id,[]]));
 if(names.size!==179||![444,481].includes(data.offers.length))throw Error('Incomplete continental timetable');
 for(const [a,b,mode,minutes,fare,km] of data.offers){
  if(!adj.has(a)||!adj.has(b)||a===b||!Object.hasOwn(modes,mode)||![minutes,fare,km].every(x=>Number.isFinite(x)&&x>=0)||!minutes)throw Error('Invalid connection');
  for(const [from,to] of [[a,b],[b,a]])adj.get(from).push({from,to,mode,minutes,fare,km});
 }
 return {names,adj};
}
// Lexicographic Dijkstra. No arbitrary money-to-time conversion or invented interchange fee.
export function journeys(net,start,by='minutes',allowed=Object.keys(modes)){
 const keys=by==='legs'?['legs','minutes','fare']:by==='fare'?['fare','minutes','legs']:['minutes','fare','legs'];
 const compare=(a,b)=>{for(const k of keys)if(a[k]!==b[k])return a[k]-b[k];return 0};
 const best=new Map([[start,{to:start,minutes:0,fare:0,km:0,legs:0,path:[]}]]),done=new Set();
 while(true){
  let u;
  for(const x of best.values())if(!done.has(x.to)&&(!u||compare(x,u)<0))u=x;
  if(!u)break;
  done.add(u.to);
  for(const e of net.adj.get(u.to)){
   if(!allowed.includes(e.mode)||done.has(e.to))continue;
   const next={to:e.to,minutes:u.minutes+e.minutes,fare:u.fare+e.fare,km:u.km+e.km,legs:u.legs+1,path:[...u.path,e]};
   if(!best.has(e.to)||compare(next,best.get(e.to))<0)best.set(e.to,next);
  }
 }
 best.delete(start);return best;
}

// Replace each express overlay by its consecutive stopping sections.
export function stopNetwork(routes,sites){
 const rail=routes.filter(r=>r.mode==='railway'),main=new Set(rail.filter(r=>r.render!==false).flatMap(r=>[r.a,r.b]));
 const links=new Map(),pair=(a,b)=>Math.min(a,b)+'/'+Math.max(a,b),skip=new Set();
 for(const r of rail.filter(r=>r.render===false)){
  for(const [a,b] of [[r.a,r.b],[r.b,r.a]]){
   if(!links.has(a))links.set(a,[]);
   links.get(a).push(b);
  }
 }
 for(const a of main)for(const first of links.get(a)||[]){
  let last=a,b=first,n=0;
  while(!main.has(b)){
   const row=links.get(b);
   if(row?.length!==2||++n>links.size)throw Error('Invalid station chain');
   [last,b]=[b,row.find(x=>x!==last)];
  }
  skip.add(pair(a,b));
 }
 const bypass=r=>r.mode==='railway'&&skip.has(pair(r.a,r.b));
 // Rail is billed per started 20 km per section. Retain each published sea
 // tariff (which includes passage time) and the fixed portal charge.
 const services=routes.filter(r=>!bypass(r)).map(r=>r.mode==='railway'?{...r,fare:Math.ceil(r.km/20)}:r);
 const net=timetable({sites,offers:services.map(r=>[r.a,r.b,r.mode,r.minutes,r.fare,r.km])});
 const cache=new Map();
 function plans(from,to){
  if(!cache.has(from))cache.set(from,[journeys(net,from,'minutes',['railway','ship','portal']),journeys(net,from,'minutes',['railway','ship'])]);
  return cache.get(from).map(m=>m.get(to)).filter((x,i,a)=>x&&(!i||a[0].path.some(e=>e.mode==='portal')));
 }
 return {net,bypass,services,plans};
}
