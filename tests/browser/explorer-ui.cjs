// Serve the repo root, then run node tests/browser/explorer-ui.cjs [base URL].
const assert = require('node:assert/strict');
const {chromium} = require('playwright');

async function check(browser, width, height) {
  const page = await browser.newPage({viewport:{width,height},hasTouch:width<700,reducedMotion:'reduce'});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(120000);
  await page.addInitScript(() => localStorage.setItem('harbour.map.display','2d'));
  await page.goto(new URL('dist/explore.html?lang=en&place=blue-house-wan-chai#scene',
    process.argv[2] || 'http://127.0.0.1:8010/').href, {waitUntil:'domcontentloaded'});
  await page.waitForSelector('.hd-ready #hd');
  const el = selector => page.locator(selector);
  assert.deepEqual(await el('#scene').boundingBox(),{x:0,y:0,width,height});
  assert.ok(await el('#blue-house-site-open').isVisible());
  await page.keyboard.press('Control+k');
  assert.equal(await page.evaluate(() => document.activeElement.id),'hd-query');
  for (const term of ['淺水灣','浅水湾','Repulse Bay']) {
    await el('#hd-query').fill(term);
    assert.equal(await el('.hd-card strong').first().textContent(),'Repulse Bay');
  }
  await el('.hd-card button:last-child').first().click();
  await el('[data-text=saved]').click();
  assert.equal(await el('.hd-card').count(),1);
  await el('.hd-card button:first-child').click();
  assert.equal(await el('#place-select').inputValue(),'outdoor-repulse-bay');
  assert.ok(await el('#hd-panel').isHidden());
  await el('[data-panel=options]').click();
  await el('#map-night').click();
  assert.equal(await el('#map-night').getAttribute('aria-pressed'),'true');
  await el('#language').selectOption('zh-HK');
  await el('[data-panel=places]').click();
  await el('#hd-query').fill('Victoria Harbour');
  assert.equal(await el('.hd-card strong').first().textContent(),'維多利亞港');
  const hidden = await page.evaluate(() => {
    document.querySelector('#scene').dispatchEvent(new WheelEvent('wheel',{deltaY:-40}));
    return document.querySelector('#hd').classList.contains('hd-moving');
  });
  assert.ok(hidden);
  await page.waitForSelector('#hd:not(.hd-moving)');
  await page.keyboard.press('Escape');
  assert.ok(await el('#hd-panel').isHidden());
  // Repulse Bay previously stopped at 800% on the chart.
  const zoom = await page.evaluate(() => {
    const scene = document.getElementById('scene');
    const plus = document.getElementById('map-in');
    const read = () => document.getElementById('map-zoom').textContent;
    for (let i=0; i<20 && !plus.disabled; ++i) plus.click();
    const end = [read(), plus.disabled];
    document.getElementById('map-out').click();
    end.push(read(), plus.disabled);
    scene.dispatchEvent(new WheelEvent('wheel', {
      clientX:innerWidth/2, clientY:innerHeight/2, deltaY:-240
    }));
    return [...end,read(),plus.disabled];
  });
  assert.deepEqual(zoom,['4000%',true,'2800%',false,'4000%',true]);
  assert.equal(await el('#hd-aerial').isChecked(),false);
  assert.equal(await el('.hd-aerial image').count(),0);
  await el('[data-panel=options]').click();
  await el('#hd-aerial').check();
  await page.waitForSelector('#scene.hd-close #chart-ground-detail image',{state:'attached'});
  const opacity = Number(await el('#chart-ground-detail').getAttribute('opacity'));
  assert.ok(opacity >= .4 && opacity <= .45);
  await el('#hd-aerial').uncheck();
  assert.equal(await el('.hd-aerial image').count(),0);
  assert.equal(await el('#map-zoom').textContent(),'4000%');
  await page.keyboard.press('Control+k');
  await el('#hd-query').fill('District shops');
  assert.equal(await el('.hd-card').count(),18);
  await el('.hd-card').filter({hasText:'西貢區'}).locator('button:first-child').click();
  assert.equal(await el('#place-select').inputValue(),'shops-sai-kung');
  await page.waitForSelector('#hd-district-shops text',{state:'visible'});
  assert.ok((await el('#hd-district-shops text').allTextContents()).some(t=>/海鮮館|帆船舖|潛水店|茶座/.test(t)));
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('Explorer navigation passed at',width,height);
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROME_BIN, args:['--disable-gpu']});
  try {
    await check(browser,390,844);
    await check(browser,1200,780);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode=1; });
