// Browse through the native ticket office. Leave purchase and travel state untouched.
function continentalPlan(ticket){
 const net=timetable({sites:RF2_WORLD.locations.filter(x=>!x.parent).map(x=>[x.id,x.name]),offers:RF2_ROUTES.map(r=>[r.a,r.b,r.mode,r.minutes,r.fare,r.km])});
 const block=RF2_node('details','ct-plan'),title=RF2_node('summary','','Plan a connecting journey');
 const dest=RF2_node('select','rf2-select'),policy=RF2_node('select','rf2-select'),out=RF2_node('div','ct-itinerary');
 dest.setAttribute('aria-label','Final destination');policy.setAttribute('aria-label','Route preference');
 for(const [id,name] of [...net.names].sort((a,b)=>a[1].localeCompare(b[1],'en')))dest.add(new Option(name,id));
 for(const [k,v] of [['minutes','Fastest'],['fare','Cheapest'],['legs','Fewest legs']])policy.add(new Option(v,k));
 dest.value='21';
 const check=document.createElement('input');check.type='checkbox';check.checked=true;
 const label=RF2_node('label');label.append(check,' Include portals');
 function draw(){
  if(!block.open)return;
  out.replaceChildren();const end=Number(dest.value);
  if(end===RF2_from){out.textContent='Choose another destination.';return}
  const trip=journeys(net,RF2_from,policy.value,Object.keys(modes).filter(m=>check.checked||m!=='portal')).get(end);
  if(!trip){out.textContent='No connection available.';return}
  const time=m=>[m>=60?Math.floor(m/60)+'h':'',m%60?m%60+'m':''].filter(Boolean).join(' ');
  out.append(RF2_node('strong','',time(trip.minutes)+' · '+trip.fare.toLocaleString('en-US')+' Shillings'));
  for(const e of trip.path){
   const row=RF2_btn(net.names.get(e.from)+' → '+net.names.get(e.to),()=>RF2_focus(e.to),'ct-leg');
   row.append(RF2_node('small','',modes[e.mode]+' · '+time(e.minutes)+' · '+e.fare.toLocaleString('en-US')+' S'));
   out.append(row);
  }
  out.append(RF2_node('small','','Select a leg to locate its arrival. Estimates exclude waits. Each service is ticketed separately.'));
 }
 block.append(title,dest,policy,label,out);ticket.insertBefore(block,$('rf2-options'));
 block.ontoggle=draw;block.onchange=draw;ticket.querySelector('[aria-label="Departure"]').addEventListener('change',draw);
 const open=RF2_openSite;RF2_openSite=function(id){open(id);if(+dest.value===RF2_from)dest.value=RF2_from===2?'1':'2';draw()};
}
