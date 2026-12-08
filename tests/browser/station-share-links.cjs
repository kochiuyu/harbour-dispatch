// Run after building the standalone HTML: node tests/browser/station-share-links.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const artifact = process.env.HARBOUR_BROWSER_ARTIFACT ||
  path.resolve(__dirname, '../../dist/Harbour-Dispatch-Split-Shift.html');
const station = 'mtr-tml-tis';
const library = 'PING SHAN TIN SHUI WAI LIBRARY';
const zhLibrary = '\u5c4f\u5c71\u5929\u6c34\u570d\u5716\u66f8\u9928';
const picker = '.mtr-building-picker select';
const exitPicker = '.mtr-exit-picker select';
const current = page => new URL(page.url());
const location = (origin, params = {}) => origin + '/?' + new URLSearchParams({
  explore: '1', place: station, lang: 'zh-HK', check: 'retained', ...params
}) + '#scene';

async function ready(page, lang = 'zh-HK', place = station) {
  await page.waitForFunction(([lang, place]) => document.documentElement.lang === lang &&
    document.querySelector('#place-select').value === place, [lang, place]);
}
async function expectLibrary(page, heading = zhLibrary) {
  assert.equal(await page.locator(picker).inputValue(), library);
  assert.equal(await page.locator('#place-marker span').innerText(), heading);
  assert.equal(await page.locator('#map-zoom').textContent(), '800%');
}
async function check(browser, origin, width) {
  const opts = {viewport:{width,height:844}, isMobile:width===390,
    hasTouch:width===390, deviceScaleFactor:width===390?2:1};
  async function context() {
    const ctx = await browser.newContext(opts);
    await ctx.addInitScript(() => localStorage.setItem('harbour.map.display', '2d'));
    return ctx;
  }
  const ctx = await context();
  try {
    const page = await ctx.newPage();
    await page.goto(location(origin));
    await ready(page);
    await page.locator(picker).selectOption(library);
    const shared = page.url();
    assert.equal(current(page).searchParams.get('building'),library);
    assert.equal(current(page).searchParams.get('check'),'retained');
    assert.equal(current(page).hash,'#scene');
    await expectLibrary(page);
    await page.reload();
    await ready(page);
    await expectLibrary(page);
    const copy = await context();
    try {
      const newTab = await copy.newPage();
      await newTab.goto(shared);
      await ready(newTab);
      await expectLibrary(newTab);
    } finally { await copy.close(); }
    await page.locator('#place-select').selectOption('cic-zero-carbon-park');
    await ready(page,'zh-HK','cic-zero-carbon-park');
    assert.equal(current(page).searchParams.has('building'),false);
    assert.equal(await page.locator('#scene').getAttribute('data-orbit'),'false');
    if (width===1180) {
      await page.goto(location(origin,{lang:'en',building:library}));
      await ready(page,'en');
      await expectLibrary(page,library);
      await page.locator('#language').selectOption('zh-CN');
      await ready(page,'zh-CN');
      await expectLibrary(page,'\u5c4f\u5c71\u5929\u6c34\u56f4\u56fe\u4e66\u9986');
      const exit = await page.locator(exitPicker+' option').evaluateAll(options =>
        options.find(option => option.value).value);
      await page.locator(exitPicker).selectOption(exit);
      assert.equal(current(page).searchParams.get('exit'),exit);
      assert.equal(current(page).searchParams.has('building'),false);
      await page.reload();
      await ready(page,'zh-CN');
      assert.equal(await page.locator(exitPicker).inputValue(),exit);
      await page.goto(location(origin,{place:'mtr-tml-yul',building:library}));
      await ready(page,'zh-HK','mtr-tml-yul');
      assert.equal(current(page).searchParams.has('building'),false);
      await page.goto(location(origin,{building:library,exit}));
      await ready(page);
      assert.equal(await page.locator(picker).inputValue(),'');
      assert.equal(await page.locator(exitPicker).inputValue(),'');
      assert.equal(current(page).searchParams.has('building'),false);
      assert.equal(current(page).searchParams.has('exit'),false);
    }
    console.log('Station share links passed at '+width+'px');
  } finally { await ctx.close(); }
}

(async () => {
  // The offline HTML's Explorer query switch serves the same
  // navigation code, while this loopback URL exercises browser history normally.
  const server = http.createServer((req,res) => {
    if (!req.url.startsWith('/?')) { res.writeHead(404).end(); return; }
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
    fs.createReadStream(artifact).pipe(res);
  });
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser = await chromium.launch({channel:'chrome'});
    await check(browser,'http://127.0.0.1:'+server.address().port,1180);
    await check(browser,'http://127.0.0.1:'+server.address().port,390);
  } finally {
    await browser?.close();
    server.close();
  }
})().catch(error => {console.error(error);process.exitCode=1});
