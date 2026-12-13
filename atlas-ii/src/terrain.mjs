// Atlas II provisional terrain and hydrology. Climate and runoff are visual proxies.
export function makeTerrain(mesh, seed="imperial-001", options={}) {
 const {cells,corners}=mesh,n=cells.length, target=options.landFraction??0.34,count=options.continents??6;
 if(!Number.isFinite(target)||target<0.2||target>0.48||!Number.isInteger(count)||count<3||count>9)throw new RangeError("Invalid world options");
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=v=>{const d=Math.hypot(...v);return v.map(x=>x/d);};
 let hash=2166136261;for(const ch of String(seed)){hash^=ch.codePointAt(0);hash=Math.imul(hash,16777619);}
 const seedHash=hash>>>0;let state=seedHash;
 const rnd=()=>{state=(state+0x6D2B79F5)|0;let t=state;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
 const sphere=()=>{const z=2*rnd()-1,t=rnd()*Math.PI*2,r=Math.sqrt(1-z*z);return [r*Math.cos(t),r*Math.sin(t),z];};
 const lattice=(x,y,z,s)=>{let h=seedHash^Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(z,1274126177)^Math.imul(s,1597334677);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/2147483648-1;};
 const noise=(p,f,s)=>{const q=p.map(x=>x*f),i=q.map(Math.floor),w=q.map((x,k)=>{let t=x-i[k];return t*t*(3-2*t);});let v=0;for(let a=0;a<2;a++)for(let b=0;b<2;b++)for(let c=0;c<2;c++)v+=lattice(i[0]+a,i[1]+b,i[2]+c,s)*(a?w[0]:1-w[0])*(b?w[1]:1-w[1])*(c?w[2]:1-w[2]);return v;};
 const fbm=(p,s)=>0.57*noise(p,3,s)+0.27*noise(p,7,s+1)+0.11*noise(p,15,s+2)+0.05*noise(p,32,s+3);
 const plates=[];
 for(let i=0;i<count;i++){let best,bestSep=-Infinity;for(let t=0;t<70;t++){const q=sphere(),sep=plates.length?Math.min(...plates.map(a=>Math.acos(clamp(dot(a.p,q),-1,1)))):Math.PI;if(sep>bestSep){best=q;bestSep=sep;}if(sep>1.05){best=q;break;}}
 const p=best,u0=norm(cross(Math.abs(p[2])>0.9?[0,1,0]:[0,0,1],p)),v0=cross(p,u0),ang=rnd()*Math.PI*2,u=u0.map((x,k)=>x*Math.cos(ang)+v0[k]*Math.sin(ang)),v=cross(p,u);plates.push({p,u,v,a:0.50+rnd()*0.36,b:0.30+rnd()*0.30,bias:(rnd()-0.5)*0.22});}
 const score=new Float64Array(n),area=new Float64Array(n);
 for(const c of cells){const p=c.center,q=norm(p.map((x,k)=>x+0.16*noise(p,3,30+k)));let core=-10;
 for(const a of plates){const d=Math.acos(clamp(dot(q,a.p),-1,1)),s=Math.sin(d),f=s>1e-8?d/s:1;core=Math.max(core,d>2.5?-10:1-Math.hypot(dot(q,a.u)*f/a.a,dot(q,a.v)*f/a.b)+a.bias);}
 score[c.id]=core+0.53*fbm(p,60)+0.10*noise(p,29,83);let sum=0;
 for(let j=0;j<c.cornerIds.length;j++){const a=corners[c.cornerIds[j]],b=corners[c.cornerIds[(j+1)%c.cornerIds.length]];sum+=2*Math.atan2(Math.abs(dot(p,cross(a,b))),1+dot(p,a)+dot(a,b)+dot(b,p));}area[c.id]=sum;}
 const rank=Array.from({length:n},(_,i)=>i).sort((a,b)=>score[b]-score[a]||a-b),land=new Uint8Array(n),totalArea=area.reduce((a,b)=>a+b,0);
 let covered=0,cutoff=0;for(const id of rank){if(covered>=target*totalArea)break;land[id]=1;covered+=area[id];cutoff=score[id];}
 function components(mask,value){const seen=new Uint8Array(n),out=[];for(let i=0;i<n;i++)if(mask[i]===value&&!seen[i]){const ids=[i];seen[i]=1;let size=0;for(let k=0;k<ids.length;k++){const id=ids[k];size+=area[id];for(const j of cells[id].neighbors)if(mask[j]===value&&!seen[j]){seen[j]=1;ids.push(j);}}out.push({ids,area:size});}return out.sort((a,b)=>b.area-a.area||a.ids[0]-b.ids[0]);}
 let filled=0,removed=0;for(const g of components(land,1))if(g.ids.length<=2&&g.area<totalArea*0.001){for(const id of g.ids)land[id]=0;removed+=g.ids.length;}
 const maxLakeArea=totalArea*0.00065;for(const g of components(land,0).slice(1))if(g.area>maxLakeArea){for(const id of g.ids)land[id]=1;filled+=g.ids.length;}
 const water=components(land,0),groups=components(land,1),ocean=new Uint8Array(n),continent=new Int32Array(n).fill(-1);
 for(const id of water[0].ids)ocean[id]=1;groups.forEach((g,k)=>{for(const id of g.ids)continent[id]=k;});
 const distance=new Int32Array(n).fill(-1),queue=[];for(let i=0;i<n;i++)if(!land[i]){distance[i]=0;queue.push(i);}
 for(let k=0;k<queue.length;k++)for(const j of cells[queue[k]].neighbors)if(distance[j]<0){distance[j]=distance[queue[k]]+1;queue.push(j);}
 const elevation=new Float64Array(n),temperature=new Float32Array(n),moisture=new Float32Array(n),biome=new Array(n);
 for(const c of cells){const i=c.id,p=c.center,lat=Math.abs(Math.asin(p[1]))/(Math.PI/2);
 if(land[i]){const ridge=Math.pow(Math.max(0,1-Math.abs(noise(p,6,100))*2),3),uplift=clamp(0.5+noise(p,4,101)*1.3,0,1),inland=1-Math.exp(-distance[i]/7);elevation[i]=Math.round(25+inland*(280+550*Math.max(0,score[i]-cutoff)+3800*ridge*uplift)+180*Math.max(0,noise(p,21,102)));}
 else elevation[i]=ocean[i]?-Math.round(30+Math.min(5500,Math.max(0,cutoff-score[i])*2300)):0;
 temperature[i]=28-48*lat-0.006*Math.max(0,elevation[i])+5*noise(p,4,111);
 moisture[i]=clamp(0.68-0.30*Math.exp(-Math.pow((lat-0.33)/0.15,2))-0.013*distance[i]+0.37*noise(p,5,112),0,1);
 biome[i]=!land[i]?(ocean[i]?"ocean":"lake"):elevation[i]>2500?"alpine":temperature[i]<-8?"ice":temperature[i]<3?"tundra":moisture[i]<0.25?"desert":moisture[i]<0.43?"grassland":temperature[i]>20&&moisture[i]>0.68?"tropical":"forest";}
 const statistics={seed:String(seed),landFraction:groups.reduce((a,g)=>a+g.area,0)/totalArea,landCells:land.reduce((a,b)=>a+b,0),continents:groups.filter(g=>g.area>totalArea*0.008).length,landComponents:groups.length,largestLandFraction:(groups[0]?.area??0)/totalArea,lakes:water.length-1,largestLakeFraction:(water[1]?.area??0)/totalArea,filledInlandSeaCells:filled,removedTinyIslandCells:removed,areaSteradians:totalArea};
 return {seed:String(seed),land,ocean,continent,area,elevation,temperature,moisture,biome,distance,statistics};
}

export function makeDrainage(mesh,t){
 const {cells}=mesh,{land,elevation,area,moisture}=t,n=cells.length,downstream=new Int32Array(n).fill(-1),filledElevation=new Float64Array(elevation),seen=new Uint8Array(n),flow=new Float64Array(n),order=[],heap=[];
 const less=(a,b)=>filledElevation[a]<filledElevation[b]||(filledElevation[a]===filledElevation[b]&&a<b);
 function push(x){let i=heap.length;heap.push(x);while(i){let p=(i-1)>>1;if(!less(x,heap[p]))break;heap[i]=heap[p];i=p;}heap[i]=x;}
 function pop(){const root=heap[0],x=heap.pop();if(heap.length){let i=0;while(2*i+1<heap.length){let j=2*i+1;if(j+1<heap.length&&less(heap[j+1],heap[j]))j++;if(!less(heap[j],x))break;heap[i]=heap[j];i=j;}heap[i]=x;}return root;}
 for(let i=0;i<n;i++){if(!land[i]){seen[i]=1;push(i);}else flow[i]=area[i]*(0.2+moisture[i]);}
 while(heap.length){const i=pop();order.push(i);for(const j of cells[i].neighbors)if(!seen[j]){seen[j]=1;downstream[j]=i;filledElevation[j]=Math.max(elevation[j],filledElevation[i]+0.001);push(j);}}
 if(order.length!==n)throw new Error("Incomplete drainage graph");
 for(let k=order.length-1;k>=0;k--){const i=order[k],d=downstream[i];if(d>=0)flow[d]+=flow[i];}
 const river=new Uint8Array(n);for(let i=0;i<n;i++)if(land[i]&&flow[i]>0.013)river[i]=1;return {downstream,filledElevation,flow,river,order};
}

export function validateTerrain(mesh,t,d){
 const n=mesh.cells.length,assert=(c,m)=>{if(!c)throw new Error(m);};
 assert(Math.abs(t.statistics.areaSteradians-4*Math.PI)<1e-8,"Spherical area");assert(t.statistics.landFraction>=0.19&&t.statistics.landFraction<=0.53,"Land fraction");assert(t.statistics.largestLakeFraction<=0.00065+1e-12,"Oversized enclosed water");assert(t.ocean.some(x=>x===1),"Ocean exists");
 const start=t.ocean.indexOf(1),seen=new Set([start]),q=[start];for(let k=0;k<q.length;k++)for(const j of mesh.cells[q[k]].neighbors)if(t.ocean[j]&&!seen.has(j)){seen.add(j);q.push(j);}assert(seen.size===t.ocean.reduce((a,b)=>a+b,0),"Connected ocean");
 let runoff=0,received=0;for(let i=0;i<n;i++){assert(Number.isFinite(t.elevation[i])&&Number.isFinite(t.temperature[i])&&Number.isFinite(t.moisture[i])&&Number.isFinite(d.flow[i]),"Finite terrain");
 if(t.land[i]){const j=d.downstream[i];assert(mesh.cells[i].neighbors.includes(j),"Downstream adjacency");assert(d.filledElevation[i]>d.filledElevation[j],"Acyclic descending drainage");assert(d.flow[j]+1e-12>=d.flow[i],"Accumulation");assert(t.elevation[i]>0&&!t.ocean[i],"Land consistency");runoff+=t.area[i]*(0.2+t.moisture[i]);}else{assert(d.downstream[i]===-1&&t.elevation[i]<=0,"Water sink");received+=d.flow[i];}}
 assert(Math.abs(runoff-received)<1e-9,"Runoff conservation");return {...t.statistics,riverCells:d.river.reduce((a,b)=>a+b,0)};
}
