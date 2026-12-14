"""Build a local player preview without touching the published Atlas entry point."""
import base64,ast,hashlib,re,sys
from pathlib import Path
here=Path(__file__).resolve().parent
base=Path(sys.argv[1]) if len(sys.argv)>1 else here.parent
doc=(base/'index.html').read_bytes()
sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha(doc)=='bfaf4f7e00c4f1de4e903df3571f3e861ece132e4df218acb57edd5dd8521843'
s=doc.decode()
def patch(a,b):
 global s
 assert s.count(a)==1,(s.count(a),a[:70])
 s=s.replace(a,b,1)
# Import the staging workflow's literal UI replacements, never execute workflow code.
lines=(here.parent/'.github/workflows/atlas-test.yml').read_text().splitlines()
literal=lambda line:ast.literal_eval(line.split('=',1)[1].strip())
for line in lines:
 if line.strip().startswith(('patches=[','patches +=')):
  for a,b in literal(line):patch(a,b)
assert sha(s.encode())=='967713d481c2dc2593a4b04c7bbe59f4167b8ab5196b7b9c6aeadb5c3f8ada2b'
for key in ('controls =',):
 patch('</head><body><main id="iae-lab">',literal(next(l for l in lines if l.strip().startswith(key)))+'</head><body><main id="iae-lab">')
patch('</head><body><main id="iae-lab">','<style>'+(here/'style.css').read_text()+'</style></head><body><main id="iae-lab">')
# Use Confluence's settled depression angle, easing and a center-preserving focus flight.
patch('const LOCAL_MAX_DEPRESSION=55;','const LOCAL_MAX_DEPRESSION=35;')
patch('edgeDelta*(1-Math.exp(-clamp(dt,0,50)/520))','edgeDelta*(1-Math.exp(-clamp(dt,0,125)/460))')
patch('setOrientation(lon*Math.PI/180,lat*Math.PI/180);zoomAnchor={world:civDirection(lat,lon)',"""const startTime=performance.now(),flight=$('motion').checked&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
zoomAnchor={flightStart:flight?startTime:null,flightGain:0,world:civDirection(lat,lon)""")
patch('if(desired)rotateBetween(toView(a.world,basis),desired);if(Math.abs(zoom-targetZoom)',"""if(desired){
 let gain=1;
 if(a.flightStart!=null){
  const s=smooth(clamp((performance.now()-a.flightStart)/650,0,1));
  gain=clamp((s-a.flightGain)/Math.max(.000001,1-a.flightGain),0,1);
  a.flightGain=s;
  if(s<1){cameraMoving=true;request()}else{gain=1;a.flightStart=null}
 }
 const current=toView(a.world,basis);
 if(current[0]*desired[0]+current[1]*desired[1]+current[2]*desired[2]<-.99999999)rotateView(.001,0);
 rotateBetween(toView(a.world,basis),desired,gain);
}if(Math.abs(zoom-targetZoom)""")
patch('tau=mobileDevice?300:420','tau=320')
patch('gain=1-.28*deep','gain=zoom<=12?1/(1+Math.max(0,zoom-5)*.08):1/(1.56+.28*deep)')
patch("function RF2_focus(id){RF26_closeTicket();","function RF2_focus(id){document.querySelectorAll('.rf2-expanded').forEach(e=>e.classList.remove('rf2-expanded'));RF26_closeTicket();")
patch("function RF2_openSite(id){const x=","function RF2_openSite(id){document.querySelectorAll('.rf2-expanded').forEach(e=>e.classList.remove('rf2-expanded'));const x=")
patch("$('office-status').textContent=!rfTravel?", "$('office-status').textContent=!rfEmbedded?'Preview · book through the forum':!rfTravel?")
patch('RF22_routes(0).filter','RF22_routes(0,RF23_view()).filter')
patch('visiblePins:RF2_nodes.filter(r=>!r.b.hidden).length','visiblePins:RF2_nodes.filter(r=>r.b&&!r.b.hidden).length')
patch('width=Math.min(246,w-32)','width=Math.min(286,w-32)')
patch('above>=Math.min(322,h*.48)','above>=Math.min(362,h*.48)')
patch('height=Math.min(322,h*.48','height=Math.min(362,h*.48')
patch('RF2_setup();request();',"""RF2_setup();
(function(){
"""+(here/'planner.mjs').read_text().replace('export ','')+(here/'planner.js').read_text()+"""
continentalPlan($('rf2-ticket'));
})();
request();""")
patch('</head><body><main id="iae-lab">','<style>'+(here/'passage.css').read_text()+'</style></head><body><main id="iae-lab">')
patch("continentalPlan($('rf2-ticket'));","continentalPlan($('rf2-ticket'));\n"+(here/'passage.js').read_text().replace('RF_CHARTER_BASE64',base64.b64encode((here/'choose-path.html').read_bytes()).decode()))
patch('advanceZoom(dt);rfReportCamera(t);','advanceZoom(dt);window.ctFrame?.();rfReportCamera(t);')
patch('mobileDevice?250:100','mobileDevice?67:42')
patch('const RF2_actual=()=>rfTravel?.current?.id||null;', 'const RF2_actual=()=>rfTravel?.current?.id||window.ctPosition?.()||null;')
patch('function RF23_view(){',"""function RF23_view(){
 if(window.ctFocus&&!officeSite&&$('rf2-ticket')?.hidden)return window.ctFocus;""")
