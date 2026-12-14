// Compact read-only timetable. No world ownership or map coordinates cross revisions.
export const modes={railway:'Rail',ship:'Ship',foot:'Walk',carriage:'Carriage',portal:'Portal'};
export function timetable(data){
 const names=new Map(data.sites),adj=new Map([...names.keys()].map(id=>[id,[]]));
 if(names.size!==179||data.offers.length!==481)throw Error('Incomplete continental timetable');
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
