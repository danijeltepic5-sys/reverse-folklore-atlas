// Local-only comparative browser smoke test. Install Playwright separately.
// node atlas-ii/scripts/compare-browser.mjs
import {chromium} from 'playwright';
import {spawn,execFileSync} from 'node:child_process';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../',import.meta.url));
const out=fileURLToPath(new URL('../../atlas-acceptance-output/',import.meta.url));
const base='http://127.0.0.1:18769';
execFileSync(process.execPath,['atlas-ii/scripts/build-legacy-candidate.mjs','--compact'],{cwd:root,stdio:'inherit'});
const generated=await readFile(root+'atlas-ii/generated-candidate/compact.html','utf8');
const tiles=JSON.parse(generated.match(/const TILE_URLS=(\[[\s\S]*?\]);/)[1]);
const server=spawn('python3',['-m','http.server','18769','--bind','127.0.0.1'],{cwd:root,stdio:'ignore'});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const results=[];
let browser;
try{
 await mkdir(out,{recursive:true});
 let listening=false;
 for(let i=0;i<50;i++){try{if((await fetch(base+'/index.html')).ok){listening=true;break;}}catch{}await wait(100);}
 if(!listening)throw Error('Local server unavailable');
 browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(const profile of [{name:'desktop',viewport:{width:1280,height:800},deviceScaleFactor:1},{name:'mobile',viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/134.0.0.0 Mobile Safari/537.36'}]){
  for(const target of [{name:'atlas-i',path:'/index.html',canvas:'#cv',plus:'#plus',error:'#err',steps:[0,3,2]},{name:'legacy-on-demand',path:'/atlas-ii/generated-candidate/index.html',canvas:'#cv',plus:'#plus',error:'#err',steps:[0,3,2]},{name:'compact',path:'/atlas-ii/generated-candidate/compact.html',canvas:'#cv',plus:'#plus',error:'#err',steps:[0,3,2]},{name:'atlas-ii',path:'/atlas-ii/carina-preview.html',canvas:'#map',plus:'#in',error:'#renderStatus',steps:[0,4,2]}]){
   const {name:profileName,...options}=profile;
   const context=await browser.newContext(options);
   const page=await context.newPage();
   const item={profile:profileName,target:target.name,stages:[],errors:[],blockedExternal:[],failedLocal:[]};
   results.push(item);
   const received=[];
   page.on('requestfinished',request=>{if(request.url().startsWith(base))received.push(request.sizes().then(size=>({url:request.url(),bodyBytes:size.responseBodySize})).catch(()=>null));});
   const transfers=async()=>{const rows=(await Promise.all([...received])).filter(Boolean);return {bodyBytes:rows.reduce((n,x)=>n+x.bodyBytes,0),requests:rows.length,textureRequests:rows.filter(x=>x.url.includes('/textures/')).length};};
   try{
    await context.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin===base||['data:','blob:'].includes(u.protocol))return route.continue();item.blockedExternal.push(u.origin);return route.abort();});
    page.on('pageerror',e=>item.errors.push(String(e)));
    page.on('response',r=>{if(r.url().startsWith(base)&&r.status()>=400)item.failedLocal.push(r.url()+' '+r.status());});
    await page.addInitScript(paths=>{
     const tileIndex=new Map(paths.map((p,k)=>[p,k]));
     window.__acceptance={tiles8:0,tiles16:0,allocations:[],draws:0,contexts:0,lost:0,uploads:0};
     const get=HTMLCanvasElement.prototype.getContext;
     HTMLCanvasElement.prototype.getContext=function(kind,...args){const c=get.call(this,kind,...args);if(c&&/^webgl|experimental-webgl/.test(kind))window.__acceptance.contexts++;return c;};
     for(const proto of [window.WebGLRenderingContext?.prototype,window.WebGL2RenderingContext?.prototype])if(proto)for(const key of ['drawArrays','drawElements','texSubImage2D']){if(!Object.hasOwn(proto,key))continue;const old=proto[key];proto[key]=function(...args){if(key==="texSubImage2D"){
      window.__acceptance.uploads++;
      const url=args.at(-1)?.src;
      if(url){const k=tileIndex.get(url.slice(url.indexOf('textures/')));if(k!==undefined)window.__acceptance[k>=512?'tiles16':'tiles8']++;}
     }else window.__acceptance.draws++;return old.apply(this,args);};}
     for(const proto of [window.WebGLRenderingContext?.prototype,window.WebGL2RenderingContext?.prototype])if(proto&&Object.hasOwn(proto,'texImage2D')){
      const alloc=proto.texImage2D;
      proto.texImage2D=function(...args){if(args.length>=9&&args[3]===args[4]&&args[3]>=1024)window.__acceptance.allocations.push(args[3]);return alloc.apply(this,args)};
     }
     window.addEventListener('webglcontextlost',()=>window.__acceptance.lost++,true);
    },tiles);
    const started=Date.now();
    await page.goto(base+target.path,{waitUntil:'load',timeout:90000});
    await page.waitForFunction(()=>window.__acceptance.draws>0,{},{timeout:90000});
    item.firstDrawObservedMs=Date.now()-started;
    item.firstDrawTransfers=await transfers();
    // Use fresh, standalone contexts. No tickets, authentication, or live forum.
    const canvas=page.locator(target.canvas);
    const zoom=page.locator(target.plus);
    for(let stage=0;stage<target.steps.length;stage++){
     const before=await page.evaluate(()=>window.__acceptance.draws);
     for(let i=0;i<target.steps[stage];i++){
      if(target.canvas==='#cv'){
       const rect=await canvas.boundingBox();
       await page.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2);
       await page.mouse.wheel(0,-269);
       await page.waitForTimeout(420);
      }else await zoom.click({timeout:15000});
     }
     if(stage)await page.waitForFunction(n=>window.__acceptance.draws>n,before,{timeout:30000});
     await page.waitForTimeout(4500);
     if(stage===2&&target.name==='compact'){
      // Under software GL, let camera easing finish before testing idle-gated page uploads.
      await page.waitForFunction(()=>window.__acceptance.tiles16>0&&window.__acceptance.tiles8>0,undefined,{timeout:110000,polling:500});
     }
     const status=await page.locator(target.error).isVisible();
     const snapshot=await page.evaluate(sel=>{const c=document.querySelector(sel);return {width:c.width,height:c.height,...window.__acceptance,hud:document.querySelector('#hud')?.textContent||null};},target.canvas);
     const filename=profileName+'-'+target.name+'-'+stage+'.png';
     await page.screenshot({path:out+'/'+filename,timeout:30000});
     item.stages.push({stage,approximateZoom:stage===0?1:Math.pow(target.name==='atlas-ii'?1.3:1.4,target.steps.slice(0,stage+1).reduce((a,b)=>a+b,0)),snapshot,visibleError:status,screenshot:filename,transfers:await transfers()});
     if(target.name==='compact'&&!snapshot.allocations.includes(1806))throw Error('Compact texture missing');
     if(status||snapshot.lost||!snapshot.draws||!snapshot.width||!snapshot.height)throw Error('Rendering smoke gate failed');
    }
    const b=await canvas.boundingBox();
    if(!b)throw Error('Canvas not visible');
    // Callback intervals during a repeatable pointer drag, not a physical-device FPS benchmark.
    await page.evaluate(()=>{window.__frames=[];let last=performance.now();const end=last+1800;function step(t){window.__frames.push(t-last);last=t;if(t<end)requestAnimationFrame(step);}requestAnimationFrame(step);});
    await page.mouse.move(b.x+b.width*.5,b.y+b.height*.5);await page.mouse.down();
    for(let i=1;i<=20;i++){await page.mouse.move(b.x+b.width*(.5+.15*i/20),b.y+b.height*.5);await page.waitForTimeout(25);}
    await page.mouse.up();await page.waitForTimeout(1900);
    item.frameIntervalsMs=await page.evaluate(()=>window.__frames);
    if(item.errors.length||item.failedLocal.length)throw Error('Browser exceptions or local asset failures recorded');
    item.status='pass';
   }catch(e){item.status='fail';item.errors.push(String(e));}
   finally{await context.close();}
  }
 }
}finally{
 await browser?.close();server.kill();
 await writeFile(out+'/report.json',JSON.stringify({mode:'software-WebGL smoke test; original and on-demand candidate use matched wheel inputs; Atlas II is diagnostic only. Uncompressed localhost response-body bytes, first draw observation after page load; not physical-device FPS or production network measurements',results},null,2));
}
if(results.length!==8||results.some(x=>x.status!=='pass'))process.exitCode=1;