# Let the water layer load its normal maps without enabling the heavier land detail on phones.
patch("fade>.001||!mobileDevice&&$('ocean').checked&&zoom>1.5","fade>.001||$('ocean').checked&&zoom>1.5&&(!mobileDevice||$('waterIdle').checked)")
patch("materialReady&&(!mobileDevice||$('regionalDetail').checked)&&!","materialReady&&(!mobileDevice||$('waterIdle').checked||$('regionalDetail').checked)&&!")
patch("if(isAuto){p.cloudOpacity='0.7';p.waterIdle=false;}","if(isAuto){p.cloudOpacity='0.7';p.waterIdle=$('waterIdle').checked;}")
patch("function steadyInspect(){clearNavigation();targetZoom=zoom;zoomVelocity=0;$('spin').checked=true;pauseSpin();}","function steadyInspect(){clearNavigation();targetZoom=zoom;zoomVelocity=0;pauseSpin();}")
patch("targetZoom=8;$('spin').checked=true;$('civ-show')","targetZoom=8;$('civ-show')")
patch("targetZoom=8;$('spin').checked=true;atlasHide();","targetZoom=8;atlasHide();")
# Match the sphere and terrain shaders. Keep the terminator, lift dark midtones with cool reflected light.
marker='// Emissive amber settlements on the dark hemisphere; fade at street/terrain scale.'
assert s.count(marker)==2
s=s.replace(marker,"""float lunar=(1.-sunlight)*(.55+.45*fxA.w);
 col+=lunar*(sqrt(max(col,vec3(0.)))*vec3(.45,.52,.60)+vec3(.018,.03,.052));
 """+marker)
patch("$('passage-eta').textContent=s.status===","$('passage-eta').textContent=window.ctFocus?'Preview · '+Math.max(0,Math.ceil((j.eta-Date.now())/1000))+'s':s.status===")
# Keep all 49 padded tile slots. Sample the exact NPOT backing store in both terrain passes and the political mask.
patch('setupTex(atlas,canStream?2048:1,canStream?2048:1','setupTex(atlas,canStream?1806:1,canStream?1806:1')
for coord,expected in [('cell',4),('c',2)]:
 expr='258.+vec2(1.)+fract('+coord+')*256.)/2048.'
 assert s.count(expr)==expected
 s=s.replace(expr,expr.replace('2048.','1806.'))
patch('ready.length>=6','ready.length+inflight.size>=(mobileDevice?3:6)')
patch('mobileDevice?(atlasQuiet()&&civNodes.length<shown.length&&atlasClaimHeavy()?2:0):32','32')
patch('.rf2-mobile,#iae-open,#atlas-travel-chip','.rf2-mobile,#iae-open,#atlas-travel-chip,#ct-dock')
patch("solarState=solarAt(Date.now());","solarState=solarAt(Date.now()+(window.ctSunOffset||0));")
patch('</head><body><main id="iae-lab">','<style>'+(here/'dispatch.css').read_text()+'\n'+(here/'charter.css').read_text()+'</style></head><body><main id="iae-lab">')
def span(a,b,replacement):
 global s
 i=s.rindex(a);j=s.index(b,i)
 s=s[:i]+replacement+'\n'+s[j:]
