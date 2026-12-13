const { chromium, devices } = require('playwright');
const assert = require('node:assert/strict');
const base = 'https://reverse-folklore.forumotion.me';
const username = process.env.RF_TEST_USERNAME;
const password = process.env.RF_TEST_PASSWORD;
let stage = 'browser startup';
let limited = false;
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
function watchRateLimit(page) {
  page.on('response', response => {
    if (new URL(response.url()).origin === base && response.status() === 429) limited = true;
  });
}
function checkLimit(response) {
  if (response?.status() === 429) limited = true;
  if (limited) throw new Error('Forum rate limit: stop this run');
}

async function check(browser, options, label) {
  const context = await browser.newContext(options);
  try {
    const page = await context.newPage();
    watchRateLimit(page);
    stage = label + ': public topic navigation';
    const response = await page.goto(base + '/t47-testing-cards', {waitUntil:'commit',timeout:45000});
    console.log(label + ': HTTP '+(response?.status() ?? 'none')+'; expected origin='+ (new URL(page.url()).origin === base));
    checkLimit(response);
    assert.equal(new URL(page.url()).origin, base, 'Unexpected topic origin');
    assert(response && response.ok(), 'Topic HTTP response failed');
    stage = label + ': topic template lookup';
    console.log(label + ': chronicle count='+await page.locator('#rf-chronicle').count()+'; native post count='+await page.locator('.post').count());
    await page.locator('#rf-chronicle .rf-post.post').first().waitFor({timeout:15000});
    console.log(label + ': public topic renders');
  } finally { await context.close(); }
}
async function loginCheck(browser) {
  stage = 'secret availability';
  assert(username && password, 'Required GitHub Actions secrets not available');
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    watchRateLimit(page);
    stage = 'login page navigation';
    checkLimit(await page.goto(base + '/login', {waitUntil:'commit',timeout:45000}));
    assert.equal(new URL(page.url()).origin, base, 'Unexpected login origin');
    const form = page.locator('form').filter({has:page.locator('input[name="username"]')}).filter({has:page.locator('input[name="password"]')}).first();
    stage = 'login form lookup';
    await form.waitFor({timeout:15000});
    checkLimit();
    const action = await form.getAttribute('action');
    assert.equal(new URL(action || page.url(),page.url()).origin, base,'Unexpected login form destination');
    stage = 'credential entry';
    await form.locator('input[name="username"]').fill(username);
    await form.locator('input[name="password"]').fill(password);
    checkLimit();
    stage = 'login form submission';
    await form.locator('input[type="submit"],button[type="submit"],button[name="login"]').first().click({timeout:15000});
    stage = 'authenticated session detection';
    await page.waitForFunction(() => {
      const u = window._userdata;
      return u && (u.session_logged_in === true || Number(u.session_logged_in) === 1) && Number(u.user_id)>0;
    },null,{timeout:20000});
    console.log('Authenticated ordinary member session verified');
    stage = 'authenticated topic navigation and author check';
    checkLimit();
    await pause(10000);
    checkLimit(await page.goto(base + '/t47-testing-cards',{waitUntil:'commit',timeout:45000}));
    await page.locator('#rf-chronicle .rf-post.post').first().waitFor({timeout:15000});
    const info = await page.evaluate(() => ({
      loggedIn: !!window._userdata && (window._userdata.session_logged_in === true || Number(window._userdata.session_logged_in) === 1),
      authorLinks: document.querySelectorAll('#rf-chronicle .postprofile-name a[href*="/u"]').length
    }));
    assert(info.loggedIn, 'Authenticated session did not persist');
    assert(info.authorLinks > 0, 'Native author links unavailable in signed-in topic');
    console.log('Authenticated topic renders and native author links are available');
  } finally { await context.close(); }
}
(async()=>{
  const browser=await chromium.launch({headless:true});
  try {
    let failures = 0;
    for (const test of [
      () => check(browser,{viewport:{width:1440,height:900}},'Desktop'),
      () => check(browser,devices['Pixel 7'],'Mobile'),
      () => loginCheck(browser)
    ]) {
      if (limited) break;
      try { await test(); }
      catch(e) {
        failures++;
        const net = String(e.message).match(/net::ERR_[A-Z_]+/)?.[0];
        console.error('Check failed at '+stage+': '+(net || (e.name==='TimeoutError'?'timeout':e.name==='AssertionError'?'assertion failed':'browser error')));
      }
      if (limited) {
        console.error('Forum returned HTTP 429; remaining checks skipped. No automatic retry.');
        break;
      }
      await pause(10000);
    }
    if(failures || limited) process.exitCode=1;
  } finally { await browser.close(); }
})().catch(e=>{
  // Deliberately omit raw Playwright errors, URLs, DOM, cookies and screenshots from public logs.
  const safe = ['Topic HTTP response failed','Required GitHub Actions secrets not available','Unexpected login origin','Unexpected login form destination','Authenticated session did not persist','Native author links unavailable in signed-in topic'];
  console.error('Smoke test failed at '+stage+': '+(safe.includes(e.message)?e.message:'Browser navigation, login or expected element timed out'));
  process.exitCode=1;
});
