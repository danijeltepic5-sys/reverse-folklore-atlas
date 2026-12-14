const $=id=>document.getElementById(id),canvas=$("map"),measure=document.createElement("canvas").getContext("2d");
const canon=loadLegacyGeography(GEOGRAPHY,WORLD),{mesh,world,countries,locations}=canon,markers=buildCanonMarkers(canon);
const palette=mesh.cells.map(c=>{const i=c.id,owner=countries.get(world.owners[i]);if(owner)return owner.color;if(!canon.land[i])return "#365662";const h=canon.relief[i],m=canon.moisture[i];return "rgb("+[Math.round(100+85*h+25*(1-m)),Math.round(125+55*h),Math.round(88+60*h)].join(",")+")";});

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>x*x*(3-2*x),reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
let renderer;
try{renderer=createCanonRenderer(canvas,mesh,palette,canon,{overviewBase:document.getElementById('orbit-stars')?true:null});}
catch(error){
 // Retain picking, labels and journeys when WebGL is disabled.
 const plane=document.createElement('canvas');plane.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:1;pointer-events:none';
 canvas.after(plane);const ctx=plane.getContext('2d');
 document.getElementById('revision').textContent='Survey · flat colours';
 renderer={draw(m,l){
  if(plane.width!==canvas.width||plane.height!==canvas.height){plane.width=canvas.width;plane.height=canvas.height}
  ctx.setTransform(plane.width/l.w,0,0,plane.height/l.h,0,0);ctx.clearRect(0,0,l.w,l.h);
  const points=mesh.corners.map(p=>projectLens(transformView(m,p),l));
  for(const cell of mesh.cells){
   const c=projectLens(transformView(m,cell.center),l);
   if(!c||c.z<=0)continue;
   const pts=cell.cornerIds.map(i=>points[i]);if(pts.some(p=>!p))continue;
   ctx.beginPath();for(const p of pts)ctx.lineTo(l.w/2+p.x*l.r,l.h/2-p.y*l.r);
   ctx.closePath();ctx.fillStyle=ctx.strokeStyle=palette[cell.id];ctx.fill();ctx.stroke();
  }
 }};
}
let orientation=viewOrientation(-.9,.48),zoom=1,targetZoom=1,velocity=0,edgeBlend=0,edgeTarget=0,selected=null,prev=new Map(),frame=0,last=0,view=null,focus=null,anchor=null,shown=[],activePointer=null;
const pointers=new Map();
let gesture=false,pinch=null,dragVelocity=null,coast=null,zoomCoast=0,zoomSample=null,zoomCoastAfter=0;
const layer=$("markers"),markerEls=new Map(),routeLayer=$("routes"),routeEls=new Map(),routeGeometry=[...canon.routes.values()].map(route=>({route,points:routePoints(canon,route)}));
let currentDestination=null;
function drawRoutes(project,w,h){
 if(!routeLayer)return;routeLayer.setAttribute("viewBox","0 0 "+w+" "+h);
 for(const {route,points} of routeGeometry){let el=routeEls.get(route.id);if(!el){el=document.createElementNS("http://www.w3.org/2000/svg","path");el.setAttribute("class","atlas-route "+(route.status==="proposed"?"is-proposed":""));routeLayer.append(el);routeEls.set(route.id,el);}
  const relevant=currentDestination===route.from||currentDestination===route.to;
  const d=(relevant&&zoom>=2.4||zoom>=5)?projectedRoute(points,project,{w,h}):"";
  el.setAttribute("d",d);el.style.opacity=d?(relevant?"1":".65"):"0";
 }
}
const getLens=()=>cinematicLens(view.w,view.h,zoom,{edgeBlend});
const stageRect=()=>canvas.getBoundingClientRect();
function request(){if(!frame)frame=requestAnimationFrame(draw);}
function resize(){const b=stageRect(),d=Math.min(devicePixelRatio||1,2);if(!b.width||!b.height)return;canvas.width=Math.round(b.width*d);canvas.height=Math.round(b.height*d);view={w:b.width,h:b.height,d};request();}
function hit(x,y,l=getLens()){const b=stageRect();return lensRay((x-b.left-view.w/2)/l.r,-(y-b.top-view.h/2)/l.r,l);}
function makeAnchor(x,y,allowCenter=true){
 const l=getLens(),p=hit(x,y,l);if(!p)return null;const b=stageRect(),inc=projectLens(p,l).z;
 edgeTarget=$("lens").value==="local"?0:$("lens").value==="horizon"?1:targetZoom>zoom&&inc<.72?1:targetZoom<=1.05?0:edgeTarget;
 return {world:transformWorld(orientation,p),x:(x-b.left-view.w/2)/view.w,y:-(y-b.top-view.h/2)/view.h,start:Math.log(zoom),local:allowCenter&&edgeTarget===0&&targetZoom>zoom&&zoom<5.5};
}
function stopMotion(){focus=null;anchor=null;coast=null;zoomCoast=0;zoomSample=null;velocity=0;targetZoom=zoom;}
function updateCamera(t,dt){
 if(coast&&!pointers.size&&!reduced){
  const d=1-Math.exp(-dt/320),ang=coast.speed*320*d;orientation=rotateView(orientation,coast.from,coast.to,ang/coast.angle);coast.speed*=1-d;if(coast.speed<.000015)coast=null;
 }
 if(zoomCoast&&!pointers.size&&t>=zoomCoastAfter&&!reduced){
  const d=1-Math.exp(-dt/320);targetZoom=clamp(targetZoom*Math.exp(zoomCoast*320*d),1,12);zoomCoast*=1-d;if(Math.abs(zoomCoast)<.000025||targetZoom===1||targetZoom===12)zoomCoast=0;
 }
 if(focus){const u=clamp((t-focus.start)/focus.duration,0,1),s=smooth(u);zoom=Math.exp(Math.log(focus.zoom0)+(Math.log(focus.zoom1)-Math.log(focus.zoom0))*s);targetZoom=zoom;edgeBlend=focus.edge0*(1-s)+edgeTarget*s;const l=getLens(),target=lensRay(0,0,l);if(target){const start=transformView(focus.base,focus.world),desired=sphericalBlend(start,target,s);orientation=rotateView(focus.base,start,desired);}if(u>=1)focus=null;}
 else{
  if(reduced){zoom=targetZoom;edgeBlend=edgeTarget;}else{const next=stepCinematicZoom(zoom,targetZoom,velocity,dt,pointers.size===2);zoom=next.zoom;velocity=next.velocity;edgeBlend+=(edgeTarget-edgeBlend)*(1-Math.exp(-dt/520));if(Math.abs(edgeTarget-edgeBlend)<.001)edgeBlend=edgeTarget;}
  if(anchor){const l=getLens(),u=anchor.local?smooth(clamp(Math.log(zoom)/Math.log(5.5),0,1))*smooth(clamp((Math.log(zoom)-anchor.start)/.65,0,1)):0,desired=lensRay(anchor.x*view.w/l.r*(1-u),anchor.y*view.h/l.r*(1-u),l);
   if(desired)orientation=rotateView(orientation,transformView(orientation,anchor.world),desired);
   if(zoom===targetZoom&&edgeBlend===edgeTarget&&!zoomCoast&&pointers.size<2)anchor=null;
  }
 }
}
function draw(t){
 frame=0;if(!view)return;const dt=last?clamp(t-last,1,50):16;last=t;updateCamera(t,dt);const l=getLens(),{w,h}=view;
 renderer.draw(orientation,l,request);
 const readout=zoom.toFixed(1)+"×";if($("scale").textContent!==readout)$("scale").textContent=readout;
 const project=p=>{const q=projectLens(transformView(orientation,p),l);return q?{x:w/2+q.x*l.r,y:h/2-q.y*l.r,z:q.z}:null;};
 drawRoutes(project,w,h);
 // Reserve actual occupied UI rectangles, not hardcoded desktop coordinates.
 const rect=stageRect(),obstacles=[];
 for(const el of [$("dossier"),$("zoomControls")])if(!el.hidden){const r=el.getBoundingClientRect();if(r.width&&r.height)obstacles.push({x:r.left-rect.left-4,y:r.top-rect.top-4,w:r.width+8,h:r.height+8});}
 measure.font="600 12px Georgia";
 const result=layoutCanonMarkers(markers,project,{w,h},zoom,selected,prev,s=>measure.measureText(s).width,obstacles);prev=result.previous;shown=result.placed;
 const current=new Set(shown.map(p=>p.marker.id));
 for(const [id,el] of markerEls)if(!current.has(id)){el.style.opacity="0";el.style.pointerEvents="none";el.tabIndex=-1;el.setAttribute("aria-hidden","true");}
 for(const p of shown){let el=markerEls.get(p.marker.id);if(!el){el=document.createElement("button");el.type="button";el.className="marker marker--"+p.marker.type;el.dataset.marker=p.marker.id;const glyph=document.createElement("span");glyph.className="marker-glyph";glyph.textContent=p.marker.symbol;glyph.setAttribute("aria-hidden","true");const label=document.createElement("span");label.className="marker-label";label.textContent=p.marker.name;el.append(glyph,label);el.setAttribute("aria-label",p.marker.name);el.onclick=()=>selectMarker(p.marker,true);layer.append(el);markerEls.set(p.marker.id,el);}
  el.style.transform="translate3d("+p.rect.x+"px,"+p.rect.y+"px,0)";el.style.width=p.rect.w+"px";el.style.height=p.rect.h+"px";el.style.setProperty("--accent",p.marker.color);el.style.opacity=String(p.opacity);const clickable=p.opacity>=.65;
  el.style.pointerEvents=clickable?"auto":"none";el.tabIndex=clickable?0:-1;if(clickable)el.removeAttribute("aria-hidden");else el.setAttribute("aria-hidden","true");el.setAttribute("aria-pressed",String(selected===p.marker.id));}
 if(focus||coast||zoomCoast||zoom!==targetZoom||edgeBlend!==edgeTarget)request();else last=0;
}
function focusMarker(m){
 stopMotion();edgeTarget=$("lens").value==="horizon"?1:0;const end=Math.max(zoom,m.type==="state"?2.4:5);
 if(reduced){zoom=targetZoom=end;edgeBlend=edgeTarget;orientation=rotateView(orientation,transformView(orientation,m.point),lensRay(0,0,getLens()));}
 else focus={start:performance.now(),duration:650,zoom0:zoom,zoom1:end,base:orientation.slice(),world:m.point,edge0:edgeBlend};
 request();
}
function link(parent,label,url){if(!url)return;let u;try{u=new URL(url);}catch{return;}if(u.origin!=="https://reverse-folklore.forumotion.me")return;const a=document.createElement("a");a.href=u.href;a.target="_blank";a.rel="noopener";a.textContent=label;parent.append(a);}
function action(parent,label,onClick){const b=document.createElement("button");b.type="button";b.textContent=label;b.onclick=onClick;parent.append(b);return b;}
function paragraph(parent,text,cls){if(!text)return;const p=document.createElement("p");p.textContent=text;if(cls)p.className=cls;parent.append(p);}
function openLocation(id){
 const details=destinationDetails(canon,id),{record,path,children,routes,root}=details;
 currentDestination=root.id;selected="location:"+root.id;
 const d=$("dossier"),body=$("info"),actions=$("actions");$("name").textContent=record.name;body.replaceChildren();actions.replaceChildren();
 if(path.length>1){const nav=document.createElement("div");nav.className="atlas-breadcrumbs";nav.setAttribute("aria-label","Location hierarchy");for(const p of path.slice(0,-1))action(nav,p.name+" ›",()=>openLocation(p.id));body.append(nav);}
 if(children.length&&record.description){
  const story=document.createElement('details');story.className='story';
  item(story,'summary','About '+record.name);
  paragraph(story,record.description);body.append(story);
  story.open=window.innerWidth>760;
 }else if(record.description)paragraph(body,record.description);
 link(actions,"Open location",record.url);
 if(record.id===root.id){const m=markers.find(x=>x.recordId===root.id&&x.type==="location");link(actions,"Open city map",m?.mapUrl);}
 if(children.length){paragraph(body,"Explore this location","atlas-section-label");const childList=document.createElement("div");childList.className="atlas-child-list";for(const child of children){
   const b=action(childList,child.name,()=>openLocation(child.id));
   if(['station','port'].includes(child.kind))b.dataset.service=child.kind;
  }body.append(childList);}
 if(routes.length){paragraph(body,"Transport connections","atlas-section-label");for(const route of routes){paragraph(body,route.name+" · "+route.status,"atlas-route-note");if(route.other)action(actions,"View "+route.other.name,()=>{const m=markers.find(x=>x.type==="location"&&x.recordId===route.other.id);if(m)selectMarker(m,true);else openLocation(route.other.id);});}}
 addJourney(actions,record,root);
 const secondary=document.createElement('div');secondary.className='more-links';
 for(const el of [...actions.children])if(!el.classList.contains('plan')&&el.textContent!=='Open location')secondary.append(el);
 if(secondary.childElementCount)body.append(secondary);
 d.hidden=false;request();
}
function selectMarker(m,shouldFocus){
 selected=m.id;
 if(m.type==="state"){
  currentDestination=null;const d=$("dossier"),body=$("info"),actions=$("actions"),rec=countries.get(m.recordId);$("name").textContent=rec.name;body.replaceChildren();actions.replaceChildren();
  paragraph(body,[rec.government,rec.leader].filter(Boolean).join(" · "));
  link(actions,"Open state map",m.mapUrl);
  const seats=markers.filter(x=>x.type==="location"&&([2,21,22][rec.id-1]===x.recordId||[...canon.provinces.values()].some(p=>p.country===rec.id&&p.seat===x.name)));
  if(seats.length){paragraph(body,"Principal settlements","atlas-section-label");const childList=document.createElement("div");childList.className="atlas-child-list";for(const x of seats)action(childList,x.name,()=>selectMarker(x,true));body.append(childList);}
  if(window.innerHeight<=680&&window.innerWidth<=760){
   const links=item(body,'div','','more-links');links.append(...actions.children);
  }
  dossierHeading("Sovereign realm");d.hidden=false;
 }else openLocation(m.recordId);
 if(shouldFocus)focusMarker(m);request();
}
function close(){if($("dossier").contains(document.activeElement))canvas.focus({preventScroll:true});currentDestination=null;selected=null;$("dossier").hidden=true;request();}
for(const m of markers.filter(m=>m.type==="state")){const b=document.createElement("button");b.textContent=m.name;b.style.setProperty("--accent",m.color);b.onclick=()=>selectMarker(m,true);$("states").append(b);}
$("close").onclick=close;
function changeZoom(f,x,y,source="button"){
 focus=null;coast=null;const old=targetZoom;targetZoom=clamp(old*f,1,12);
 if(x!==undefined)anchor=makeAnchor(x,y);
 else{const b=stageRect();anchor=makeAnchor(b.left+view.w/2,b.top+view.h/2,false);}
 if(source==="wheel"&&!reduced){const now=performance.now(),delta=Math.log(targetZoom/old);if(zoomSample&&now-zoomSample.t<135&&Math.sign(zoomSample.v)===Math.sign(delta)){const dt=clamp(now-zoomSample.t,10,100),v=zoomSample.v+(delta/dt-zoomSample.v)*(1-Math.exp(-dt/36));zoomCoast=clamp(v*.42,-.4/320,.4/320);zoomSample={t:now,v};}else{zoomSample={t:now,v:delta/40};zoomCoast=0;}zoomCoastAfter=now+65;}else zoomCoast=0;
 request();
}
$("in").onclick=()=>changeZoom(1.3);$("out").onclick=()=>changeZoom(1/1.3);
$("reset").onclick=()=>{stopMotion();$("lens").value="auto";orientation=viewOrientation(-.9,.48);zoom=targetZoom=1;edgeBlend=edgeTarget=0;close();};
function pair(){const [a,b]=[...pointers.values()];return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y),a:Math.atan2(b.y-a.y,b.x-a.x)};}
function drag(from,to){
 const l=getLens(),a=hit(from.x,from.y,l),b=hit(to.x,to.y,l);
 if(a&&b){const angle=Math.acos(clamp(a.reduce((s,x,i)=>s+x*b[i],0),-1,1));if(angle>1e-7){const gain=1/(1+Math.max(0,zoom-5)*.08);orientation=rotateView(orientation,a,b,gain);dragVelocity={from:a,to:b,angle,speed:angle*gain/clamp(to.t-from.t,10,60),t:to.t};}}
 else{const dim=Math.max(1,Math.min(view.w,view.h)),dx=(to.x-from.x)/dim/zoom,dy=(to.y-from.y)/dim/zoom;orientation=rotateView(orientation,[0,0,1],[Math.sin(dx),-Math.sin(dy),Math.sqrt(Math.max(0,1-Math.sin(dx)**2-Math.sin(dy)**2))]);}
}
canvas.addEventListener("pointerdown",e=>{if(e.pointerType==="mouse"&&e.button!==0)return;stopMotion();canvas.setPointerCapture(e.pointerId);const p={x:e.clientX,y:e.clientY,t:performance.now()};pointers.set(e.pointerId,p);if(pointers.size===1){gesture=false;activePointer=p;dragVelocity=null;}else{gesture=true;if(pointers.size===2)pinch=pair();}});
canvas.addEventListener("pointermove",e=>{const p=pointers.get(e.pointerId);if(!p)return;const q={x:e.clientX,y:e.clientY,t:performance.now()};pointers.set(e.pointerId,q);
 if(pointers.size===1){if(Math.hypot(q.x-activePointer.x,q.y-activePointer.y)>5)gesture=true;if(gesture)drag(p,q);}
 else if(pointers.size===2){const next=pair();if(pinch&&pinch.d>0&&next.d>0){const old=targetZoom;targetZoom=clamp(targetZoom*next.d/pinch.d,1,12);const a=hit(pinch.x,pinch.y),b=hit(next.x,next.y);if(a&&b)orientation=rotateView(orientation,a,b);orientation=rollView(orientation,-Math.atan2(Math.sin(next.a-pinch.a),Math.cos(next.a-pinch.a)));anchor=makeAnchor(next.x,next.y,false);const delta=Math.log(targetZoom/old),now=performance.now();zoomSample={t:now,v:delta/clamp(now-(zoomSample?.t??now-24),10,80)};}pinch=next;}
 request();
});
function end(e,cancel){if(!pointers.has(e.pointerId))return;const single=pointers.size===1,wasPinch=pointers.size===2;pointers.delete(e.pointerId);
 if(!cancel&&single&&!gesture&&!$("dossier").hidden){close();request();return;}
 if(!cancel&&single&&!gesture){const p=hit(e.clientX,e.clientY);if(p){const worldPoint=transformWorld(orientation,p);let id=-1,best=-Infinity;for(const c of mesh.cells){const d=c.center.reduce((s,x,i)=>s+x*worldPoint[i],0);if(d>best){best=d;id=c.id;}}const m=markers.find(m=>m.id==="state:"+world.owners[id]);if(m)selectMarker(m,false);else close();}else close();}
 if(!cancel&&wasPinch&&!reduced&&zoomSample&&performance.now()-zoomSample.t<100){zoomCoast=clamp(zoomSample.v*.55,-.52/320,.52/320);zoomCoastAfter=performance.now();}
 if(!cancel&&single&&gesture&&!reduced&&dragVelocity&&performance.now()-dragVelocity.t<100)coast={...dragVelocity};
 if(pointers.size){gesture=true;activePointer=[...pointers.values()][0];}if(pointers.size===2)pinch=pair();else pinch=null;request();
}
canvas.addEventListener("pointerup",e=>end(e,false));canvas.addEventListener("pointercancel",e=>end(e,true));canvas.addEventListener("lostpointercapture",e=>end(e,true));
canvas.addEventListener("wheel",e=>{e.preventDefault();changeZoom(Math.exp(-e.deltaY*(e.deltaMode===1?.04:.0015)),e.clientX,e.clientY,"wheel");},{passive:false});
canvas.addEventListener("keydown",e=>{const d=.1/zoom;switch(e.key){case"ArrowLeft":stopMotion();orientation=rotateView(orientation,[0,0,1],[-Math.sin(d),0,Math.cos(d)]);break;case"ArrowRight":stopMotion();orientation=rotateView(orientation,[0,0,1],[Math.sin(d),0,Math.cos(d)]);break;case"ArrowUp":stopMotion();orientation=rotateView(orientation,[0,0,1],[0,Math.sin(d),Math.cos(d)]);break;case"ArrowDown":stopMotion();orientation=rotateView(orientation,[0,0,1],[0,-Math.sin(d),Math.cos(d)]);break;case"+":case"=":changeZoom(1.3);break;case"-":changeZoom(1/1.3);break;case"Escape":close();break;default:return;}e.preventDefault();request();});
canvas.addEventListener("atlasrenderlost",()=>{$("renderStatus").textContent="Graphics temporarily unavailable";$("renderStatus").hidden=false;});
canvas.addEventListener("atlasrenderrestore",()=>{location.reload();});


