// Canonical destination hierarchy and non-transactional transport previews.
export function locationPath(canon,id){
 const path=[],seen=new Set();let node=canon.locations.get(id);
 while(node){if(seen.has(node.id))throw Error("Circular location hierarchy");seen.add(node.id);path.unshift(node);if(!node.parent)break;node=canon.locations.get(node.parent);if(!node)throw Error("Missing parent");}
 if(!path.length)throw Error("Unknown destination "+id);return path;
}

export function destinationDetails(canon,id){
 const path=locationPath(canon,id),record=path[path.length-1],children=[...canon.locations.values()].filter(x=>x.parent===id);
 const routes=[...canon.routes.values()].filter(r=>r.from===id||r.to===id).map(r=>({...r,other:canon.locations.get(r.from===id?r.to:r.from)}));
 return {record,path,children,routes,root:path[0]};
}

export function routePoints(canon,route,segments=32){
 const coord=x=>{if(!Number.isFinite(x?.lat)||!Number.isFinite(x?.lon))return null;const lat=x.lat*Math.PI/180,lon=x.lon*Math.PI/180;return [Math.cos(lat)*Math.sin(lon),Math.sin(lat),Math.cos(lat)*Math.cos(lon)];};
 const a=coord(canon.locations.get(route.from)),b=coord(canon.locations.get(route.to));if(!a||!b)return [];
 const d=Math.max(-1,Math.min(1,a.reduce((s,x,i)=>s+x*b[i],0))),theta=Math.acos(d);if(theta<1e-8)return [a,b];if(Math.PI-theta<1e-8)return [];
 return Array.from({length:segments+1},(_,i)=>{const t=i/segments;return a.map((x,j)=>(Math.sin((1-t)*theta)*x+Math.sin(t*theta)*b[j])/Math.sin(theta));});
}

export function projectedRoute(points,project,viewport){
 const parts=[];let part=[];
 for(const p of points){const q=project(p);if(q&&q.z>0.03&&Number.isFinite(q.x)&&Number.isFinite(q.y)){
   part.push(q);
 }else{if(part.length>1)parts.push(part);part=[];}}
 if(part.length>1)parts.push(part);
 // SVG viewport handles clipping; do not join disconnected visible sections.
 return parts.map(p=>p.map((q,i)=>(i?"L":"M")+q.x.toFixed(2)+" "+q.y.toFixed(2)).join(" ")).join(" ");
}
