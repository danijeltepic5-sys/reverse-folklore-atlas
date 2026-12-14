(function(){
 if(rfEmbedded||window.parent!==window||!['file:','content:'].includes(location.protocol))return;
 const view=$('view'), dock=document.createElement('div');
 dock.id='ct-dock';
 dock.innerHTML=`<button id="ct-locate" title="Centre the map on your preview traveller"></button><button id="ct-world" aria-expanded="false">World</button>
 <section hidden id="ct-panel"><strong>Imperial Observatory</strong><p id="ct-report"></p>
 <label>Map<select id="ct-map"><option value="auto">Flags → terrain</option></select></label>
 <label>Grid<select id="ct-grid"><option value="auto">Adaptive</option><option value="off">Hidden</option></select></label>
 <label>Height<select id="ct-height"></select></label><label>Geometry<select id="ct-lod"></select></label>
 <label>Sunlight<select id="ct-sun"><option value="0">Real time</option><option value="6">Preview +6 h</option><option value="12">Preview +12 h</option><option value="18">Preview +18 h</option></select></label><div id="ct-switches"></div><small id="ct-stats"></small></section>`;
 view.append(dock);
 const nav=view.querySelector('.rf2-mobile');
 if(nav){
  $('ct-panel').querySelector('strong').after(nav);
  nav.addEventListener('click',()=>panel(false));
 }
 const fragment=new URLSearchParams(location.hash.slice(1)),validCodes=['witch','knight','civilian'];
 function arrival(code,realm){
  if(!validCodes.includes(code))return null;
  const site=charterOrigin(realm||'lumenaria');if(!site)return null;
  const place=civLocation(site.id===21?24:site.id===22?28:{witch:4,knight:5,civilian:3}[code]);
  return place&&place.parent===site.id?{code,site,place,kingdom:charterRealms.find(r=>r.site===site.id).key}:null;
 }
 let saved=null;
 try{saved=JSON.parse(localStorage.getItem('realm_character_institution'))}catch{}
 let start=fragment.has('path')?arrival(fragment.get('path'),fragment.get('kingdom')):arrival(saved?.code,saved?.kingdom);
 const origin=start?.site||civLocation(1);
 const entry=document.createElement('div');entry.id='ct-entry';
 entry.innerHTML='<button type="button">Choose your path</button>';
 const restart=entry.firstElementChild;
 const visit=document.createElement('button');visit.type='button';visit.textContent='Open starting register';
 visit.onclick=()=>{if(start&&!trip){panel(false);civFocus(start.site.id);destinationOpen(start.place.id)}};
 entry.append(visit);$('ct-report').after(entry);
 let screen=null;
 function dismiss(){screen?.remove();screen=null;request()}
 restart.onclick=()=>{
  if(trip||screen)return;
  screen=document.createElement('section');screen.id='ct-charter';
  screen.innerHTML='<button type="button" aria-label="Back to Atlas">×</button><iframe sandbox="allow-scripts" title="Izaberi svoj put"></iframe>';
  screen.querySelector('button').onclick=dismiss;
  screen.querySelector('iframe').srcdoc=new TextDecoder().decode(Uint8Array.from(atob('RF_CHARTER_BASE64'),s=>s.charCodeAt(0)));
  panel(false);pauseSpin();view.append(screen);
 };
 window.addEventListener('message',e=>{
  if(!screen||e.source!==screen.querySelector('iframe').contentWindow||trip||e.data?.type!=='rf-charter-preview')return;
  const next=arrival(e.data.code,e.data.kingdom);if(!next)return;
  start=next;current=trSite(next.site);follow=false;
  try{history.replaceState(null,'','#kingdom='+next.kingdom+'&path='+next.code)}catch{}
  dismiss();panel(false);RF26_closeTicket();officeClose();destinationClose();refresh();civFocus(next.site.id);
 });
 window.ctOrigin=()=>start&&({code:start.code,kingdom:start.kingdom,city:start.site.id,location:start.place.id});
 let current=trSite(origin),trip=null,follow=false,auto=true,grid='auto';
 travelActor={account:900000001,character:'You'};
 travelLedger=RFTravelCore.empty(SURVEY_DATA.revision);
 trStateCompute=()=>({current,journey:trip,status:trip?'in-transit':'present',progress:trip?clamp((Date.now()-trip.at)/(trip.eta-trip.at),0,1):0});
 const invalidate=()=>{trStateTick=steadyTick=-1};
 invalidate();
 window.ctPosition=()=>current.id;
 window.ctPortAudit=()=>{
  const ports=officeTerminals().filter(x=>x.kind==='port'&&RF25_PORTS.has(x.id));
  const seen=new Set(ports.map(p=>p.id));
  return {missing:[...RF25_PORTS].filter(id=>!seen.has(id)),count:seen.size,
   noSailings:ports.filter(x=>!officeAvailable(x,'port').length).map(x=>x.id)};
 };
 window.ctReadout=()=>({
  site:current.id,coords:livingCoords(trState()),mode:trip?.mode,progress:trState().progress,
  waterMs,waterActive,materialReady,rotation:Array.from(rotation()),spin:$('spin').checked,
  sun:Array.from(fxSunWorld),height:$('strength').value,tiles:cache.size,solar:$('terminator').checked,grid:territoryKey(),map:$('pol-map').value,
  triangles:lodTotalTriangles(),lodError,level:lodDetail,
  weather:trip?.weather,weatherRules:{storm:passageEffect('ship',{condition:'thunderstorm'},0).factor,
  railSnow:passageEffect('railway',{condition:'snow'},0).factor}
 });
 // Use the same 3-D samples as the line renderer, including harbour connectors.
 let sea=null,pinFrame=0;
 function seaPoint(now){
  const strength=$('relief').checked?Number($('strength').value):0;
  if(!sea||sea.trip!==trip||sea.strength!==strength){
   const pts=tripSamples({from:trip.from.id,to:trip.to.id,mode:trip.mode,maritime:trip.mode==='ship'},strength).map(q=>q.visual);
   if(pts.length<2)return null;
   const lens=[0];
   for(let i=1;i<pts.length;i++)lens.push(lens[i-1]+trKm(pts[i-1],pts[i]));
   sea={trip,strength,pts,lens};
  }
  const {pts,lens}=sea,progress=clamp((now-trip.at)/(trip.eta-trip.at),0,1);
  const d=progress*lens.at(-1);
  let l=0,h=lens.length-1;
  while(h-l>1){const m=(l+h)>>1;if(lens[m]<=d)l=m;else h=m}
  const a=pts[l],b=pts[h],u=clamp((d-lens[l])/Math.max(.000001,lens[h]-lens[l]),0,1);
  return a.map((v,i)=>v+(b[i]-v)*u);
 }
 function glide(){
  pinFrame=0;
  if(!trip||!['ship','railway'].includes(trip.mode)||document.hidden)return;
  if(follow&&!officeSite&&!destinationId&&!surveyOpen&&!cityCurrent){request();return}
  if(!cityCurrent&&!surveyOpen&&civFrame){
   window.ctShip=seaPoint(Date.now());
   const pin=$('travel-pin').querySelector('.living-pin[data-mode="ship"],.living-pin[data-mode="railway"]');
   const p=window.ctShip&&civProject(window.ctShip,civFrame);
   if(pin){
    const on=p&&p[0]>=0&&p[1]>=0&&p[0]<=civFrame.cw&&p[1]<=civFrame.ch;
    if(pin.hidden===!!on)pin.hidden=!on;
    if(on)pin.style.transform='translate('+p[0].toFixed(2)+'px,'+p[1].toFixed(2)+'px) translate(-50%,-100%)';
   }
  }
  pinFrame=requestAnimationFrame(glide);
 }
 function startGlide(){if(['ship','railway'].includes(trip?.mode)&&!pinFrame&&!document.hidden)pinFrame=requestAnimationFrame(glide)}
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){startGlide();request()}});

 window.ctFrame=()=>{
  if(['ship','railway'].includes(trip?.mode)){
   window.ctShip=seaPoint(Date.now());
   if(follow&&!officeSite&&!destinationId&&!surveyOpen&&!cityCurrent)request();
   else startGlide();
  }
  if(surveyOpen||cityCurrent)return;
  const map=$('pol-map');
  if(auto&&((map.value==='heraldic'&&zoom>4.6)||(map.value==='physical'&&zoom<3.6))){
   map.value=zoom>4.6?'physical':'heraldic';updateZoneLegend();
  }
  if(grid==='auto'&&$('grid').checked&&!dragging){
   const d=$('density');if(zoom>3.8)d.value='32';else if(zoom<3)d.value='16';
  }
  if(follow&&trip&&!dragging&&!officeSite&&!destinationId&&!zoomCoasting()&&!pointers.size){
   const ship=window.ctShip;
   if(ship){
    zoomAnchor={world:trNorm(ship),radius:Math.hypot(...ship),x:0,y:0,start:Math.log(zoom),end:Math.log(targetZoom),center:false};
    return;
   }
   const pos=livingCoords(trState());
   if(pos)zoomAnchor={world:civDirection(...pos),radius:Math.hypot(...civSurface(...pos,$('relief').checked?Number($('strength').value):0)),x:0,y:0,start:Math.log(zoom),end:Math.log(targetZoom),center:false};
  }
 };
 const stop=e=>{if(!dock.contains(e.target)){follow=false;startGlide()}};
 for(const type of ['pointerdown','wheel'])view.addEventListener(type,stop,{capture:true,passive:true});
 const select=(dst,src)=>{for(const o of $(src).options)$(dst).append(o.cloneNode(true))};
 select('ct-map','pol-map');select('ct-grid','density');select('ct-lod','terrainLOD');
 $('ct-map').value='auto';$('ct-grid').value='auto';$('ct-lod').value=$('terrainLOD').value;
 function change(id,v){const el=$(id);if(typeof v==='boolean')el.checked=v;else el.value=v;el.dispatchEvent(new Event('change'));request()}
 $('ct-map').onchange=e=>{auto=e.target.value==='auto';change('pol-map',auto?(zoom>4.6?'physical':'heraldic'):e.target.value)};
 $('pol-map').addEventListener('change',e=>{if(e.isTrusted){auto=false;$('ct-map').value=e.target.value}});
 $('ct-grid').onchange=e=>{grid=e.target.value;change('grid',grid!=='off');if(grid!=='off')change('density',grid==='auto'?(zoom>3.8?'32':'16'):grid)};
 $('density').addEventListener('change',e=>{if(e.isTrusted)$('ct-grid').value=grid=e.target.value});
 $('ct-lod').onchange=e=>change('terrainLOD',e.target.value);
 select('ct-height','strength');change('strength','0.04');$('ct-height').value='0.04';
 $('ct-height').onchange=e=>change('strength',e.target.value);
 $('ct-sun').onchange=e=>{window.ctSunOffset=Number(e.target.value)*3600000;change('terminator',true);report()};
 const toggles=['terminator','spin','waterIdle','relief','ocean','motion'];
 for(const [i,label] of ['Day & night','Rotation','Moving water','Relief','Ocean','Animation'].entries()){
  const id=toggles[i],l=document.createElement('label');
  l.innerHTML='<input type="checkbox" id="ct-'+id+'">'+label;
  $('ct-switches').append(l);$(id).checked=true;
  $('ct-'+id).onchange=e=>{change(id,e.target.checked)};
 }

 $('regionalDetail').checked=true; $('density').value='16';$('grid').checked=true;
 const light=document.querySelector('#rf2-transport .rf2-primary:last-of-type');
 function report(){
  if(light&&/chart|day & night/i.test(light.textContent))light.textContent=$('terminator').checked?'◐  Local day & night':'☼  Daylight chart';
  if($('ct-panel').hidden)return;
  const pos=livingCoords(trState());if(!pos)return;
  const [lat,lon]=pos,c=geoClimate(lat,lon),w=RFWeather.at(lat,lon);
  $('ct-report').textContent=(trip?'En route':start?start.place.name+' · '+current.name:current.name)+' · '+geoClock(geoTimeZone(lon)).slice(11)+'\n'+w.temperature.toFixed(1)+' °C · '+w.condition.replaceAll('-',' ')+' · '+Math.round(w.windSpeed)+' km/h\n'+c.name+' · mean '+c.mean.toFixed(1)+' °C';
  $('ct-height').value=$('strength').value;
  $('ct-lod').value=$('terrainLOD').value;
  if(!$('terminator').checked){$('ct-sun').value='0';window.ctSunOffset=0}
  for(const id of toggles)$('ct-'+id).checked=$(id).checked;
  $('ct-stats').textContent=$('pol-map').value+' · '+($('grid').checked?$('density').selectedOptions[0].text:'grid hidden')+' · '+lodTotalTriangles().toLocaleString('en-US')+' terrain triangles';
 }
 function panel(open){$('ct-panel').hidden=!open;$('ct-world').setAttribute('aria-expanded',String(open));report()}
 $('ct-world').onclick=()=>panel($('ct-panel').hidden);
 document.addEventListener('pointerdown',e=>{if(!dock.contains(e.target))panel(false)},true);
 document.addEventListener('keydown',e=>{if(e.key==='Escape')panel(false)});
 function locate(){panel(false);if(start&&!trip){civFocus(start.site.id);return;}RF26_closeTicket();officeClose();destinationClose();trLocate();follow=!!trip}
 $('ct-locate').onclick=locate;
 function refresh(){
  restart.disabled=!!trip;visit.hidden=!start||!!trip;
  invalidate();trRender();request();
  $('ct-locate').textContent=trip?'◈ Follow '+trip.stages.at(-1).to.name:'◈ '+(start?start.place.name:current.name);
  $('ct-locate').setAttribute('aria-label',trip?'Follow journey':'Locate preview traveller in '+current.name);
 }
 function quote(q,from){
  if(q.legs){
   const stages=q.legs.map(e=>quote({mode:e.mode,to:{id:e.to}},e.from));
   if(stages.includes(null))return null;
   const hours=stages.reduce((sum,j)=>sum+j.hours*j.weather.factor,0);
   return {...stages[0],to:stages.at(-1).to,legs:q.legs,stages,hours:q.hours,weather:{factor:q.hours?hours/q.hours:1,label:"Itinerary"}};
  }
  const r=dispatch.network.services.find(r=>r.mode===q.mode&&((r.a===from&&r.b===q.to.id)||(r.b===from&&r.a===q.to.id)));
  if(!r)return null;
  let path=RF23_VISUAL[RF23_key(r)]||r.geoPath;
  if(r.mode==='ship'&&path!==r.geoPath)path=[r.geoPath[0],...path,r.geoPath.at(-1)];
  if(r.a!==from)path=path.slice().reverse();
  const j={from:trSite(civLocation(from)),to:trSite(civLocation(q.to.id)),mode:r.mode,geoPath:path,hours:r.minutes/60};
  j.weather=passageForecast(j,Date.now());
  if(j.mode==='railway')j.weather.factor=clamp(j.weather.factor,4/(j.hours*60),5/(j.hours*60));
  return j;
 }
 function depart(j){
  if(trip)return;
  start=null;current=j.from;const at=Date.now(),stages=j.stages||[j];
  let cursor=at;
  for(const stage of stages){
   stage.at=cursor;cursor+=Math.round(stage.hours*3600000*stage.weather.factor);stage.eta=cursor;
  }
  while(stages.length&&stages[0].mode==='portal')current=stages.shift().to;
  if(!stages.length){
   panel(false);RF26_closeTicket();officeClose();destinationClose();follow=false;
   refresh();civFocus(current.id);return;
  }
  window.ctFocus={from:j.from.id,to:j.to.id,mode:j.mode,maritime:j.mode==='ship',legs:j.legs};
  trip={...stages[0],id:'preview-'+at,stages,index:0,finish:cursor};
  refresh();panel(false);RF26_closeTicket();officeClose();destinationClose();follow=false;framePassage(window.ctFocus);startGlide();
 }
 function controls(id,status,get){
  const btn=document.createElement('button');btn.type='button';btn.id='ct-'+id;btn.className='ct-board';
  $(id).style.setProperty('display','none','important');$(id).after(btn);
  return ()=>{
   const [q,from]=get(),j=q&&quote(q,from);
   $(status).textContent=trip?'Underway · '+trip.to.name:j?passageText(j.weather)+' · '+trDuration(j.hours*j.weather.factor)+' · no charge':'Local preview · no Shillings spent';
   btn.disabled=!j||!!trip;
   btn.textContent=trip?'Journey underway':!j?'Choose a route':j.hours?'Travel · '+trDuration(j.hours*j.weather.factor):'Travel instantly';
   btn.title=j?'Preview from '+j.from.name+' to '+j.to.name:'Choose a route';
   btn.onclick=()=>{if(j)depart(j)};
  };
 }
 const office=controls('office-begin','office-status',()=>{const q=officeSelected!==''?officePlans[Number(officeSelected)]:null;return [q,q?.fromId]});
 const foot=document.createElement('div');foot.id='dispatch-foot';
 $('ct-office-begin').before(foot);foot.append($('ct-office-begin'),$('office-post'));
 const tickets=controls('rf2-buy','rf2-live-status',()=>[RF2_liveSelected,RF2_from]);
 const validate=officeValidate,render=RF2_renderRoutes;
 officeValidate=function(){validate();office();ticketLedger(officeSelected!==''?officePlans[Number(officeSelected)]:null)};
 RF2_renderRoutes=function(){render();tickets()};
 refresh();report();if(start)requestAnimationFrame(()=>civFocus(origin.id));
 setInterval(()=>{
  if(trip){
   trStateTick=-1;
   while(Date.now()>=trip.eta&&trip.index+1<trip.stages.length){
    const index=trip.index+1;current=trip.to;
    trip={...trip,...trip.stages[index],index};sea=null;window.ctShip=null;
    invalidate();refresh();startGlide();
   }
   if(Date.now()>=trip.eta){
    current=trip.to;trip=null;window.ctFocus=null;window.ctShip=null;sea=null;
    if(pinFrame)cancelAnimationFrame(pinFrame);pinFrame=0;const centre=follow;follow=false;
    refresh();if(centre)locate();if(officeSite)officePopulate();if(!$('rf2-ticket').hidden)RF2_renderRoutes();
   }else{
    if(!['ship','railway'].includes(trip.mode))steadyTick=-1;
    passageUpdate(trState());if(!['ship','railway'].includes(trip.mode))request();
   }
  }
 },125);
 setInterval(report,600);
})();
