// Canonical marker hierarchy, collision layout, and camera focus; independent of rendering.
export function buildCanonMarkers(canon){
 const {world,mesh,countries,provinces,locations}=canon;
 const markers=[];
 const norm=p=>{const d=Math.hypot(...p);return d?p.map(x=>x/d):null;};
 const centroid=(ids)=>{const p=[0,0,0];for(const i of ids){const q=mesh.vertices[i];for(let j=0;j<3;j++)p[j]+=q[j];}return norm(p);};
 const coordinate=(x)=>{if(!Number.isFinite(x.lat)||!Number.isFinite(x.lon))return null;const a=x.lat*Math.PI/180,b=x.lon*Math.PI/180;return [Math.cos(a)*Math.sin(b),Math.sin(a),Math.cos(a)*Math.cos(b)];};
 const stateMaps={Lumenaria:"https://reverse-folklore.forumotion.me/h16-kingdom-of-lumenaria",Nortfall:"https://reverse-folklore.forumotion.me/h18-nortfall-city-state",Karanthia:"https://reverse-folklore.forumotion.me/h20-teritory-of-karanthia"};
 const cityMaps={f9:"https://reverse-folklore.forumotion.me/h15-londra-interactive",f37:"https://reverse-folklore.forumotion.me/h17-nortfall-interactive",f50:"https://reverse-folklore.forumotion.me/h19-guild-state-of-karanthia"};
 for(const c of countries.values()){
  const ids=[];for(let i=0;i<world.owners.length;i++)if(world.owners[i]===c.id)ids.push(i);
  const p=centroid(ids);if(p)markers.push({id:"state:"+c.id,type:"state",symbol:"♜",recordId:c.id,name:c.short,point:p,color:c.color,priority:100,minZoom:0.7,mapUrl:stateMaps[c.short]||null});
 }
 for(const x of locations.values()){
  if(x.parent)continue;const point=coordinate(x);if(!point)continue;
  const seat=[...provinces.values()].find(p=>p.seat===x.name);
  const capital=Boolean(seat)||["capital","former-capital"].includes(x.kind);
  markers.push({id:"location:"+x.id,type:"location",symbol:capital?"◆":x.kind==="village"?"•":"◇",recordId:x.id,name:x.name,point,color:seat?countries.get(seat.country).color:"#c8b48a",priority:capital?80:x.kind==="village"?35:20,minZoom:capital?2.2:x.kind==="village"?5:7,mapUrl:cityMaps[x.source]||null});
 }
 return markers;
}

export function layoutCanonMarkers(markers,project,viewport,zoom,selected=null,previous=new Map(),measure=(name)=>name.length*7,obstacles=[]){
 const {w,h}=viewport,margin=6,placed=[],next=new Map();
 const ordered=markers.slice().sort((a,b)=>(b.id===selected?1000:b.priority)-(a.id===selected?1000:a.priority)||a.id.localeCompare(b.id));
 const overlap=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
 for(const m of ordered){
  const p=project(m.point);
  if(!p||p.z<0.10||!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<margin||p.x>w-margin||p.y<margin||p.y>h-margin)continue;
  const isSelected=m.id===selected;
  if(!isSelected&&zoom<m.minZoom-(previous.has(m.id)?.12:0))continue;
  const width=Math.min(w-2*margin,Math.max(44,measure(m.name)+42)),height=38;
  if(width<44)continue;
  const offsets=[[0,-27],[0,27],[width/2+12,0],[-width/2-12,0],[0,-56],[0,56]];
  const last=previous.get(m.id);
  const candidates=last!==undefined&&offsets[last]?[last,...offsets.map((_,i)=>i).filter(i=>i!==last)]:offsets.map((_,i)=>i);
  for(const k of candidates){
   const [dx,dy]=offsets[k],rect={x:p.x+dx-width/2,y:p.y+dy-height/2,w:width,h:height};
   if(rect.x<margin||rect.y<margin||rect.x+width>w-margin||rect.y+height>h-margin||placed.some(v=>overlap(rect,v.rect))||obstacles.some(v=>overlap(rect,v)))continue;
   placed.push({marker:m,point:p,rect,offset:k,opacity:Math.min(1,(p.z-0.10)/0.16)*(isSelected?1:Math.max(0,Math.min(1,(zoom-m.minZoom+0.20)/0.20)))});
   next.set(m.id,k);break;
  }
 }
 return {placed,previous:next};
}

export function focusAngles(point,currentYaw=0){
 const target=Math.atan2(point[0],point[2]),delta=Math.atan2(Math.sin(target-currentYaw),Math.cos(target-currentYaw));
 return {yaw:currentYaw+delta,pitch:Math.asin(Math.max(-1,Math.min(1,point[1])))};
}
