const { chromium, devices } = require('playwright');
const assert = require('node:assert/strict');
const base = 'https://reverse-folklore.forumotion.me';
const username = process.env.RF_TEST_USERNAME;
const password = process.env.RF_TEST_PASSWORD;
async function check(browser, options, label) {
  const context = await browser.newContext(options);
  try {
    const page = await context.newPage();
    const response = await page.goto(base + '/t47-testing-cards', {waitUntil:'domcontentloaded',timeout:30000});
    assert(response && response.ok(), 'Topic HTTP response failed');
    await page.locator('#rf-chronicle .rf-post.post').first().waitFor({timeout:15000});
    console.log(label + ': public topic renders');
  } finally { await context.close(); }
}
async function loginCheck(browser) {
  assert(username && password, 'Required GitHub Actions secrets not available');
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    await page.goto(base + '/login', {waitUntil:'domcontentloaded',timeout:30000});
    assert.equal(new URL(page.url()).origin, base, 'Unexpected login origin');
    const form = page.locator('form').filter({has:page.locator('input[name="username"]')}).filter({has:page.locator('input[name="password"]')}).first();
    await form.waitFor({timeout:15000});
    const action = await form.getAttribute('action');
    assert.equal(new URL(action || page.url(),page.url()).origin, base,'Unexpected login form destination');
    await form.locator('input[name="username"]').fill(username);
    await form.locator('input[name="password"]').fill(password);
    await form.locator('input[type="submit"],button[type="submit"],button[name="login"]').first().click({timeout:15000});
    await page.waitForFunction(() => {
      const u = window._userdata;
      return u && (u.session_logged_in === true || Number(u.session_logged_in) === 1) && Number(u.user_id)>0;
    },null,{timeout:20000});
    console.log('Authenticated ordinary member session verified');
    await page.goto(base + '/t47-testing-cards',{waitUntil:'domcontentloaded',timeout:30000});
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
    await check(browser, {viewport:{width:1440,height:900}}, 'Desktop');
    await check(browser, devices['Pixel 7'], 'Mobile');
    await loginCheck(browser);
  } finally { await browser.close(); }
})().catch(e=>{
  // Deliberately omit raw Playwright errors, URLs, DOM, cookies and screenshots from public logs.
  const safe = ['Topic HTTP response failed','Required GitHub Actions secrets not available','Unexpected login origin','Unexpected login form destination','Authenticated session did not persist','Native author links unavailable in signed-in topic'];
  console.error('Smoke test failed: '+(safe.includes(e.message)?e.message:'Browser navigation, login or expected element timed out'));
  process.exitCode=1;
});