span('function officeClose(){','function steadyInspect()', '')
span('function officeOpen(site,kind){','function officePopulate()', '')
span('function officeDraw(){','function officeAdminRefresh()', (here/'charter.js').read_text()+'\n'+(here/'dispatch.js').read_text())
span('function RF23_nodePositions(f,focus){','function RF23_drawNode(', '')
span("row.append(destNode('strong','',p.name),destNode('small','',Math.round(p.distanceKm)",'if(p.id===old)',"""row.append(destNode('strong','',p.name),destNode('small','',Math.round(p.distanceKm).toLocaleString()+' km   ·   '+trDuration(p.hours)),destNode('span','dispatch-fare',p.fare?Number(p.fare).toLocaleString()+' S':'Free'));
 if(p.live&&!p.enabled)row.append(destNode('small','','Unavailable'));""")
patch("const layer=$('civ-markers'),visible=","dispatchIndex();const layer=$('civ-markers'),visible=")
patch('if(x.parent||x.lat===null||officeTerminal(x))continue;',"""if(x.parent||x.lat===null||officeTerminal(x)||($('civ-roads').checked&&dispatch.places.has(x.id)))continue;""")
patch('nodes:RF23_nodePositions(f,focus)','nodes:dispatchPoints(f,focus)')
patch(" RF22_draw(civFrame,hidden);"," $('transport-markers').hidden=hidden;RF22_draw(civFrame,hidden);")
patch("if(t-RF25_lastPaint>=40)","if(t-RF25_lastPaint>=(mobileDevice?68:40)&&!atlasInput())")
patch('const seconds=t/1000;', 'dispatch.counts.paints++;const seconds=t/1000;')
patch("const rails=paths.railway.concat(paths.selectedRail),detail=zoom>=2.5;","const rails=paths.railway.concat(paths.selectedRail),detail=zoom>=2.5,metal=dispatchMetal(c,w,h,f);")
patch("stroke(rails,'#c9a46a',2.65)","stroke(rails,metal,2.65)")
patch("stroke(rails,'#d5b77b',1.10)","stroke(rails,metal,1.28)")
patch("if(detail){sleepers(rails);","if(detail){if(!mobileDevice||!atlasInput())sleepers(rails);")
patch("size*(row.minor&&!row.selected?.55:1)", "size*(row.selected?1.9:zoom<1.7?1:row.minor?1.35:1.65)")
patch("political.revision,JSON.stringify(focus),zoom].join","political.revision,JSON.stringify(focus),zoom,officeKind,$('terminator').checked,fxLight[0].toFixed(2),fxLight[1].toFixed(2),mobileDevice&&atlasInput()].join")
patch("function RF2_markerFrame(){","""window.dispatchState=()=>({counts:{...dispatch.counts},points:RF25_scene?.nodes.map(n=>({id:n.x.id,x:n.p[0],y:n.p[1],members:n.members.map(m=>m.x.id)})),pending:dispatch.pending,open:officeShown,kind:officeKind});
function RF2_markerFrame(){""")
patch("cv.addEventListener('pointerdown',e=>{if(e.pointerType", "cv.addEventListener('pointerdown',e=>{if(dispatch.pending)officeClose();if(e.pointerType")
patch("function adjust(mult,cx,cy,withMomentum=false){","function adjust(mult,cx,cy,withMomentum=false){if(zoomAnchor?.routeFit)stopZoom();")

span('function RF25_project(r,f,direction){','function RF25_lengths(part)', '')
patch("RF2_liveSelected=q;RF2_notice='';","if(dispatchService(RF2_from,q.to.id,q.mode))return;RF2_liveSelected=q;RF2_notice='';")
patch("()=>RF2_focus(e.to),'ct-leg'","()=>{if(!dispatchService(e.from,e.to,e.mode))RF2_focus(e.to)},'ct-leg'")
patch("Select a leg to locate its arrival.","Select a leg for its terminal or overland destination.")
patch("Math.hypot(...civSurface(...q,strength))+.0015","Math.hypot(...civSurface(...q,strength))+(i===0||i===geo.length-1?0:.0015)")
patch('const radius=a.radius||1,desired=spherePoint(x*w/(r*radius),y*h/(r*radius),[cameraLens[0]*radius,cameraLens[1]/radius,cameraLens[2]/radius]);',"""const radius=a.radius||1,lensAtTarget=[cameraLens[0]*radius,cameraLens[1]/radius,cameraLens[2]/radius];
let desired=spherePoint(x*w/(r*radius),y*h/(r*radius),lensAtTarget);
if(!desired&&a.terminal){for(let k=.9;k>=0&&!desired;k-=.1)desired=spherePoint(k*x*w/(r*radius),k*y*h/(r*radius),lensAtTarget);}""")

