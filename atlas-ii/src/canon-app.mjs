import {loadLegacyGeography} from "./canon.mjs";
import {camera,clipHemisphere,pickCell} from "./camera.mjs";
import {buildCanonMarkers,layoutCanonMarkers,focusAngles} from "./markers.mjs";
const $=id=>document.getElementById(id),canvas=$("map"),ctx=canvas.getContext("2d",{alpha:false});
const [GEOGRAPHY,WORLD]=await Promise.all(["legacy-geography","legacy-world"].map(async name=>{const r=await fetch(new URL("../data/"+name+".json",import.meta.url));if(!r.ok)throw Error("Cannot load "+name);return r.json();}));
const canon=loadLegacyGeography(GEOGRAPHY,WORLD),{mesh,world,countries,locations}=canon,markers=buildCanonMarkers(canon);
let yaw=-.9,pitch=.48,zoom=1,targetZoom=1,selected=null,prev=new Map(),shown=[],frame=0,anim=null,view=null,activePointer=null;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
const palette=mesh.cells.map(c=>{const i=c.id,owner=countries.get(world.owners[i]);if(owner)return owner.color;if(!canon.land[i])return "#365662";const h=canon.relief[i],m=canon.moisture[i];return "rgb("+[Math.round(100+85*h+25*(1-m)),Math.round(125+55*h),Math.round(88+60*h)].join(",")+")";});
function request(){if(!frame)frame=requestAnimationFrame(draw);}
function resize(){const b=canvas.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(b.width*d);canvas.height=Math.round(b.height*d);view={w:b.width,h:b.height,d};request();}
function draw(t){
 frame=0;if(!view)return;
 if(anim){const u=clamp((t-anim.start)/anim.duration,0,1),s=u*u*(3-2*u);yaw=anim.yaw0+(anim.yaw1-anim.yaw0)*s;pitch=anim.pitch0+(anim.pitch1-anim.pitch0)*s;zoom=anim.zoom0+(anim.zoom1-anim.zoom0)*s;if(u===1){targetZoom=zoom;anim=null;}}
 else if(Math.abs(targetZoom-zoom)>.001)zoom=reduced?targetZoom:zoom+(targetZoom-zoom)*.22;else zoom=targetZoom;
 const {w,h,d}=view,r=Math.min(w,h)*.43*zoom,cam=camera(yaw,pitch),corners=mesh.corners.map(p=>cam.forward(p));
 const project=p=>{const q=cam.forward(p);return{x:w/2+q[0]*r,y:h/2-q[1]*r,z:q[2]};};
 const xy=p=>[w/2+p[0]*r,h/2-p[1]*r];
 ctx.setTransform(d,0,0,d,0,0);ctx.fillStyle="#142522";ctx.fillRect(0,0,w,h);ctx.save();ctx.beginPath();ctx.arc(w/2,h/2,r,0,Math.PI*2);ctx.clip();
 for(const c of mesh.cells){const raw=c.cornerIds.map(j=>corners[j]);if(raw.every(p=>p[2]<0))continue;const poly=raw.every(p=>p[2]>=0)?raw:clipHemisphere(raw);if(poly.length<3)continue;ctx.beginPath();poly.forEach((p,i)=>i?ctx.lineTo(...xy(p)):ctx.moveTo(...xy(p)));ctx.closePath();ctx.fillStyle=palette[c.id];ctx.strokeStyle=palette[c.id];ctx.lineWidth=.65;ctx.fill();ctx.stroke();}
 ctx.restore();ctx.beginPath();ctx.arc(w/2,h/2,r,0,Math.PI*2);ctx.strokeStyle="#b69d68";ctx.lineWidth=1;ctx.stroke();
 ctx.font="12px Georgia";const result=layoutCanonMarkers(markers,project,{w,h},zoom,selected,prev,s=>ctx.measureText(s).width);prev=result.previous;shown=result.placed;
 const layer=$("markers");const current=new Set(shown.map(p=>p.marker.id));
 for(const el of layer.children){if(!current.has(el.dataset.marker)){el.style.opacity="0";el.style.pointerEvents="none";el.tabIndex=-1;el.setAttribute("aria-hidden","true");}}
 for(const p of shown){let el=[...layer.children].find(e=>e.dataset.marker===p.marker.id);if(!el){el=document.createElement("button");el.type="button";el.className="marker";el.dataset.marker=p.marker.id;el.textContent=p.marker.name;el.onclick=()=>selectMarker(p.marker,true);layer.append(el);}el.style.left=p.rect.x+"px";el.style.top=p.rect.y+"px";el.style.width=p.rect.w+"px";el.style.height=p.rect.h+"px";el.style.setProperty("--accent",p.marker.color);el.style.opacity=String(p.opacity);el.style.pointerEvents="auto";el.tabIndex=0;el.removeAttribute("aria-hidden");el.setAttribute("aria-pressed",String(selected===p.marker.id));}
 if(anim||Math.abs(targetZoom-zoom)>.001)request();
}
function link(parent,label,url){if(!url)return;let u;try{u=new URL(url);}catch{return;}if(u.origin!=="https://reverse-folklore.forumotion.me")return;const a=document.createElement("a");a.href=u.href;a.target="_blank";a.rel="noopener";a.textContent=label;parent.append(a);}
function selectMarker(m,focus){
 selected=m.id;const d=$("dossier"),heading=$("name"),body=$("info"),actions=$("actions");body.replaceChildren();actions.replaceChildren();
 const rec=m.type==="state"?countries.get(m.recordId):locations.get(m.recordId);heading.textContent=rec.name;
 const p=document.createElement("p");p.textContent=m.type==="state"?[rec.government,rec.leader].filter(Boolean).join(" · "):rec.description||rec.kind;body.append(p);
 if(m.type==="state"){link(actions,"Open state map",m.mapUrl);const seats=markers.filter(x=>x.type==="location"&&[...canon.provinces.values()].some(p=>p.country===rec.id&&p.seat===x.name));for(const x of seats){const b=document.createElement("button");b.textContent=x.name;b.onclick=()=>selectMarker(x,true);actions.append(b);}}
 else {link(actions,"Open location",rec.url);link(actions,"Open city map",m.mapUrl);for(const x of locations.values())if(x.parent===rec.id){const b=document.createElement("button");b.textContent=x.name;b.onclick=()=>{heading.textContent=x.name;body.textContent=x.description||x.kind;actions.replaceChildren();link(actions,"Open location",x.url);const back=document.createElement("button");back.textContent="Back to "+rec.name;back.onclick=()=>selectMarker(m,false);actions.append(back);};actions.append(b);}}
 d.hidden=false;
 if(focus){const f=focusAngles(m.point,yaw),end=Math.max(zoom,m.type==="state"?2.4:5);if(reduced){yaw=f.yaw;pitch=f.pitch;zoom=targetZoom=end;anim=null;}else anim={start:performance.now(),duration:650,yaw0:yaw,yaw1:f.yaw,pitch0:pitch,pitch1:f.pitch,zoom0:zoom,zoom1:end};}
 request();
}
function close(){selected=null;$("dossier").hidden=true;request();}
for(const m of markers.filter(m=>m.type==="state")){const b=document.createElement("button");b.textContent=m.name;b.style.setProperty("--accent",m.color);b.onclick=()=>selectMarker(m,true);$("states").append(b);}
$("close").onclick=close;
function changeZoom(f){anim=null;targetZoom=clamp(targetZoom*f,.8,9);request();}
$("in").onclick=()=>changeZoom(1.3);$("out").onclick=()=>changeZoom(1/1.3);
$("reset").onclick=()=>{anim=null;yaw=-.9;pitch=.48;zoom=targetZoom=1;close();};
const pointers=new Map();let gesture=false,pinch=0;
const dist=()=>{const [a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y);};
canvas.addEventListener("pointerdown",e=>{if(e.pointerType==="mouse"&&e.button!==0)return;anim=null;targetZoom=zoom;canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===1){gesture=false;activePointer={x:e.clientX,y:e.clientY};}else{gesture=true;if(pointers.size===2)pinch=dist();}});
canvas.addEventListener("pointermove",e=>{const p=pointers.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===1){if(Math.hypot(e.clientX-activePointer.x,e.clientY-activePointer.y)>5)gesture=true;if(gesture){const r=Math.min(view.w,view.h)*.43*zoom;yaw-=dx/r;pitch=clamp(pitch-dy/r,-Math.PI/2,Math.PI/2);}}else if(pointers.size===2){const q=dist();if(pinch>0)zoom=targetZoom=clamp(zoom*q/pinch,.8,9);pinch=q;}request();});
function end(e,cancel){if(!pointers.has(e.pointerId))return;const single=pointers.size===1;pointers.delete(e.pointerId);if(!cancel&&single&&!gesture){const b=canvas.getBoundingClientRect(),r=Math.min(view.w,view.h)*.43*zoom,id=pickCell(mesh,camera(yaw,pitch),(e.clientX-b.left-view.w/2)/r,-(e.clientY-b.top-view.h/2)/r);if(id>=0&&world.owners[id]){const m=markers.find(m=>m.id==="state:"+world.owners[id]);if(m)selectMarker(m,false);}else close();}if(pointers.size)gesture=true;if(pointers.size===2)pinch=dist();}
canvas.addEventListener("pointerup",e=>end(e,false));canvas.addEventListener("pointercancel",e=>end(e,true));canvas.addEventListener("lostpointercapture",e=>end(e,true));
canvas.addEventListener("wheel",e=>{e.preventDefault();changeZoom(Math.exp(-e.deltaY*.0015));},{passive:false});
canvas.addEventListener("keydown",e=>{let handled=true;anim=null;switch(e.key){case"ArrowLeft":yaw+=.1/zoom;break;case"ArrowRight":yaw-=.1/zoom;break;case"ArrowUp":pitch=clamp(pitch+.1/zoom,-Math.PI/2,Math.PI/2);break;case"ArrowDown":pitch=clamp(pitch-.1/zoom,-Math.PI/2,Math.PI/2);break;case"+":case"=":changeZoom(1.3);break;case"-":changeZoom(1/1.3);break;case"Escape":close();break;default:handled=false;}if(handled){e.preventDefault();request();}});
new ResizeObserver(resize).observe(canvas);resize();
