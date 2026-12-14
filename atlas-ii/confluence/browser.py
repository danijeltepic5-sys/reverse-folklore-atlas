import pathlib,hashlib,json
from playwright.sync_api import sync_playwright
out=pathlib.Path('review');out.mkdir(exist_ok=True)
app=pathlib.Path('Imperial-Atlas-II-Confluence.html').resolve()
data={'digest':hashlib.sha256(app.read_bytes()).hexdigest(),'screens':[]}
with sync_playwright() as p:
 browser=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 for label,w,h in [('desktop',1366,820),('mobile',390,844),('compact',320,568)]:
  page=browser.new_page(viewport={'width':w,'height':h},is_mobile=label!='desktop',has_touch=label!='desktop',reduced_motion='reduce' if label=='compact' else 'no-preference')
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.route('https://**',lambda r:r.abort())
  def click(sel):
   x=page.locator(sel).first
   if label=='desktop':x.click(timeout=12000)
   else:x.tap(timeout=12000)
  def shot(name):
   page.wait_for_timeout(500)
   page.screenshot(path=out/(label+'-'+name+'.png'))
   data['screens'].append(label+'-'+name)
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  try:
   page.goto(app.as_uri(),wait_until='load')
   page.wait_for_selector('#orbit-stars[data-photo="loaded"][data-dust="loaded"]',state='attached',timeout=12000)
   page.wait_for_selector('.marker--state',timeout=10000)
   assert page.evaluate("!!document.querySelector('#map').getContext('webgl')")
   page.wait_for_timeout(1800);shot('globe')
   click('#states button:has-text("Lumenaria")')
   page.wait_for_timeout(920);shot('kingdom')
   click('#info button:text-is("Londra")')
   page.wait_for_timeout(1350);shot('city')
   click('#info button:has-text("Valenthir docks")')
   click('#actions .plan')
   assert page.input_value('#origin')=='48' and '132 Shillings' in page.inner_text('#result')
   shot('port')
   click('#dismiss');click('#close');click('#reset')
   click('#travel')
   for opt in page.locator('#modes input').all():opt.check()
   page.select_option('#origin','1');page.select_option('#destination','21')
   assert '5,015 Shillings' in page.inner_text('#result')
   shot('journey')
   click('[data-key=fare]');assert '5,015 Shillings' not in page.inner_text('#result')
   click('#swap');assert page.input_value('#origin')=='21'
   click('#result button');page.wait_for_timeout(1100)
   assert page.inner_text('#name')=='Lumenor'
   click('#close');page.select_option('#lens','horizon');click('#in')
   page.wait_for_timeout(1300);shot('horizon')
   assert not errors,errors
  finally:
   print(label,errors,flush=True)
   page.screenshot(path=out/(label+'-final.png'))
   (out/'status.json').write_text(json.dumps(data))
   page.close()
 browser.close()
