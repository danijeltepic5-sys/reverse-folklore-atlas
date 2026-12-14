// One projected position drives both the cartography and the hit area.
const dispatch={rows:null,owners:new Map(),places:new Set(),group:[],pending:false,counts:{layouts:0,paints:0},last:null};
const dispatchTypes={station:'Rail',port:'Harbour',portal:'Gate',land:'Road'};
function dispatchIndex(){
 if(dispatch.rows)return dispatch.rows;
 const terms=officeTerminals(),rows=[];
 for(const {x,mode} of RF2_nodes){
  const sites=[];
  for(const [method,kind] of [['portal','portal'],['ship','port'],['railway','station']]){
   if(!RF2_ROUTES.some(r=>r.mode===method&&(r.a===x.id||r.b===x.id)))continue;
   const child=terms.find(t=>t.kind===kind&&RF27_officeDeparture(t,kind)?.id===x.id&&t.id!==8);
   sites.push({kind,x:child||x,root:x});
  }
  if(!sites.length)continue;
  dispatch.places.add(x.id);
  rows.push({x,mode,sites,rank:mode==='portal'?0:mode==='ship'?1:x.kind==='station'?3:2});
 }
 dispatch.rows=rows.sort((a,b)=>a.rank-b.rank||a.x.id-b.x.id);
 return dispatch.rows;
}
function dispatchPoints(f,focus){
 dispatch.counts.layouts++;
 const hits=[],prior=dispatch.owners,owners=new Map();
 const gap=zoom<1.7?17:zoom<3?25:36;
 const active=officeSite&&RF27_officeDeparture(officeSite,officeKind)?.id;
 const rows=dispatchIndex();
 const chosen=active&&rows.find(a=>a.x.id===active);
 for(const row of chosen?[chosen,...rows.filter(a=>a!==chosen)]:rows){
  const {x,sites}=row;
  const point=civSurface(...civCoords(x),f.strength),p=civProject(point,f);
  const z=toView(point,f.rot)[2],radius=Math.hypot(...point),k=f.lens[0];
  const incidence=(z/radius-k*radius)/Math.sqrt(Math.max(.000001,1-2*k*z+k*k*radius*radius));
  const opacity=smooth(clamp((incidence-.008)/.28,0,1));
  if(opacity<.012)continue;
  if(!p||p[0]<0||p[0]>f.cw||p[1]<0||p[1]>f.ch)continue;
  let near=null,best=Infinity;
  for(const q of hits){
   const dist=(q.p[0]-p[0])**2+(q.p[1]-p[1])**2;
   if(dist<best&&dist<(gap+(prior.get(x.id)===q.x.id?5:0))**2){best=dist;near=q}
  }
  if(near){near.members.push(row);owners.set(x.id,near.x.id);continue}
  const selected=focus.from===x.id||focus.to===x.id;
  const shown=active===x.id?({station:'railway',port:'ship',portal:'portal'}[officeKind]||row.mode):row.mode==='portal'&&!RF2_FLAGS.portal?'railway':row.mode;
  hits.push({x,p,opacity,shown,selected,capital:row.rank===0,minor:row.rank===3,members:[row]});
 }
 dispatch.owners=owners;
 const layer=$('transport-markers');layer.hidden=false;
 const used=new Set();
 for(const hit of hits){
  const row=hit.members[0];let b=row.button;
  if(!b){
   b=row.button=document.createElement('button');b.type='button';b.className='dispatch-point';b.dataset.id=hit.x.id;
   b.addEventListener('click',()=>{if(!b.hidden&&!b._drag)dispatchSelect(b._group[0].sites[0],b._group)});
   b.onpointerdown=e=>{b._drag=false;b._start=e;pauseSpin();clearPan();try{b.setPointerCapture(e.pointerId)}catch{}};
   b.onpointermove=e=>{const a=b._start;if(!a||a.pointerId!==e.pointerId||b._drag||Math.hypot(a.clientX-e.clientX,a.clientY-e.clientY)<7)return;
    b._drag=true;cv.dispatchEvent(new PointerEvent('pointerdown',a));cv.dispatchEvent(new PointerEvent('pointermove',e))};
   b.onpointerup=b.onpointercancel=()=>{b._start=null};
   b.onwheel=e=>{e.preventDefault();cv.dispatchEvent(new WheelEvent('wheel',e))};
   layer.append(b);officeNodes.push(b);
  }
  b.style.opacity=hit.opacity.toFixed(2);b.disabled=hit.opacity<.15;
  b._group=hit.members;used.add(b);
  const key=hit.members.map(m=>m.x.id).join('-');
  if(key!==b._key){
   b._key=key;b.title=hit.members.map(m=>m.x.name+' · '+m.sites.map(v=>dispatchTypes[v.kind]).join(' / ')).join('  •  ');
   b.setAttribute('aria-label',b.title);b.dataset.kind=row.sites[0].kind;
  }
  const pos='translate3d('+hit.p[0].toFixed(2)+'px,'+hit.p[1].toFixed(2)+'px,0) translate(-50%,-50%)';
  if(b.style.transform!==pos)b.style.transform=pos;
  const named=['capital','former-capital','city'].includes(hit.x.kind);
  if(named&&zoom>3.4&&!officeSite&&hit.p[0]>43&&hit.p[0]<f.cw-43&&hit.p[1]<f.ch-50&&!hits.some(n=>n!==hit&&Math.abs(n.p[0]-hit.p[0])<48&&Math.abs(n.p[1]-hit.p[1]-26)<18)){
   if(!b.dataset.town)b.dataset.town=hit.x.name;
  }else if(b.dataset.town)delete b.dataset.town;
  const side=zoom<1.7?'18px':zoom<3?'25px':'36px';
  if(b.style.width!==side)b.style.width=b.style.height=side;
  if(b.hidden)b.hidden=false;
 }
 for(const b of officeNodes)if(!used.has(b)&&!b.hidden)b.hidden=true;
 return hits;
}
function dispatchSelect(site,group){
 dispatch.group=group;dispatch.last=group[0].button;
 officeOpen(site.x,site.kind);
}
function dispatchDial(kind){
 const brass=kind==='station',gate=kind==='portal';
 let marks='';
 for(let i=0;i<36;i++)marks+='<path transform="rotate('+i*10+')" d="M0 -26v'+(i%3?2:5)+'"/>';
 const face=brass?'<path d="M-15 9A18 18 0 1 1 15 9" stroke-width="2"/><path class="pointer" fill="#e79559" d="M-2 2L14 -14L2 3Z"/><circle r="3" fill="currentColor"/><text text-anchor="middle" y="15" font-size="7" stroke="none" fill="currentColor">PSI</text>':gate?'<g class="astrolabe"><ellipse rx="19" ry="8" transform="rotate(35)"/><ellipse rx="19" ry="8" transform="rotate(-35)"/><path d="M0 -20L7 0L0 20L-7 0Z"/><circle r="4" fill="#efc9ff"/></g>':'<path d="M0 -20L4 -4L18 0L4 4L0 20L-4 4L-18 0L-4 -4Z"/><path fill="#fff2ce" d="M0 -20L4 -4L0 0L-4 -4Z"/><circle r="2"/>';
 return '<svg viewBox="-32 -32 64 64" aria-hidden="true" stroke="currentColor" fill="none"><circle r="30" stroke-width="2"/><circle r="27"/>'+marks+face+'</svg>';
}
function dispatchBuild(root,kind){
 const d=$('transport-popup'),body=$('office-body');
 let head=$('dispatch-head');
 if(!head){
  head=document.createElement('div');head.id='dispatch-head';
  head.innerHTML='<span id="dispatch-dial"></span><div id="dispatch-address"></div>';
  body.prepend(head);$('dispatch-address').append($('office-kicker'),$('office-title'));
  const nav=document.createElement('div');nav.id='dispatch-nav';head.after(nav);
  d.setAttribute('role','dialog');d.setAttribute('aria-labelledby','office-title');
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&officeSite){officeClose();dispatch.last?.focus({preventScroll:true})}});
 }
 $('dispatch-dial').innerHTML=dispatchDial(kind);
 const nav=$('dispatch-nav');nav.replaceChildren();
 const here=dispatchIndex().find(r=>r.x.id===root?.id);
 const group=dispatch.group.includes(here)?dispatch.group:here?[here]:[];
 const add=(label,fn,on=false)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;b.setAttribute('aria-pressed',String(on));nav.append(b)};
 if(here){
  for(const site of here.sites)add(dispatchTypes[site.kind],()=>{if(site.kind!==officeKind)dispatchSelect(site,group)},site.kind===kind);
  if(!officeTerminal(root))add('Registers',()=>destinationOpen(root.id));
  if(root.id===2){const port=dispatchIndex().find(r=>r.x.id===48);if(port)add('Docks',()=>dispatchSelect(port.sites[0],[port,here]))}
  if(group.length>1){
   const list=document.createElement('select');list.setAttribute('aria-label','Nearby stops');list.add(new Option('Nearby · '+(group.length-1),''));
   for(const r of group)if(r!==here)list.add(new Option(r.x.name,r.x.id));
   list.onchange=()=>{const row=group.find(r=>r.x.id===+list.value);if(row)dispatchSelect(row.sites[0],group)};
   nav.append(list);
  }
 }
 add('⌕ Find',showFinder);nav.lastChild.id='dispatch-find';nav.scrollLeft=0;
 $('office-routes').scrollTop=0;
}
function officeOpen(site,kind,origin=null,search=null){
 $('wayfinder')?.remove();dispatch.search=search;
 charterClear();dispatch.landOrigin=origin;
 if(!site)return;
 RF26_closeTicket();steadyInspect();destinationClose();atlasHide();
 document.querySelectorAll('.rf2-expanded').forEach(e=>e.classList.remove('rf2-expanded'));
 const d=$('transport-popup');
 officeSite=site;officeKind=kind;officeShown=false;officeKey='';officeSelected='';
 d.hidden=true;d.dataset.kind=kind;d.dataset.field=String(site.id>=1000000);$('office-message').textContent='';
 const root=RF27_officeDeparture(site,kind),pos=trCoords(root);
 dispatchBuild(root,kind);officePopulate();pauseSpin();
 $('office-post').textContent='Register ↗';
 if(site.id>=1000000)charterField(site);
 if(kind==='portal')$('office-title').textContent=root.name;
 if(kind==='station')$('office-title').textContent=site.name.replace(/ railway station$/i,'');
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches||!$('motion').checked;
 dispatch.pending=true;
 if(kind==='station'&&officePlans[0]?.legs){
  $('office-title').textContent=root.name;
  $('office-kicker').textContent=search&&search.id!==root.id?'Closest stop for '+search.name:'Through ticket';
  $('office-routes').querySelector('.office-route').click();
  return;
 }
 if(pos){
  const narrow=matchMedia('(orientation:portrait) and (max-width:1023px)').matches;
  const z=Math.max(zoom,8.7);
  edgeCinematic=false;cameraManualTilt=false;
  omniDirection[0]=0;omniDirection[1]=-1;
  zoomAnchor={terminal:true,world:civDirection(...pos),radius:Math.hypot(...civSurface(...pos,$('relief').checked?Number($('strength').value):0)),
   x:narrow?0:-.17,y:narrow?.13:0,start:Math.log(zoom),end:Math.log(z),center:false,flightGain:0,flightStart:reduce?null:performance.now()};
  targetZoom=z;if(reduce)zoom=z;
 }
 request();
}
function officeDraw(){
 if(!officeSite||!dispatch.pending)return;
 if(zoomAnchor?.flightStart!=null||Math.abs(Math.log(zoom/targetZoom))>.009){request();return}
 if(zoomAnchor&&cameraMoving){request();return}
 dispatch.pending=false;officeShown=true;
 const d=$('transport-popup');d.hidden=false;
 const chosen=$('office-routes').querySelector('[aria-pressed=true]');
 if(chosen){
  const list=$('office-routes');
  list.scrollTop=Math.max(0,chosen.offsetTop-list.offsetTop-8);
  list.scrollLeft=Math.max(0,chosen.offsetLeft-list.offsetLeft-5);
 }
 $('view').classList.add('dispatch-open');$('office-close').focus({preventScroll:true});
}
function officeClose(){
 charterClear();
 $('wayfinder')?.remove();dispatch.search=null;
 if(dispatch.pending)steadyInspect();
 dispatch.pending=false;officeSite=null;officeShown=false;officeKey='';$('transport-popup').hidden=true;
 $('view').classList.remove('dispatch-open');request();
}
function dispatchMetal(c,w,h,f){
 // Specular point on the sphere halfway between the sun and the eye.
 const half=trNorm([fxLight[0],fxLight[1],Math.max(.01,1+fxLight[2])]);
 const p=civProject(worldFromView(half,f.rot),f);
 const radius=Math.min(w,h)*.43,blend=smooth(clamp((zoom-1)/2,0,1));
 const x=w/2+(p?clamp(p[0]-w/2,-radius,radius):radius*half[0])*(1-blend)+radius*fxLight[0]*blend;
 const y=h/2+(p?clamp(p[1]-h/2,-radius,radius):-radius*half[1])*(1-blend)-radius*fxLight[1]*blend;
 const shine=c.createRadialGradient(x,y,0,x,y,radius*(1.55+blend));
 const daylight=!$('terminator').checked||fxLight[2]>0;
 const colors=daylight?['#fff9dc','#ebd9a2','#c2a574','#95734b','#806040']:['#ead8ae','#b79a68','#968058','#75644b','#544735'];
 [0,.10,.26,.58,1].forEach((k,i)=>shine.addColorStop(k,colors[i]));return shine;
}
function RF25_project(r,f,direction){
 const samples=r.samples,parts=[],rot=f.rot,k=f.lens[0],w=f.cw,h=f.ch,limit=Math.max(w,h)*.4;
 let last=null,part=[];
 const flush=()=>{if(part.length>1)parts.push(part);part=[];};
 for(let i=0;i<samples.length;i++){
  const q=samples[direction===-1?samples.length-1-i:i],s=q.surface;
  if(rot[6]*s[0]+rot[7]*s[1]+rot[8]*s[2]<=k*(s[0]*s[0]+s[1]*s[1]+s[2]*s[2])){if(last)flush();last=null;continue}
  const p=civProject(q.visual,f);if(!p){if(last)flush();last=null;continue}
  if(last){
   const dx=p[0]-last[0],dy=p[1]-last[1];
   if(dx*dx+dy*dy>limit*limit||Math.max(last[0],p[0])< -12||Math.min(last[0],p[0])>w+12||Math.max(last[1],p[1])< -12||Math.min(last[1],p[1])>h+12){if(part.length)flush()}
   else{if(!part.length)part.push(last);part.push(p)}
  }
  last=p;
 }
 flush();return parts;
}
function dispatchService(from,to,mode){
 if(mode==='foot'||mode==='carriage'){
  const end=civLocation(to);if(!end)return false;
  officeOpen(end,'land',from);
  if(officePlans[0]?.legs)return true;
 const i=officePlans.findIndex(p=>p.mode===mode&&p.to.id===to);
  if(i>=0)$('office-routes').querySelectorAll('.office-route')[i]?.click();
  return true;
 }
 const kind={railway:'station',ship:'port',portal:'portal'}[mode];
 if(!kind)return false;
 const hub=dispatchIndex().find(a=>a.x.id===(kind==='station'&&RF2_actual()!==from?to:from));
 const site=hub?.sites.find(a=>a.kind===kind);
 if(!site)return false;
 dispatchSelect(site,[hub]);
 if(officePlans[0]?.legs)return true;
 const i=officePlans.findIndex(p=>p.mode===mode&&p.to.id===to);
 if(i>=0){
  const b=$('office-routes').querySelectorAll('.office-route')[i];
  b?.click();
 }
 return true;
}

