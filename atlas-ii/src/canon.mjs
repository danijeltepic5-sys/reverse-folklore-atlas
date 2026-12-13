// Legacy world adapter: original cell identities, center positions, adjacency and political ownership.
// Dual boundaries reconstructed from quantized centers; original textured terrain is not replaced here.
export function loadLegacyGeography(data,world){
 if(data.schema!=="rf-atlas-ii-legacy-geography/v1"||world.schema!==1||data.worldRevision!==world.worldRevision||data.cellCount!==10242)throw Error("Incompatible canonical revision");
 const chars="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
 function decode(s){const out=new Uint8Array(s.length*3/4),lookup=new Uint8Array(128);for(let i=0;i<64;i++)lookup[chars.charCodeAt(i)]=i;let n=0;for(let i=0;i<s.length;i+=4){const v=(lookup[s.charCodeAt(i)]<<18)|(lookup[s.charCodeAt(i+1)]<<12)|(lookup[s.charCodeAt(i+2)]<<6)|lookup[s.charCodeAt(i+3)];out[n++]=v>>16;if(s[i+2]!=="=")out[n++]=v>>8;if(s[i+3]!=="=")out[n++]=v;}return out.slice(0,n);}
 const n=data.cellCount,coords=new DataView(decode(data.centers).buffer),rawNeighbors=new DataView(decode(data.neighbors).buffer),climate=decode(data.climate.data);
 if(coords.byteLength!==n*8||rawNeighbors.byteLength!==n*12||climate.length!==256*128*4)throw Error("Incomplete geography");
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=v=>{const d=Math.hypot(...v);if(!d)throw Error("Zero vector");return v.map(x=>x/d);},sub=(a,b)=>a.map((x,i)=>x-b[i]);
 const vertices=[],links=[],relief=new Float32Array(n);
 for(let i=0;i<n;i++){vertices.push(norm([coords.getInt16(i*8,true),coords.getInt16(i*8+2,true),coords.getInt16(i*8+4,true)]));relief[i]=coords.getUint16(i*8+6,true)/65535;const a=[];for(let j=0;j<6;j++){const x=rawNeighbors.getUint16(i*12+j*2,true);if(x!==65535)a.push(x);}if(new Set(a).size!==a.length||a.some(x=>x>=n||x===i))throw Error("Invalid legacy links");links.push(a);}
 const faces=[],incident=vertices.map(()=>[]);
 for(let i=0;i<n;i++)for(const j of links[i]){if(!links[j].includes(i))throw Error("Asymmetric legacy adjacency");if(j<=i)continue;for(const k of links[i])if(k>j&&links[j].includes(k)){const a=vertices[i],b=vertices[j],c=vertices[k];const f=dot(cross(sub(b,a),sub(c,a)),a)>0?[i,j,k]:[i,k,j];const id=faces.length;faces.push(f);for(const x of f)incident[x].push(id);}}
 const corners=faces.map(([a,b,c])=>norm(cross(sub(vertices[b],vertices[a]),sub(vertices[c],vertices[a]))));
 const cells=vertices.map((center,id)=>{const u=norm(cross(Math.abs(center[2])<.9?[0,0,1]:[0,1,0],center)),v=cross(center,u),angle=p=>Math.atan2(dot(p,v),dot(p,u)),cornerIds=incident[id].sort((a,b)=>angle(corners[a])-angle(corners[b])),neighbors=cornerIds.map((f,k)=>faces[f].find(x=>x!==id&&faces[cornerIds[(k+1)%cornerIds.length]].includes(x)));if(neighbors.length!==links[id].length||neighbors.some(x=>!links[id].includes(x))||new Set(neighbors).size!==neighbors.length)throw Error("Legacy ring mismatch "+id);return {id,center,cornerIds,neighbors};});
 const mesh={level:5,vertices,faces,corners,cells,worldRevision:data.worldRevision};
 const land=new Uint8Array(n),temperature=new Float32Array(n),moisture=new Float32Array(n),regime=new Uint8Array(n),area=new Float64Array(n);
 function climateAt(lat,lon){const x=Math.floor((((lon+180)%360+360)%360)/360*256),y=Math.max(0,Math.min(127,Math.floor((90-lat)/180*128))),i=(y*256+x)*4;return {regime:climate[i],temperature:climate[i+1]/2-50,moisture:climate[i+2]/255,land:climate[i+3]>0};}
 for(const c of cells){const i=c.id,p=c.center,g=climateAt(Math.asin(p[1])*180/Math.PI,Math.atan2(p[0],p[2])*180/Math.PI);land[i]=Number(g.land);temperature[i]=g.temperature;moisture[i]=g.moisture;regime[i]=g.regime;for(let j=0;j<c.cornerIds.length;j++){const a=corners[c.cornerIds[j]],b=corners[c.cornerIds[(j+1)%c.cornerIds.length]];area[i]+=2*Math.atan2(Math.abs(dot(p,cross(a,b))),1+dot(p,a)+dot(a,b)+dot(b,p));}}
 if(world.owners.length!==n||world.provinceOwners.length!==n)throw Error("Ownership array mismatch");
 const idMap=records=>{const m=new Map();for(const x of records){if(!Number.isSafeInteger(x.id)||x.id<1||m.has(x.id))throw Error("Duplicate/invalid canon ID");m.set(x.id,x);}return m;};
 const countries=idMap(world.countries),provinces=idMap(world.provinces),locations=idMap(world.locations),routes=idMap(world.routes);
 for(const p of provinces.values())if(!countries.has(p.country))throw Error("Unknown province country");
 for(let i=0;i<n;i++){const o=world.owners[i],p=world.provinceOwners[i];if(o&&!countries.has(o)||p&&(!provinces.has(p)||provinces.get(p).country!==o))throw Error("Invalid territorial record "+i);}
 for(const x of locations.values()){const visited=new Set([x.id]);let p=x.parent;while(p){if(visited.has(p)||!locations.has(p))throw Error("Invalid location hierarchy");visited.add(p);p=locations.get(p).parent;}}
 for(const r of routes.values())if(!locations.has(r.from)||!locations.has(r.to))throw Error("Unknown route endpoint");
 const stats={cells:n,countries:countries.size,provinces:provinces.size,locations:locations.size,routes:routes.size,landFraction:area.reduce((s,a,i)=>s+a*land[i],0)/area.reduce((a,b)=>a+b,0),ownership:[...countries.values()].map(c=>({id:c.id,name:c.name,cells:world.owners.filter(x=>x===c.id).length})),provinceCells:world.provinceOwners.filter(Boolean).length,ownedWaterCells:world.owners.filter((x,i)=>x&&!land[i]).length};
 return {mesh,world,land,relief,temperature,moisture,regime,area,countries,provinces,locations,routes,climateAt,stats};
}