patch('if(!coords)continue;if(row.strength!==civFrame.strength)',"if(!coords)continue;if(self&&window.ctShip&&s?.journey?.mode==='ship'){row.surface=window.ctShip;row.strength=civFrame.strength;}else if(row.strength!==civFrame.strength)")
patch("p[0].toFixed(1)}px,${(p[1]-offset).toFixed(1)", "p[0].toFixed(2)}px,${(p[1]-offset).toFixed(2)")
patch("$('passage-fill').style.width=pct+'%';","$('passage-fill').style.transform='scaleX('+(pct/100)+')';")
patch("const from=kind==='land'?current:root.id;","const from=kind==='land'?(dispatch.landOrigin??current):root.id;")
patch("rfOfficeStaff(panel);officeValidate();request();};panel.append(row);","rfOfficeStaff(panel);officeValidate();if(dispatch.pending){steadyInspect();cameraMoving=false;officeDraw()}framePassage();request();};panel.append(row);")
patch("RF2_liveSelected=q;RF2_notice='';RF2_renderRoutes();request();","RF2_liveSelected=q;RF2_notice='';RF2_renderRoutes();framePassage();request();")
patch("const spinning=$('spin').checked","const spinning=!window.ctFocus&&!RF2_liveSelected&&$('spin').checked")
patch("stroke(rails,'rgba(37,27,20,.82)'","c.save();c.globalAlpha=.32+.68*smooth(clamp((zoom-1)/1.5,0,1));stroke(rails,'rgba(37,27,20,.82)'")
patch("else stroke(rails,metal,1.28);","else stroke(rails,metal,.82+.46*smooth(clamp((zoom-1)/1.5,0,1)));c.restore();")
patch("continentalPlan($('rf2-ticket'));","""dispatch.network=stopNetwork(RF2_ROUTES,RF2_WORLD.locations.filter(x=>!x.parent).map(x=>[x.id,x.name]));
continentalPlan($('rf2-ticket'));""")
patch("function RF23_emphasis(r,focus){","""function RF23_emphasis(r,focus){
 if(dispatch.network?.bypass(r))return 0;
 if(focus.legs)return legMatch(r,focus)?2:r.mode==='railway'?1:0;""")
patch("return selected?2:r.render===false?0:1;","return selected?2:1;")
patch("function RF25_direction(r,focus){return focus.from===r.b?-1:1;}", "function RF25_direction(r,focus){return (legMatch(r,focus)?.from??focus.from)===r.b?-1:1;}")
patch("if(officeKind==='land')return p?", "if(p?.legs)return {from:p.fromId,to:p.to.id,mode:p.mode,legs:p.legs};if(officeKind==='land')return p?")
patch("const modes=kind==='land'?","""if(kind==='station'&&current&&current!==root.id&&!rfEmbedded)return throughTickets(current,root.id);
 const modes=kind==='land'?""")