const network=timetable(NETWORK);
const matches=new Map(markers.filter(m=>m.type==='location'&&network.names.get(m.recordId)===m.name).map(m=>[m.recordId,m]));
const office=$('office'),origin=$('origin'),dest=$('destination'),result=$('result');
let preference='minutes';
const duration=m=>[m>=1440?Math.floor(m/1440)+'d':'',m>=60?Math.floor(m%1440/60)+'h':'',m%60?m%60+'m':''].filter(Boolean).join(' ');
const money=f=>f.toLocaleString('en-US')+' Shillings';
function item(parent,tag,str,cls){
 const el=document.createElement(tag);if(cls)el.className=cls;el.textContent=str;parent.append(el);return el;
}
for(const [id,name] of [...network.names].sort((a,b)=>a[1].localeCompare(b[1],'en'))){
 for(const el of [origin,dest])el.add(new Option(name,id));
}
for(const [key,label] of Object.entries(modes)){
 const group=item($('modes'),'label',''),box=item(group,'input','');box.type='checkbox';box.value=key;box.checked=true;group.append(label);
}
function plan(){
 result.replaceChildren();
 const a=+origin.value,b=+dest.value,active=[...$('modes').querySelectorAll(':checked')].map(x=>x.value);
 for(const el of $('priority').children)el.setAttribute('aria-pressed',String(el.dataset.key===preference));
 if(a===b)return item(result,'p','Choose a different arrival point.');
 if(!active.length)return item(result,'p','Select a way to travel.');
 const trip=journeys(network,a,preference,active).get(b);
 if(!trip)return item(result,'p','No connection with these travel options. Try including another mode.');
 const sum=item(result,'div','','summary');item(sum,'span',duration(trip.minutes));item(sum,'span',money(trip.fare));
 item(result,'div',trip.legs+' '+(trip.legs===1?'leg':'legs')+'  ·  '+Math.round(trip.km).toLocaleString('en-US')+' km','note');
 for(const step of trip.path){
  const leg=item(result,'div','','leg');
  item(leg,'b',network.names.get(step.from)+' → '+network.names.get(step.to));
  const line=item(leg,'div','');item(line,'span',modes[step.mode]);line.append('　'+duration(step.minutes)+' · '+money(step.fare));
 }
 if(matches.has(b))action(result,'Locate '+network.names.get(b)+' on the globe',()=>{office.close();selectMarker(matches.get(b),true)});
 else item(result,'small','Timetable site · outside the original location index');
}
function showOffice(from,to,mode){
 if(from){origin.value=from;dest.value=to||(from===2?1:2);for(const el of $('modes').querySelectorAll('input'))el.checked=!mode||el.value===mode;}
 plan();office.showModal();office.querySelector('.inside').scrollTop=0;
}
origin.value=1;dest.value=2;
$('priority').onclick=e=>{if(e.target.dataset.key){preference=e.target.dataset.key;plan()}};
$('swap').onclick=()=>{const v=origin.value;origin.value=dest.value;dest.value=v;plan()};
office.onchange=plan;
$('dismiss').onclick=()=>office.close();
$('travel').onclick=()=>showOffice();
office.onclick=e=>{if(e.target===office){const r=office.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)office.close()}};
function dossierHeading(kind){
 $('kind').textContent=kind;$('info').scrollTop=0;
 if(!$('dossier').hidden&&!reduced)$('info').animate([{opacity:.4,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:175});
}
function addJourney(actions,record,root){
 dossierHeading(record.kind.replaceAll('-',' '));
 if(record.id===8&&record.name==='Valenthir docks'){
  action(actions,'Sail from Valenthir',()=>showOffice(48,68,'ship')).className='plan';
 }else if(matches.has(root.id)){
  const rail=record.kind==='station';
  action(actions,rail?'Rail timetable':'Plan departure',()=>showOffice(root.id,null,rail?'railway':null)).className='plan';
 }
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!office.open&&!$('dossier').hidden)close()});
$('lens').onchange=()=>{
 const point=lensRay(0,0,getLens());
 stopMotion();
 if(point)anchor={world:transformWorld(orientation,point),x:0,y:0,start:Math.log(zoom),local:false};
 edgeTarget=$('lens').value==='horizon'?1:0;request();
};
new ResizeObserver(request).observe($('dossier'));

new ResizeObserver(resize).observe(canvas);resize();