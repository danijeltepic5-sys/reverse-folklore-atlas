import check_hosted
from playwright.sync_api import sync_playwright
from pathlib import Path
import json,hashlib,traceback,subprocess,re
# Use the literal startup predicate from the generated artifact for Android content URIs.
app=Path("Imperial-Atlas-Continental.html").resolve()
guard=re.search(r"if\((rfEmbedded\|\|window.parent!==window\|\|![^;]+?location.protocol\))\)return;",app.read_text()).group(1)
subprocess.run(['node','-e',"""
const window={};window.parent=window;
const blocked=(protocol,rfEmbedded=false,location={protocol})=>"""+guard+""";
if(blocked('file:')||blocked('content:')||!blocked('https:')||!blocked('file:',true))throw Error('Standalone boundary');
window.parent={};if(!blocked('content:'))throw Error('Unexpected preview in frame');
"""],check=True)
out=Path('screens');out.mkdir(exist_ok=True)
app=Path('Imperial-Atlas-Continental.html').resolve()
report={'file':hashlib.sha256(app.read_bytes()).hexdigest()}
with sync_playwright() as p:
 browser=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 for name,w,h in [('desktop',1280,800),('mobile',390,844)]:
  m=name=='mobile';page=browser.new_page(viewport={'width':w,'height':h},has_touch=m,is_mobile=m)
  page.emulate_media(reduced_motion='reduce')
  page.set_default_timeout(60000)
  page.route('https://**',lambda r:r.abort())
  res={'errors':[]};report[name]=res
  page.on('pageerror',lambda e:res['errors'].append(str(e)[:250]))
  def save(tag,delay=1100):
   if tag in ['ship','gate','first-choice','station','alternate','departure','landscape']:
    page.wait_for_timeout(250)
    page.wait_for_function("()=>Math.abs(__atlasReadState().zoom-__atlasReadState().targetZoom)<.0001",timeout=90000)
   page.wait_for_timeout(delay)
   page.screenshot(path=out/(name+'-'+tag+'.png'))
   res[tag]=page.evaluate("""()=>({z:window.__atlasReadState?.().zoom,markers:[...document.querySelectorAll('.office-marker:not([hidden])')].map(e=>e.title).slice(0,6),detail:document.getElementById('detail').value,roads:document.getElementById('civ-roads').checked})""")
   (out/'status.json').write_text(json.dumps(report))
  def click(s):
   t=page.locator(s).first
   if m:t.tap()
   else:t.click()
  try:
   page.goto(app.as_uri(),wait_until='load',timeout=80000)
   page.wait_for_function('()=>typeof window.RF2Diagnostics==="function"')
   res['world']=page.evaluate('RF2Diagnostics()')
   assert res['world']['routes']==481 and res['world']['canonicalCells']==10242
   res['start']=page.evaluate('ctReadout()')
   save('globe',4500)
   res['orbit']=page.evaluate('ctReadout()')
   if not m:
    v=page.locator('#cv').bounding_box()
    page.mouse.move(v['x']+v['width']*.49,v['y']+v['height']*.51)
    page.wait_for_function('()=>dispatchState().hover.level>.75&&dispatchState().hover.glow>.8')
    save('magnet',300)
    res['hover']=page.evaluate('dispatchState().hover')
    page.mouse.move(3,2)
    page.wait_for_function('()=>dispatchState().hover.level===0&&dispatchState().hover.tail===0')
    res['released']=page.evaluate('dispatchState().hover')
    assert res['hover']['program'] and res['hover']['lift']>0

   res['ports']=page.evaluate('ctPortAudit()')
   assert res['ports']['count']==22 and not res['ports']['missing'] and not res['ports']['noSailings']
   click('#ct-world')
   page.select_option('#ct-sun','12')
   click('#ct-world')
   save('opposite',1200)
   res['oppositeSun']=page.evaluate('ctReadout().sun')
   assert sum(a*b for a,b in zip(res['oppositeSun'],res['orbit']['sun']))<0
   click('#ct-world')
   page.select_option('#ct-sun','0')
   click('#ct-world')
   if m:click('#ct-world');click('.rf2-mobile button:text-is("Tickets")')
   else:click('#rf2-transport .rf2-primary')
   click('.ct-plan summary')
   page.select_option('.ct-plan select[aria-label="Final destination"]','21')
   save('planner')
   assert page.locator('.ct-leg').count()>=1
   click('.ct-plan summary')
   page.select_option('select[aria-label="Transport class"]','railway')
   click('.rf2-route-row:visible')
   page.wait_for_function("()=>dispatchState().open&&dispatchState().kind==='station'",timeout=90000)
   assert page.locator('#office-routes .office-route').count()==4
   page.wait_for_function('()=>Math.abs(__atlasReadState().zoom-__atlasReadState().targetZoom)<.0001',timeout=90000)
   save('quote',800)
   assert 'Travel' in page.locator('#ct-office-begin').inner_text()
   assert '45s' not in page.locator('#ct-office-begin').inner_text()
   assert page.locator('#ct-office-begin').is_enabled()
   assert page.locator('#office-routes .office-route[aria-pressed=true]').count()==1
   click('#dispatch-find')
   page.fill('#wayfinder input','Classroom')
   save('find',350)
   click('.find-stop')
   assert page.evaluate('__atlasReadState().routeFocus.to')==2
   save('nearest',900)
   click('#office-close')
   if m:click('#ct-world');click('.rf2-mobile button:text-is("Realms")')
   click('#rf2-realms .rf2-realm')
   page.wait_for_function('()=>Math.abs(window.__atlasReadState().zoom-8)<.001',timeout=90000)
   save('londra',3200)
   res['near']=page.evaluate('ctReadout()')
   assert res['near']['height']=='0.04'
   def settled(kind):
    page.wait_for_function("kind=>dispatchState().open&&dispatchState().kind===kind",arg=kind,timeout=80000)
    page.wait_for_timeout(800)
   res['geometry']=page.evaluate("""()=>{const s=dispatchState(),v=document.querySelector('#view').getBoundingClientRect(),c=document.querySelector('#cv').getBoundingClientRect();
   const distances=s.points.map(p=>{let r=document.querySelector('.dispatch-point[data-id="'+p.id+'"]').getBoundingClientRect();return Math.hypot(r.left+r.width/2-c.left-p.x,r.top+r.height/2-c.top-p.y)});
   return {count:s.points.length,error:Math.max(...distances),counts:s.counts,links:document.querySelectorAll('.office-marker').length}}""")
   assert res['geometry']['error']<2 and not res['geometry']['links']
   click('.dispatch-point[data-id="2"]')
   settled('portal')
   click('#office-routes .office-route:visible')
   save('gate',3500)
   assert page.locator('#office-close').evaluate("el=>getComputedStyle(el).borderRadius==='50%'")
   click('#dispatch-nav button:text-is("Rail")')
   settled('station')
   save('station')
   assert page.locator('#dispatch-details').is_visible()
   click('#dispatch-details')
   save('breakdown')
   click('#dispatch-details')
   click('#dispatch-nav button:text-is("Registers")')
   save('registers',1500)
   assert page.locator('#destination-card').is_visible()
   click('#destination-close')
   click('.dispatch-point[data-id="2"]')
   settled('portal')
   click('#dispatch-nav button:text-is("Docks")')
   settled('port')
   save('port')
   click('#office-routes .office-route:visible')
   save('first-choice',3600)
   first=page.evaluate('window.__atlasReadState().routeFocus')
   page.mouse.move(w*.4,h*.4)
   page.mouse.down()
   page.mouse.move(w*.52,h*.46,steps=6)
   page.mouse.up()
   page.mouse.wheel(0,-180)
   save('manual',1200)
   assert page.evaluate('dispatchState().open')
   assert first==page.evaluate('window.__atlasReadState().routeFocus')
   if page.locator('#office-routes .office-route').count()>1:
    click('#office-routes .office-route:nth-child(2)')
    save('alternate',3500)
    assert first!=page.evaluate('window.__atlasReadState().routeFocus')
    click('#office-routes .office-route:first-child')
   save('ship',3800)
   res['route']=page.evaluate('window.__atlasReadState().routeFocus')
   assert res['route']['mode']=='ship' and res['route']['to'] is not None
   res['drawer']=page.evaluate('''()=>{const q=id=>document.getElementById(id).getBoundingClientRect(),b=q('transport-popup'),c=q('cv'),s=dispatchState(),p=s.points.find(x=>x.id===48);return {top:b.top-c.top,left:b.left-c.left,width:b.width,height:b.height,x:p?.x,y:p?.y,covered:p&&p.x>=b.left-c.left&&p.x<=b.right-c.left&&p.y>=b.top-c.top&&p.y<=b.bottom-c.top}}''')
   assert res['drawer']['covered']==False
   assert res['drawer']['width'] < w*.95
   if m:
    assert res['drawer']['height']<h*.34
    page.set_viewport_size({'width':780,'height':360})
    save('landscape',3800)
    res['side']=page.locator('#transport-popup').bounding_box()
    assert res['side']['x']>360 and res['side']['height']<320
    page.set_viewport_size({'width':w,'height':h})
    page.wait_for_timeout(1150)
   else:assert res['drawer']['left']>w*.5
   click('#ct-office-begin')
   page.wait_for_function("()=>+document.querySelector('#passage-track').getAttribute('aria-valuenow')>0")
   save('departure',3500)
   assert page.locator('#passage-progress').evaluate("el=>getComputedStyle(el).backgroundImage==='none'")
   res['sailing']=page.evaluate('ctReadout()')
   res['pinSamples']=page.evaluate("""()=>new Promise(resolve=>{
    const samples=[];function step(){
     if(window.ctShip)samples.push(ctShip.slice());
     if(samples.length>=6||document.getElementById('passage-progress').hidden)resolve(samples);else requestAnimationFrame(step)
    }step();setTimeout(()=>resolve(samples),3500)
   })""")
   assert len(res['pinSamples'])>=2 and res['pinSamples'][0]!=res['pinSamples'][-1]
   click('#ct-world')
   save('observatory')
   res['underway']=page.evaluate('ctReadout()')
   res['travel']=page.evaluate("""()=>({stats:document.querySelector('#ct-stats').textContent,local:document.querySelector('#ct-report').textContent,pin:!!document.querySelector('.living-pin:not([hidden])'),progress:document.querySelector('#passage-percent').textContent})""")
   assert '°C' in res['travel']['local']
   assert page.locator('#passage-progress').is_visible()
   click('#ct-world')
   page.evaluate("()=>{const base=Date.now.bind(Date);Date.now=()=>base()+1800000}")
   page.wait_for_function("()=>document.querySelector('#passage-progress').hidden")
   save('arrival',4000)
   assert page.evaluate('ctPosition()')==res['route']['to']
   click('#ct-locate')
   page.wait_for_timeout(2000)
   res['beforePan']=page.evaluate("dispatchState().counts")
   page.mouse.move(w*.5,h*.48)
   page.mouse.down()
   page.mouse.move(w*.63,h*.49,steps=10)
   page.mouse.up()
   page.wait_for_timeout(500)
   res['afterPan']=page.evaluate("dispatchState().counts")
   if m:
    click('#ct-world')
    click('.rf2-mobile button:text-is("Tickets")')
    page.select_option('select[aria-label="Departure"]','20')
    page.select_option('select[aria-label="Transport class"]','railway')
    click('.rf2-route-row:visible')
    settled('station')
    page.wait_for_function('()=>Math.abs(__atlasReadState().zoom-__atlasReadState().targetZoom)<.0001',timeout=90000)
    save('through')
    click('#dispatch-details')
    save('ledger')
    assert page.locator('#dispatch-ledger div').count()>1
    last=page.evaluate('__atlasReadState().routeFocus.to')
    click('#ct-office-begin')
    page.wait_for_function("()=>window.ctShip?.length===3")
    assert page.evaluate("ctReadout().mode") in ('railway','ship')
    page.evaluate("()=>{const base=Date.now.bind(Date);Date.now=()=>base()+36000000}")
    page.wait_for_function("()=>document.querySelector('#passage-progress').hidden")
    assert page.evaluate('ctPosition()')==last
   if not m:
    click('#rf2-transport .rf2-primary')
    page.select_option('select[aria-label="Departure"]','2')
    page.select_option('select[aria-label="Transport class"]','portal')
    click('.rf2-route-row:visible')
    settled('portal')
    assert '6000' in page.locator('.office-route').first.inner_text().replace(',','')
    assert 'instantly' in page.locator('#ct-office-begin').inner_text()
    last=page.evaluate('__atlasReadState().routeFocus.to')
    click('#ct-office-begin')
    assert page.evaluate('ctPosition()')==last
    assert page.locator('#passage-progress').is_hidden()
   for country,site,code,place in [('nortfall',21,'witch',24),('karanthia',22,'civilian',28),('lumenaria',2,'knight',5)]:
    click('#ct-world')
    click('#ct-entry button')
    picker=page.frame_locator('#ct-charter iframe')
    picker.locator('[data-choice="'+code+'"]').click()
    picker.locator('#realm').select_option(country)
    picker.locator('#atlas-entry').scroll_into_view_if_needed()
    if country=='nortfall':save('origins',350)
    picker.locator('#atlas-entry').click()
    page.wait_for_function('id=>ctPosition()===id&&Math.abs(__atlasReadState().zoom-8)<.0001',arg=site,timeout=70000)
    assert page.evaluate('ctOrigin().location')==place
   click('#ct-world')
   click('#ct-entry button:text-is("Open starting register")')
   save('starting-register')
   assert page.locator('#destination-name').inner_text()=='The White Fortress'
   click('#destination-close')
   # The city province can fill the entire close-up. Pull back two wheel
   # steps to see the adjoining countryside while staying above 2.5x.
   page.mouse.move(w*.5,h*.56)
   for _ in range(2):
    page.mouse.wheel(0,330)
    page.wait_for_function("()=>Math.abs(__atlasReadState().zoom-__atlasReadState().targetZoom)<.001",timeout=90000)
    page.wait_for_timeout(850)
   res['surveyZoom']=page.evaluate('__atlasReadState().zoom')
   assert 2.5<=res['surveyZoom']<6
   point=page.evaluate('''()=>{
    const c=document.querySelector('#cv'),v=c.getBoundingClientRect(),d=IAETravelDiagnostics();
    for(let j=0;j<=16;j++)for(let i=0;i<=18;i++){
     const x=v.x+v.width*(.05+.05*i),y=v.y+v.height*(.29+.039*j);
     if(document.elementFromPoint(x,y)===c&&d.destination(d.cellAt(x,y))>=1000000)return [x,y];
    }
   }''')
   assert point
   if not m:
    page.mouse.move(*point)
    page.wait_for_timeout(600)
    res['closeHover']=page.evaluate('dispatchState().hover')
    assert res['closeHover']['level']==0 and res['closeHover']['lift']==0
    page.mouse.click(*point)
   else:page.touchscreen.tap(*point)
   settled('land')
   save('hex')
   assert page.locator('#charter-field').is_visible()
   assert page.locator('.charter-readings strong').count()==4
   click('#office-close')
   assert not res['errors'],res['errors']
  except Exception:
   res['failure']=traceback.format_exc()[-850:]
   print(res,flush=True)
   page.screenshot(path=out/(name+'-problem.png'))
  finally:
   (out/'status.json').write_text(json.dumps(report))
   print(name,res.get('failure','passed'),flush=True)
   page.close()
 browser.close()
assert not any('failure' in report[n] for n in ['desktop','mobile'])