patch("for(const q of RF2_ROUTES){\n  if(!modes.includes(q.mode))","for(const q of dispatch.network.services){\n  if(!modes.includes(q.mode))")
patch("server.map(q=>({...q,live:true})):RF2_ROUTES.filter","server.map(q=>({...q,live:true})):dispatch.network.services.filter")
patch("if(!level||(r.mode==='ship'","if(!level||level!==2&&((r.mode==='ship'")
patch("!RF2_FLAGS.portal))continue;\n  const name=r.chartOnly","!RF2_FLAGS.portal)))continue;\n  const name=r.chartOnly")
patch("window.ctShip&&s?.journey?.mode==='ship'","window.ctShip&&['railway','ship'].includes(s?.journey?.mode)")
patch("const pct=Math.max(0,Math.min(100,s.progress*100));","""const pct=Math.max(0,Math.min(100,j.stages?100*(Date.now()-j.stages[0].at)/(j.finish-j.stages[0].at):s.progress*100));""")
patch("(j.eta-Date.now())/1000","((j.finish||j.eta)-Date.now())/1000")
patch("(trNames[j.mode]||'Journey')+' · '+Math.floor(pct)","(trNames[j.mode]||'Journey')+(j.stages?.length>1?' '+(j.index+1)+'/'+j.stages.length:'')+' · '+Math.floor(pct)")
# Thin, continuous foil at globe scale. No moving dots until local scale.
patch("c.globalAlpha=.32+.68*smooth(clamp((zoom-1)/1.5,0,1));","c.globalAlpha=.55+.45*smooth(clamp((zoom-1)/1.5,0,1));if(zoom>1.45)")
patch("ink(flows.railway,'rgba(255,220,146,.38)'","if(zoom>2.5){ink(flows.railway,'rgba(255,220,146,.38)'")
patch(".65,54,10,true);",".65,54,10,true);}")
patch("zoom<1.7?1:row.minor","zoom<1.7?.74:row.minor")
# A single bounded clock for route framing and zoom. Zoom out on long transfers.
patch("function advanceZoom(dt){","""function advanceZoom(dt){
 const a=zoomAnchor;
 if(a?.terminal&&a.flightStart!=null){
  if(!a.origin){
   a.origin=basis.slice();a.elapsed=0;
   const v=toView(a.world,basis),g=spherePoint(0,0)||[0,0,1];
   const arc=Math.acos(clamp(v.reduce((sum,x,i)=>sum+x*g[i],0),-1,1));
   a.duration=940+Math.min(820,arc*550+Math.abs(a.end-a.start)*135);
   a.pull=Math.max(0,Math.min(a.start,a.end)-Math.log(Math.max(1,1.7/Math.max(.01,arc))));
  }
  a.elapsed+=clamp(dt,0,45);
  const u=clamp(a.elapsed/a.duration,0,1),s=cameraSmoother(u);
  a.progress=s;
  zoom=u===1?targetZoom:Math.exp(a.start+(a.end-a.start)*s-a.pull*4*s*(1-s));
  zoomVelocity=0;request();return;
 }""")
patch("const s=smooth(clamp((performance.now()-a.flightStart)/650,0,1));","""const s=a.terminal?(a.progress||0):smooth(clamp((performance.now()-a.flightStart)/650,0,1));""")
patch("gain=clamp((s-a.flightGain)","if(a.origin){basis.set(a.origin);gain=s}else gain=clamp((s-a.flightGain)")

patch("87 rail corridors · 38 shipping services","191 station links · 38 shipping services")
patch("if(zoom>1.45)stroke(rails,'rgba(37,27,20,.82)',detail?3.6:2.2);","const etch=smooth(clamp((zoom-1.35)/1.4,0,1));if(etch>0)stroke(rails,'rgba(37,27,20,'+(.82*etch)+')',1.2+2.4*etch);")
patch("stroke(rails,metal,2.65);stroke(rails,'#493e2a',.95);","stroke(rails,metal,1.28+1.37*smooth(clamp((zoom-2.5)/.8,0,1)));stroke(rails,'#493e2a',Math.max(.01,.95*smooth(clamp((zoom-2.5)/.8,0,1))));")
patch("function trDuration(hours){let m=Math.max(1,Math.ceil(hours*60));","function trDuration(hours){if(hours===0)return 'Instant';let m=Math.max(1,Math.ceil(hours*60-.00001));")
patch("window.ctFocus?'Preview · '+Math.max(0,Math.ceil(((j.finish||j.eta)-Date.now())/1000))+'s'", "window.ctFocus?trDuration(Math.max(0,((j.finish||j.eta)-Date.now())/3600000))+' left'")
patch("for(const row of nodes)if(row.shown)RF23_drawNode(c,row.p,row.shown,row.capital,row.selected,size*(row.selected?1.9:zoom<1.7?.74:row.minor?1.35:1.65));","""const near=smooth(clamp((zoom-1)/1.15,0,1));
 for(const row of nodes)if(row.shown){
  c.globalAlpha=row.opacity;
  const px=(row.selected?1.95:row.minor?1.44:1.68)+.62*smooth(clamp((zoom-2.15)/2.35,0,1));
  RF23_drawNode(c,row.p,row.shown,row.capital,row.selected,.53+(px-.53)*near);
 }
 c.globalAlpha=1;""")
