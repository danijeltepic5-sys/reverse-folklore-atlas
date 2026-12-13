// Live read-only ISE baseline. No purchase, grant, post, or other content mutation.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base='https://reverse-folklore.forumotion.me';
let stage='startup',limited=false;
const pause=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const context=await browser.newContext({viewport:{width:1280,height:900}});
  const page=await context.newPage();
  page.on('response',r=>{if(new URL(r.url()).origin===base&&r.status()===429)limited=true;});
  const go=async path=>{
    if(limited)throw Error('Rate limited');
    const r=await page.goto(base+path,{waitUntil:'domcontentloaded',timeout:45000});
    if(limited||r?.status()===429)throw Error('Rate limited');
    assert(r?.ok()&&new URL(page.url()).origin===base);
  };
  stage='test account secret availability';
  assert(process.env.RF_TEST_USERNAME&&process.env.RF_TEST_PASSWORD);
  stage='native login';
  await go('/login');
  const form=page.locator('form').filter({has:page.locator('input[name="username"]')}).filter({has:page.locator('input[name="password"]')}).first();
  await form.waitFor({timeout:15000});
  assert(new URL((await form.getAttribute('action'))||page.url(),page.url()).origin===base);
  if(limited)throw Error('Rate limited');
  await form.locator('input[name="username"]').fill(process.env.RF_TEST_USERNAME);
  await form.locator('input[name="password"]').fill(process.env.RF_TEST_PASSWORD);
  await form.locator('input[type="submit"],button[type="submit"],button[name="login"]').first().click({timeout:15000});
  await page.waitForFunction(()=>{const u=window._userdata;return u&&Number(u.user_id)>0&&(u.session_logged_in===true||Number(u.session_logged_in)===1)},null,{timeout:20000});
  console.log('PASS native authenticated forum session');
  await pause(8000);
  stage='live Central Archive navigation';
  await go('/h11-centralni-registar-magije');
  await page.locator('#ga-catalog').waitFor({state:'attached',timeout:20000});
  console.log('PASS Central Archive layout is installed');
  stage='Registry verified lease';
  await page.waitForFunction(()=>typeof window.RFCommerce==='function'&&typeof window.RFRegistryConnection083==='function'&&window.RFRegistryConnection083().leaseReady===true,null,{timeout:30000});
  console.log('PASS Registry verified lease');
  if(limited)throw Error('Rate limited');
  stage='read-only ordinary account authorization';
  const auth=await page.evaluate(async()=>{
    const v=await window.RFCommerce('commerce_state');
    const denials=[];
    for(const [name,args] of [['sealed_catalog',{}],['card_inventory',{p_forum_id:Number(window._userdata.user_id),p_staff:true}]]){
      try{await window.RFCommerce(name,args);denials.push(false);}
      catch(e){denials.push(/permission denied/i.test(e.message)&&!/connecting|renewing|expired.*retry/i.test(e.message));}
    }
    return {ordinary:v.admin===false,valid:Array.isArray(v.wallet)&&Array.isArray(v.owned)&&Array.isArray(v.offers),denials};
  });
  assert(auth.ordinary&&auth.valid);console.log('PASS ordinary account reads Treasury and public offers');
  assert(auth.denials.every(Boolean)&&auth.denials.length===2);console.log('PASS confidential catalogue and staff inspection are denied');
  stage='marketplace staff controls hidden';
  assert.equal(await page.locator('#ga-staff').textContent(),'');
  assert.equal(await page.getByRole('button',{name:/Uredi ponudu/}).count(),0);
  console.log('PASS ordinary member sees no staff offer controls');
  stage='ordinary inventory profile';
  const self=await page.evaluate(()=>Number(window._userdata.user_id));
  await pause(8000);
  await go('/u'+self);
  await page.locator('#rf-market-root').waitFor({state:'attached',timeout:30000});
  await page.waitForFunction(()=>{const s=document.querySelector('#rf-market-root')?.shadowRoot;return s?.querySelector('.tools input.search')!=null},null,{timeout:30000});
  const profile=await page.evaluate(()=>{const s=document.querySelector('#rf-market-root').shadowRoot;return {inventory:!!s.querySelector('.grid'),staff:!!s.querySelector('.grantPanel,.correctionPanel'),sealedStaff:s.textContent.includes('Load private catalogue')}});
  assert(profile.inventory&&!profile.staff&&!profile.sealedStaff);
  console.log('PASS own inventory renders and staff tools remain hidden');
  if(limited)throw Error('Rate limited');
 }catch(e){console.error('FAIL at '+stage+': '+(limited?'forum rate limit; stopped':e.name==='TimeoutError'?'timeout':e.name==='AssertionError'?'assertion failed':'browser or Registry error'));process.exitCode=1;}
 finally{await browser.close();}
})().catch(()=>{console.error('FAIL browser startup');process.exitCode=1;});
