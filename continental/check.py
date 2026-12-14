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
 live=browser.new_page(viewport={'width':1240,'height':770})
 try:
  response=live.goto('https://danijeltepic5-sys.github.io/reverse-folklore-atlas/?shared=1&embed=stage&v=3',wait_until='domcontentloaded',timeout=60000)
  report['public']=[live.title(),response.status,live.url]
  live.wait_for_timeout(6800)
  live.screenshot(path=out/'public.png')
 except Exception as e:report['publicError']=str(e)[:200]
 finally:live.close()
 for name,w,h in [('desktop',1280,800),('mobile',390,844)]:
  m=name=='mobile';page=browser.new_page(viewport={'width':w,'height':h},has_touch=m,is_mobile=m)
  page.set_default_timeout(45000)
  page.route('https://**',lambda r:r.abort())
  res={'errors':[]};report[name]=res
  page.on('pageerror',lambda e:res['errors'].append(str(e)[:250]))
  def save(tag,delay=1100):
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
   if m:click('.rf2-mobile button:text-is("Tickets")')
   else:click('#rf2-transport .rf2-primary')
   click('.ct-plan summary')
   page.select_option('.ct-plan select[aria-label="Final destination"]','21')
   save('planner')
   assert page.locator('.ct-leg').count()>=1
   click('.ct-plan summary')
   click('.rf2-route-row:visible')
   save('quote')
   assert page.locator('#ct-rf2-buy').is_enabled()
   click('#rf2-ticket .rf2-close')
   if m:click('.rf2-mobile button:text-is("Realms")')
   click('#rf2-realms .rf2-realm')
   page.wait_for_function('()=>window.__atlasReadState().zoom>7.92',timeout=90000)
   page.wait_for_function('()=>document.querySelector(".office-marker[data-kind=port]:not([hidden])")',timeout=60000)
   save('londra',5500)
   res['near']=page.evaluate('ctReadout()')
   assert res['near']['height']=='0.04'
   click('.office-marker[data-kind=station]:visible')
   save('station')
   click('#office-close')
   click('.office-marker[data-kind=port]:visible')
   save('port')
   click('#office-routes .office-route:visible')
   save('ship')
   res['route']=page.evaluate('window.__atlasReadState().routeFocus')
   assert res['route']['mode']=='ship' and res['route']['to'] is not None
   click('#ct-office-begin')
   page.wait_for_function("()=>+document.querySelector('#passage-track').getAttribute('aria-valuenow')>0")
   save('departure')
   res['sailing']=page.evaluate('ctReadout()')
   click('#ct-world')
   save('observatory')
   res['underway']=page.evaluate('ctReadout()')
   res['travel']=page.evaluate("""()=>({stats:document.querySelector('#ct-stats').textContent,local:document.querySelector('#ct-report').textContent,pin:!!document.querySelector('.living-pin:not([hidden])'),progress:document.querySelector('#passage-percent').textContent})""")
   assert '°C' in res['travel']['local']
   assert page.locator('#passage-progress').is_visible()
   click('#ct-world')
   page.evaluate("()=>{let base=Date.now();Date.now=()=>base+75000}")
   page.wait_for_function("()=>document.querySelector('#passage-progress').hidden")
   save('arrival',4000)
   assert page.evaluate('ctPosition()')==res['route']['to']
   click('#ct-locate')
   page.wait_for_timeout(2000)
   click('.civ-pin:visible')
   save('registers',2400)
   assert page.locator('#destination-card').is_visible()
   assert not res['errors'],res['errors']
  except Exception:
   res['failure']=traceback.format_exc()[-850:]
   page.screenshot(path=out/(name+'-problem.png'))
  finally:
   (out/'status.json').write_text(json.dumps(report))
   print(name,res.get('failure','passed'),flush=True)
   page.close()
 browser.close()
assert not any('failure' in report[n] for n in ['desktop','mobile'])