patch("const gap=zoom<1.7?17:zoom<3?25:36;","const gap=15+21*smooth(clamp((zoom-1)/1.15,0,1));")
patch("const side=zoom<1.7?'18px':zoom<3?'25px':'36px';","const side=Math.round(gap)+'px';")
# The shared view matrix has the eye direction in its third GLSL column.
foil="""uniform mat3 rot;float glint(vec3 unitNormal,vec3 sun){
 vec3 eye=normalize(rot[2]);vec3 halfDir=normalize(sun+eye*1.03);
 float a=max(0.,dot(normalize(unitNormal),halfDir));
 float fill=max(0.,dot(normalize(unitNormal),normalize(eye+.32*rot[0]+.3*rot[1])));
 return .68*pow(a,18.)+.32*pow(fill,20.);
}"""
assert s.count('uniform vec3 inkSun;uniform float inkTerm;')==2
s=s.replace('uniform vec3 inkSun;uniform float inkTerm;',foil+'uniform vec3 inkSun;uniform float inkTerm;')
for normal in ('coastWorld','n'):
 patch('ink.rgb*=inkLighting('+normal+');','ink.rgb*=inkLighting('+normal+');ink.rgb=mix(ink.rgb,vec3(1.,.94,.75),.58*glint('+normal+',inkSun)*smoothstep(.06,.46,max(ink.r,max(ink.g,ink.b))));')
patch("const BORDER_FRAGMENT=`precision highp float;", "const BORDER_FRAGMENT=`precision highp float;uniform vec3 foilSun;"+foil)
patch("gl_FragColor=vec4(tint,opacity*land);","float s=glint(coastWorld,foilSun);gl_FragColor=vec4(mix(tint*.83,vec3(1.,.96,.8),s),opacity*land);")
patch("gl.useProgram(borderProgram);coastBind(borderProgram);","gl.useProgram(borderProgram);gl.uniform3fv((l.sun??=loc(borderProgram,'foilSun')),fxSunWorld);coastBind(borderProgram);")
s=s.replace('normalize(vec3(-.32,.42,1.)))),12.);vec3 metal','normalize(gridSun+vec3(0.,0.,1.05)))),16.);vec3 metal')
patch("stroke(paths.selectedShip,'rgba(166,237,234,.48)',.9);","""stroke(paths.selectedShip,'rgba(166,237,234,.48)',.9);
 c.save();c.globalAlpha=.56;c.globalCompositeOperation='screen';stroke(paths.selectedShip,metal,.85);stroke(paths.selectedRail,metal,1.25);stroke(paths.selectedPortal,metal,1);stroke(paths.selectedLand,metal,1);c.restore();""")
patch("const HEX_FADE_MS=200,HEX_IN_MS=65;","const HEX_FADE_MS=380,HEX_IN_MS=100;")
patch("magneticTarget?24:60","magneticTarget?50:100")
patch("window.dispatchState=()=>({","window.dispatchState=()=>({hover:{cell:hexHoverId,glow:hoverAlpha(performance.now()),level:magneticLevel,lift:magneticLift*magneticLevel,tail:hexAfterglow.length,program:!!hexHoverProgram},")

patch("RF25_scene={w,h,dpr,size,flows,focus,nodes:", "RF25_scene={w,h,dpr,size,flows,focus,foil:metal,nodes:")
patch("ink(flows.selectedShip,'#d6ffff',1.4,5.5,24);","""ink(flows.selectedShip,'#d6ffff',1.4,5.5,24);
 c.save();c.globalCompositeOperation='screen';c.globalAlpha=.42;
 ink(flows.ship,scene.foil,1.05,6.7,15);ink(flows.selectedPortal,scene.foil,1.15,28,26);c.restore();""")
patch('if(selected){c.globalAlpha=.6;c.beginPath();c.arc(0,0,r+2','if(selected){c.globalAlpha*=.6;c.beginPath();c.arc(0,0,r+2')
patch('RF2_setup();\n(function(){','charterLeather();RF2_setup();\n(function(){')
patch("if(RF2_UI){RF2_openSite(1);return;}","if(RF2_UI){RF2_openSite(RF2_actual()||1);return;}")
assert 'if(zoom>=2.5)magneticLevel=0;' in s
patch("destination: j=>visibleTravelDestination(j,w)?.id??null","cellAt:(x,y)=>baseHexAt(x,y),destination: j=>visibleTravelDestination(j,w)?.id??null")
for i in (1,2,3):
 name='iae-assets-%d.js'%i
 data=(base/name).read_text()
 assert '</script' not in data.lower()
 patch('<script src="'+name+'"></script>','<script>'+data+'</script>')
assert len(set(re.findall(r'window\.__rfAtlasImages\[(\d+)\]=',s)))==1744
assert 'rf-world-1879-continental-r4-transit25' in s
out=Path('Imperial-Atlas-Continental.html')
out.write_bytes(s.encode())
print(out,len(s.encode()),sha(s.encode()))
