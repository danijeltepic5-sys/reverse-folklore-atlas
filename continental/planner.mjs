// Compact read-only timetable. No world ownership or map coordinates cross revisions.
export const modes={railway:'Rail',ship:'Ship',foot:'Walk',carriage:'Carriage',portal:'Portal'};
export function timetable(data){
 const names=new Map(data.sites),adj=new Map([...names.keys()].map(id=>[id,[]]));
 if(names.size!==179||![444,481].includes(data.offers.length))throw Error('Incomplete continental timetable');
 for(const [a,b,mode,minutes,fare,km] of data.offers){
  if(!adj.has(a)||!adj.has(b)||a===b||!Object.hasOwn(modes,mode)||![minutes,fare,km].every(x=>Number.isFinite(x)&&x>=0)||(!minutes&&mode!=='portal'))throw Error('Invalid connection');
  for(const [from,to] of [[a,b],[b,a]])adj.get(from).push({from,to,mode,minutes,fare,km});
 }
 return {names,adj};
}
// Lexicographic Dijkstra. No arbitrary money-to-time conversion or invented interchange fee.
export function journeys(net,start,by='minutes',allowed=Object.keys(modes)){
 const keys=by==='km'?['km','minutes','fare']:by==='legs'?['legs','minutes','fare']:by==='fare'?['fare','minutes','legs']:['minutes','fare','legs'];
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
 const sea=routes.filter(r=>r.mode==='ship').map(r=>r.km),lo=Math.min(...sea),hi=Math.max(...sea);
 const services=routes.filter(r=>!bypass(r)).map(r=>{
  const d=r.km,t=(d-lo)/(hi-lo);
  switch(r.mode){
   case 'railway':return {...r,minutes:d<=900?4:5,fare:Math.min(100,Math.max(50,Math.round((42+d/16)/5)*5))};
   case 'ship':return {...r,minutes:2+Math.round(t*6),fare:500+25*Math.round(80*t)};
   case 'portal':return {...r,minutes:0,fare:6000};
   case 'foot':return {...r,minutes:Math.max(5,Math.round(d/50)),fare:0};
   case 'carriage':return {...r,minutes:Math.max(5,Math.round(d/90)),fare:Math.max(20,Math.ceil(d/30))};
   default:throw Error('Unknown service');
  }
 });
 const net=timetable({sites,offers:services.map(r=>[r.a,r.b,r.mode,r.minutes,r.fare,r.km])});
 const cache=new Map();
 function plans(from,to,shortest=false){
  const all=['railway','ship','portal'],surface=['railway','ship'];
  if(!cache.has(from)){
   const options=[['Fastest','minutes',all],['Shortest','km',all],['Surface','minutes',surface],['Economy','fare',surface]];
   cache.set(from,options.map(([label,key,m])=>[label,journeys(net,from,key,m)]));
   if(cache.size>5)cache.delete(cache.keys().next().value);
  }
  const found=[],seen=new Set();
  for(const i of shortest?[1,0,2,3]:[0,2,3,1]){
   const [label,index]=cache.get(from)[i],trip=index.get(to);
   if(!trip)continue;
   const key=trip.path.map(e=>e.mode+e.to).join('/');
   if(!seen.has(key)){found.push({...trip,label});seen.add(key)}
  }
  return found;
 }
 return {net,bypass,services,plans,reachable:from=>{plans(from,from);return cache.get(from)[1][1]}};
}