// Fit the actual projected line, including ocean bends and elevated portal arcs.
// Trial rotations use a private basis. Only the winning anchor drives the camera.
function framePassage(focus=RF23_view()){
 const strength=$('relief').checked?Number($('strength').value):0;
 const route={samples:tripSamples(focus,strength)};
 if(!route?.samples.length)return;
 const w=cv.clientWidth,h=cv.clientHeight,d=Math.min(w,h);
 const drawer=$('transport-popup'),tray=matchMedia('(orientation:portrait) and (max-width:1023px)').matches;
 let L=0,R=w,T=8,B=h;
 if(!drawer.hidden){if(tray)B-=drawer.offsetHeight;else R-=drawer.offsetWidth}
 else if(!$('rf2-ticket').hidden){
  const box=$('rf2-ticket').getBoundingClientRect(),screen=cv.getBoundingClientRect();
  if(box.width<w*.65){if(box.left<screen.left+w*.25)L=box.right-screen.left;else R=box.left-screen.left}
  else if(box.top>screen.top+h*.25)B=box.top-screen.top;
  else T=box.bottom-screen.top;
 }else{T+=Math.min(83,h*.21);B-=46}
 let cx=(L+R)/2;const cy=(T+B)/2,fw=Math.max(50,(R-L)*.8),fh=Math.max(50,(B-T)*.76);
 const pts=route.samples.map(s=>s.visual),mid=trNorm(pts[0].map((x,i)=>x+pts.at(-1)[i]));
 const radius=pts.reduce((a,p)=>a+Math.hypot(...p),0)/pts.length;
 const focal=d/(2*Math.tan(Math.PI/12)),d0=Math.hypot(1,focal/(d*.43));
 const original=basis;
 function test(z){
  const scale=Math.min(12,z),blend=Number($('projection').value==='descent')*smooth(clamp((scale-1)/.65,0,1));
  const k=1/(1.055+(d0-1.055)/scale**3),r=(d*.43*scale*(1-blend)+focal*k*blend)*z/scale;
  const lens=[k*blend,0,Math.min(.98,localCameraMinQ(z,1+strength))];
  const f={w,h,cw:w,ch:h,r,lens,rot:basis};
  let x=cx-w/2,y=h/2-cy;
  for(let j=0;j<6;j++){
   const v=spherePoint(x/(r*radius),y/(r*radius),[lens[0]*radius,0,lens[2]/radius]);
   if(!v)return;
   basis.set(original);rotateBetween(toView(mid,basis),v);
   let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
   for(const pt of pts){
    const p=civProject(pt,f);if(!p)return;
    left=Math.min(left,p[0]);right=Math.max(right,p[0]);top=Math.min(top,p[1]);bottom=Math.max(bottom,p[1]);
   }
   const dx=cx-(left+right)/2,dy=(top+bottom)/2-cy;
   if(Math.abs(dx)+Math.abs(dy)<1||j===5){
    if(left>L+16&&right<R-16&&right-left<=fw&&bottom-top<=fh&&Math.abs(dx)+Math.abs(dy)<8)return {x:x/w,y:y/h,z};
    return;
   }
   x+=dx;y+=dy;
  }
 }
 let best;
 try{
  basis=original.slice();
  let lo=1,hi=24;
  // On wide screens the free area's centre may lie outside the globe at 1x.
  // Try the nearest achievable centre and keep the entire path inside the margins.
  for(let i=0;i<=10&&!best;i++){
   cx=(L+R)/2+(w-L-R)*i/20;
   lo=1;hi=24;best=test(lo);
  for(let i=0;i<12;i++){
   const z=(lo+hi)/2,a=test(z);
   if(a){best=a;lo=z}else hi=z;
  }
  }
 }finally{basis=original}
 const {x,y,z}=best||{x:0,y:0,z:1};
 steadyInspect();edgeCinematic=cameraManualTilt=false;omniDirection[0]=0;omniDirection[1]=-1;
 const animate=$('motion').checked&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
 zoomAnchor={routeFit:true,terminal:true,world:mid,radius,x,y,start:Math.log(zoom),end:Math.log(z),center:false,flightGain:0,flightStart:animate?performance.now():null};
 targetZoom=z;if(!animate)zoom=z;
 request();
}
let routeResize;
window.addEventListener('resize',()=>{
 clearTimeout(routeResize);
 routeResize=setTimeout(()=>{if(officeShown&&officeSelected!==''&&!dragging)framePassage()},160);
});
function throughTickets(from,to){
 const end=civLocation(to);
 return dispatch.network.plans(from,to,!!dispatch.search).map((trip,i)=>{
  const legs=trip.path,gate=legs.some(e=>e.mode==='portal'),sea=legs.some(e=>e.mode==='ship');
  const title=gate?'Portal':sea?(legs.length===1?'Ship':'Rail & sea'):legs.length===1?'Train':'Rail × '+legs.length;
  return {id:'through-'+from+'-'+to+'-'+i,mode:legs[0].mode,legs,fromId:from,to:end,name:trip.label+' · '+title,distanceKm:trip.km,hours:trip.minutes/60,minutes:trip.minutes,fare:trip.fare,live:false,board:false};
 });
}
function legMatch(r,focus){
 return !r.chartOnly&&focus.legs?.find(e=>e.mode===r.mode&&((e.from===r.a&&e.to===r.b)||(e.to===r.a&&e.from===r.b)));
}
function tripSamples(focus,strength){
 const all=RF22_routes(strength,focus);
 const out=[];
 for(const e of focus.legs||[focus]){
  const r=all.find(r=>!r.chartOnly&&r.mode===e.mode&&((r.a===e.from&&r.b===e.to)||(r.b===e.from&&r.a===e.to)));
  if(r)out.push(...(r.a===e.from?r.samples:r.samples.slice().reverse()));
 }
 return out;
}
function ticketLedger(p){
 const panel=$('office-routes'),status=$('office-status');
 $('dispatch-ledger')?.remove();panel.hidden=false;
 if(!p?.legs)return;
 const box=document.createElement('div');box.id='dispatch-ledger';box.hidden=true;
 box.setAttribute('aria-label','Journey breakdown');
 for(const e of p.legs){
  const row=document.createElement('div');
  row.append(destNode('strong','',civLocation(e.from).name+' → '+civLocation(e.to).name),destNode('small','',trNames[e.mode]+' · '+Math.round(e.km).toLocaleString()+' km · '+trDuration(e.minutes/60)),destNode('b','',e.fare.toLocaleString()+' S'));
  box.append(row);
 }
 panel.after(box);
 const button=destNode('button','', 'Breakdown ▾');button.type='button';button.id='dispatch-details';
 status.replaceChildren(document.createTextNode('From '+civLocation(p.fromId).name+' · '+p.fare.toLocaleString()+' S  '),button);
 button.onclick=()=>{box.hidden=!box.hidden;panel.hidden=!box.hidden;button.textContent=box.hidden?'Breakdown ▾':'Tickets ▴';button.setAttribute('aria-expanded',String(!box.hidden))};
}

