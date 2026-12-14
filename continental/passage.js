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
 const origin=political.locations.find(x=>x.source==='f8'&&!x.parent)||civLocation(1);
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
 window.ctFrame=()=>{
  if(surveyOpen||cityCurrent)return;
  const map=$('pol-map');
  if(auto&&((map.value==='heraldic'&&zoom>4.6)||(map.value==='physical'&&zoom<3.6))){
   map.value=zoom>4.6?'physical':'heraldic';updateZoneLegend();
  }
  if(grid==='auto'&&$('grid').checked&&!dragging){
   const d=$('density');if(zoom>3.8)d.value='32';else if(zoom<3)d.value='16';
  }
  if(follow&&trip&&!dragging&&!officeSite&&!destinationId&&!zoomCoasting()&&!pointers.size){
   const pos=livingCoords(trState());
   if(pos)zoomAnchor={world:civDirection(...pos),radius:Math.hypot(...civSurface(...pos,$('relief').checked?Number($('strength').value):0)),x:0,y:0,start:Math.log(zoom),end:Math.log(targetZoom),center:false};
  }
 };
 const stop=e=>{if(!dock.contains(e.target))follow=false};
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
  $('ct-report').textContent=(trip?'En route':current.name)+' · '+geoClock(geoTimeZone(lon)).slice(11)+'\n'+w.temperature.toFixed(1)+' °C · '+w.condition.replaceAll('-',' ')+' · '+Math.round(w.windSpeed)+' km/h\n'+c.name+' · mean '+c.mean.toFixed(1)+' °C';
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
 function locate(){panel(false);RF26_closeTicket();officeClose();destinationClose();trLocate();follow=!!trip}
 $('ct-locate').onclick=locate;
 function refresh(){
  invalidate();trRender();request();
  $('ct-locate').textContent=trip?'◈ Follow '+trip.to.name:'◈ '+current.name;
  $('ct-locate').setAttribute('aria-label',trip?'Follow journey':'Locate preview traveller in '+current.name);
 }
 function quote(q,from){
  const r=RF2_ROUTES.find(r=>r.mode===q.mode&&((r.a===from&&r.b===q.to.id)||(r.b===from&&r.a===q.to.id)));
  if(!r)return null;
  let path=RF23_VISUAL[RF23_key(r)]||r.geoPath;
  if(r.mode==='ship'&&path!==r.geoPath)path=[r.geoPath[0],...path,r.geoPath.at(-1)];
  if(r.a!==from)path=path.slice().reverse();
  const j={from:trSite(civLocation(from)),to:trSite(civLocation(q.to.id)),mode:r.mode,geoPath:path,hours:r.minutes/60};
  j.weather=passageForecast(j,Date.now());return j;
 }
 function depart(j){
  if(trip)return;
  current=j.from;const at=Date.now();
  trip={...j,id:'preview-'+at,at,eta:at+Math.round(45000*j.weather.factor)};
  window.ctFocus={from:j.from.id,to:j.to.id,mode:j.mode,maritime:j.mode==='ship'};
  refresh();locate();
 }
 function controls(id,status,get){
  const btn=document.createElement('button');btn.type='button';btn.id='ct-'+id;btn.className='ct-board';
  $(id).style.setProperty('display','none','important');$(id).after(btn);
  return ()=>{
   const [q,from]=get(),j=q&&quote(q,from);
   $(status).textContent=trip?'Preview underway · '+trip.to.name:j?passageText(j.weather)+' · '+trDuration(j.hours*j.weather.factor)+' · no charge':'Local preview · no Shillings spent';
   btn.disabled=!j||!!trip;
   btn.textContent=trip?'Journey underway':!j?'Choose a route':'Preview from '+j.from.name+' · '+Math.round(45*j.weather.factor)+'s';
   btn.onclick=()=>{if(j)depart(j)};
  };
 }
 const office=controls('office-begin','office-status',()=>{const q=officeSelected!==''?officePlans[Number(officeSelected)]:null;return [q,q?.fromId]});
 const tickets=controls('rf2-buy','rf2-live-status',()=>[RF2_liveSelected,RF2_from]);
 const validate=officeValidate,render=RF2_renderRoutes;
 officeValidate=function(){validate();office()};
 RF2_renderRoutes=function(){render();tickets()};
 refresh();report();
 setInterval(()=>{
  if(trip){
   invalidate();
   if(Date.now()>=trip.eta){
    current=trip.to;trip=null;window.ctFocus=null;const centre=follow;follow=false;
    refresh();if(centre)locate();if(officeSite)officePopulate();if(!$('rf2-ticket').hidden)RF2_renderRoutes();
   }else{
    passageUpdate(trState());request();
   }
  }
 },125);
 setInterval(report,600);
})();
