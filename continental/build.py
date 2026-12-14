"""Build a local player preview without touching the published Atlas entry point."""
import ast,hashlib,re,sys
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
for key in ('controls =','office_style='):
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
patch("continentalPlan($('rf2-ticket'));","continentalPlan($('rf2-ticket'));\n"+(here/'passage.js').read_text())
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
