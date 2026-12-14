import subprocess,hashlib,json,traceback
from pathlib import Path
from playwright.sync_api import sync_playwright
subprocess.run(['python','continental/hosted.py'],check=True)
out=Path('screens');out.mkdir(exist_ok=True)
domain='https://danijeltepic5-sys.github.io/reverse-folklore-atlas/'
forum='https://reverse-folklore.forumotion.me/forum'
shell="""<meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}iframe{width:100%;height:100%;border:none}</style><script>
window.addEventListener('message',e=>{
 if(e.data.type!=='rf-travel-rpc-v1')return;
 if(e.data.action!=='state')throw Error('Unexpected operation');
 const actor={account:7001,character:'Test'},current={id:2,name:'Londra',source:'f9',lat:0,lon:0};
 e.source.postMessage({type:'rf-travel-rpc-result-v1',token:e.data.token,ok:true,result:{
 worldRevision:'rf-world-1879-continental-r4-transit25',revision:4,gridCells:10242,
 server_now:Date.now(),current,actor,enabled:false,in_transit:false,balance:0,routes:[],
 events:[{id:'registry-anchor',actor,kind:'origin',system:'registry-origin',at:Date.now()-1,to:current}]}},e.origin);
});</script><iframe src='"""+domain+"""?shared=1&embed=stage&v=3'></iframe>"""
def serve(route):
 u=route.request.url
 if u==forum:return route.fulfill(body=shell,content_type='text/html')
 if u.startswith(domain+'?'):return route.fulfill(path='index.html',content_type='text/html')
 if u.startswith(domain+'charter-v1/'):return route.fulfill(path=u[len(domain):])
 if u.startswith(domain+'iae-assets-'):return route.fulfill(path=u.split('?')[0].split('/')[-1],content_type='text/javascript')
 return route.abort()
data={'digest':hashlib.sha256(Path('index.html').read_bytes()).hexdigest()}
with sync_playwright() as p:
 browser=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 for name,w,h in [('phone',390,760),('computer',1280,820)]:
  page=browser.new_page(viewport={'width':w,'height':h},has_touch=w<600,is_mobile=w<600,reduced_motion='reduce')
  page.set_default_timeout(65000);errors=[];data[name]=errors
  page.route('**/*',serve);page.on('pageerror',lambda e:errors.append(str(e)[:300]))
  try:
   page.goto(forum);frame=page.frames[1]
   frame.wait_for_function("()=>window.RF2Diagnostics?.().worldReady && dispatchState().points?.length")
   assert frame.evaluate("RF2Diagnostics().current===2&&!window.ctPosition&&!document.querySelector('#ct-entry')")
   frame.locator('#ct-world').click()
   frame.locator("#ct-spin").uncheck()
   page.screenshot(path=out/(name+'-world.png'))
   frame.locator('#ct-world').click()
   frame.locator('.dispatch-point[data-id="2"]').first.click()
   frame.wait_for_function("()=>dispatchState().open")
   assert frame.locator('#office-begin').is_disabled()
   page.screenshot(path=out/(name+'-travel.png'))
   frame.locator('#dispatch-nav button:text-is("Registers")').click()
   frame.locator('#destination-card').wait_for()
   page.screenshot(path=out/(name+'-city.png'))
  except Exception:
   errors.append(traceback.format_exc()[-780:]);page.screenshot(path=out/(name+'-error.png'))
  (out/'hosted.json').write_text(json.dumps(data));page.close()
 browser.close()
assert not data['phone'] and not data['computer'],data