function showFinder(){
 const popup=$('transport-popup'),doc=document,box=doc.createElement('section');
 $('wayfinder')?.remove();box.id='wayfinder';
 box.innerHTML='<div><input type="search" placeholder="Town, landmark or terminal" aria-label="Find a location" autocomplete="off"><button type="button">Back</button></div><small role="status"></small><div class="matches"></div>';
 popup.append(box);
 const input=box.querySelector('input'),status=box.querySelector('small'),list=box.lastElementChild;
 box.querySelector('button').onclick=()=>{box.remove();$('dispatch-find').focus()};
 const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 const here=RF2_actual(),net=dispatch.network.net;
 const places=RF2_WORLD.locations.map(x=>({x,key:norm(x.name)}));
 const reachable=dispatch.network.reachable(here);
 function resolve(x){
  let root=x.id===8?civLocation(48):civLocation(x.id);
  while(root?.parent)root=civLocation(root.parent);
  if(root&&(root.id===here||reachable.has(root.id)))return root;
  if(!civCoords(x))return null;
  let best=null,dist=Infinity;
  for(const id of reachable.keys()){
   const stop=civLocation(id),d=trDistance(x,stop);
   if(d<dist){best=stop;dist=d}
  }
  return best;
 }
 function draw(){
  const q=norm(input.value),matches=places.filter(p=>p.key.includes(q)).sort((a,b)=>(a.key!==q)-(b.key!==q)||a.key.indexOf(q)-b.key.indexOf(q)||a.x.name.localeCompare(b.x.name));
  list.replaceChildren();
  status.textContent=matches.length?'From '+net.names.get(here)+' · '+matches.length+' matches':'No matching location. Try part of its name.';
  for(const {x} of matches){
   const stop=resolve(x),plan=stop&&reachable.get(stop.id),b=destNode('button','find-stop','');
   const fallback=stop&&stop.id!==x.id;
   b.type='button';b.disabled=!plan;
   b.append(destNode('strong','',x.name),destNode('small','',!stop?'No reachable stop':stop.id===here?'Already here · '+stop.name:(fallback?'Closest stop · '+stop.name+' · ':'')+trDuration(plan.minutes/60)+' · '+plan.fare.toLocaleString()+' S'));
   b.onclick=()=>{
    box.remove();dispatch.group=[];
    officeOpen(stop,'station',null,x);
   };
   list.append(b);
  }
 }
 input.oninput=draw;
 input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();list.querySelector('button:not(:disabled)')?.click()}};
 box.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();box.querySelector('button').click()}});
 draw();input.focus({preventScroll:true});
}
