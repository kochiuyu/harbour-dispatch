// Run with Playwright and Chrome installed: node tests/browser/map-navigation.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const url = pathToFileURL(path.resolve(__dirname, '../../dist/Harbour-Dispatch-Split-Shift.html')).href;

async function testCamera(page, touch) {
  const el = id => page.locator('#'+id);
  if (!await page.locator('#explore-hong-kong').evaluate(el => el.open))
    await page.locator('#explore-hong-kong > summary').click();
  const scene = el('scene'), slider = el('map-tilt');
  const waitForDraw = () => page.evaluate(() => new Promise(done => requestAnimationFrame(() =>
    requestAnimationFrame(() => requestAnimationFrame(done)))));
  const uniform = name => page.evaluate(name => {
    const gl=document.querySelector('#harbour-orbit').getContext('webgl');
    const program=gl.getParameter(gl.CURRENT_PROGRAM);
    return [...gl.getUniform(program,gl.getUniformLocation(program,name))];
  },name);
  const select=el('place-select');
  await select.selectOption('outdoor-tai-po-sports-ground');
  await scene.scrollIntoViewIfNeeded();await waitForDraw();
  const zoom=await el('map-zoom').innerText(),centre=await uniform('focus');
  const cameraToggle=el('camera-controls-toggle');
  if(await cameraToggle.isVisible()&&await cameraToggle.getAttribute('aria-expanded')!=='true')
    await cameraToggle.click();
  await el('map-right').click();await el('map-right').click();await el('map-left').click();
  assert.equal(await el('map-angle').innerText(),'15°');
  await slider.focus();await slider.press('End');await slider.press('ArrowLeft');
  assert.equal(await slider.inputValue(),'79');
  await el('map-overhead').click();await waitForDraw();
  assert.ok((await uniform('axes'))[2]>.9999,'rendered view is overhead');
  assert.deepEqual(await uniform('focus'),centre);
  await scene.focus();await scene.press('Shift+ArrowUp');await scene.press('Shift+ArrowRight');
  assert.equal(await slider.inputValue(),'5');assert.equal(await el('map-angle').innerText(),'30°');
  await el('map-horizon').click();await waitForDraw();
  assert.ok((await uniform('axes'))[2]<.8,'camera looks across the terrain');
  await el('map-north').click();assert.equal(await el('map-angle').innerText(),'0°');
  await scene.scrollIntoViewIfNeeded();
  const b=await scene.boundingBox(),x=b.x+b.width*.4,y=b.y+b.height*.4;
  if(touch){
    const session=await page.context().newCDPSession(page);
    const send=(type,points)=>session.send('Input.dispatchTouchEvent',{type,
      touchPoints:points.map(([id,x,y])=>({id,x,y,radiusX:4,radiusY:4}))});
    await send('touchStart',[[1,x-24,y],[2,x+24,y]]);
    await send('touchMove',[[1,x,y-24],[2,x,y+24]]);
    await send('touchEnd',[]);
    assert.equal(await el('map-angle').innerText(),'270°','two-finger twist rotates with the fingers');
    await el('drag-orbit').click();await scene.scrollIntoViewIfNeeded();
    const r=await scene.boundingBox(),px=r.x+r.width*.4,py=r.y+r.height*.4;
    await send('touchStart',[[1,px,py]]);await send('touchMove',[[1,px+46,py+38]]);await send('touchEnd',[]);
    assert.notEqual(await el('map-angle').innerText(),'270°');
    await session.detach();
  }else{
    await page.mouse.move(x,y);await page.mouse.down({button:'right'});
    await page.mouse.move(x+65,y+40,{steps:8});await page.mouse.up({button:'right'});
    assert.notEqual(await el('map-angle').innerText(),'0°','right drag orbits in Pan mode');
    await waitForDraw();assert.deepEqual(await uniform('focus'),centre);
  }
  assert.ok(Number(await slider.inputValue())<80,'vertical orbit drag tilts');
  assert.equal(await el('map-zoom').innerText(),zoom);
  const heading=await el('map-angle').innerText(),tilt=await slider.inputValue();
  const small=await scene.boundingBox();await el('map-expand').click();
  assert.ok(await el('camera-dialog').isVisible());await waitForDraw();
  assert.ok((await scene.boundingBox()).height>small.height);
  assert.equal(await select.inputValue(),'outdoor-tai-po-sports-ground');
  if(touch)await el('map-expand').click();else await page.keyboard.press('Escape');
  await el('camera-dialog').waitFor({state:'hidden'});
  await el('view-2d').click();assert.ok(await slider.isHidden());
  await el('view-3d').click();await slider.waitFor({state:'visible'});
  assert.equal(await el('map-angle').innerText(),heading);assert.equal(await slider.inputValue(),tilt);
}

async function testNavigation(browser, terrain, touch) {
  const page = await browser.newPage({hasTouch:touch, reducedMotion:'reduce',
    viewport:{width:touch ? 390 : 1180, height:900}});
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  await page.addInitScript(() => localStorage.setItem('harbour.map.display', '2d'));
  await page.goto(url);
  await page.waitForFunction(()=>document.querySelector('#scene').dataset.orbit==='false');
  const chart=await page.evaluate(()=>{
    const m=document.querySelector('#northern-map').getScreenCTM();
    const bar=document.querySelector('.chart-ruler'),label=bar.textContent.trim();
    const metres=parseFloat(label)*(label.endsWith('km')?1000:1);
    return {east:Math.hypot(m.a,m.b),south:Math.hypot(m.c,m.d),bar:bar.getBoundingClientRect().width,metres};
  });
  assert.ok(Math.abs(chart.east/chart.south-1)<.001,'the rendered 2D ground scale is isotropic');
  assert.ok(Math.abs(chart.bar-chart.metres*chart.east)<1,'scale bar agrees with mapped ground');
  if (terrain) {
    await page.locator('#view-3d').click();
    await page.waitForFunction(() => document.querySelector('#scene').dataset.orbit === 'true');
  }
  const scene = page.locator('#scene');
  const zoom = async () => parseInt(await page.locator('#map-zoom').innerText());
  const position = () => page.evaluate(() => document.querySelector('#scene').dataset.orbit === 'true'
    ? document.querySelector('#pin-ma').style.cssText : document.querySelector('#flight-world').style.transform);
  const settle = () => page.evaluate(() => new Promise(done => requestAnimationFrame(() =>
    requestAnimationFrame(() => requestAnimationFrame(done)))));
  await scene.scrollIntoViewIfNeeded();
  const box = await scene.boundingBox();
  const x = box.x + box.width * .40, y = box.y + box.height * .29;
  const initial = await zoom();
  assert.equal(initial,300);
  assert.equal(await page.locator('#explore-hong-kong').evaluate(el => el.open), false);
  assert.ok(await page.locator('#sights-open').isHidden());
  assert.equal(await page.locator('#story-mode').getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('#place-select option:checked').textContent(), 'Science Park · home pad');

  if (touch) {
    const session = await page.context().newCDPSession(page);
    const send = (type, points) => session.send('Input.dispatchTouchEvent', {type,
      touchPoints:points.map(([id,x,y]) => ({id,x,y,radiusX:4,radiusY:4}))});
    await send('touchStart', [[1,x-24,y],[2,x+24,y]]);
    for (const spread of [32,40,48]) await send('touchMove', [[1,x-spread,y],[2,x+spread,y]]);
    await send('touchEnd', []);
    assert.ok(await zoom() > initial, 'pinch changes zoom');
    await settle();
    const before = await position();
    await send('touchStart', [[1,x,y]]);
    await send('touchMove', [[1,x+40,y+15]]);
    await send('touchEnd', []);
    await settle();
    assert.notEqual(await position(), before, 'one finger moves the rendered map');
  } else {
    const before = await position();
    await page.mouse.move(x,y);await page.mouse.down();
    await page.mouse.move(x+40,y+15,{steps:8});await page.mouse.up();
    await settle();
    assert.notEqual(await position(), before, 'first drag moves the default view');
    const preWheel = await zoom();
    await page.mouse.wheel(0,-120);
    await page.waitForFunction(z => parseInt(document.querySelector('#map-zoom').textContent)>z, preWheel);
    await page.locator('#camera-follow').click();
    await page.locator('#map-in').click();
    await settle();
    const preKey = await position();
    await page.keyboard.press('ArrowRight');
    await settle();
    assert.notEqual(await position(), preKey, 'arrow key moves map with zoom control focused');
  }
  assert.equal(await page.locator('#camera-wide').getAttribute('aria-pressed'), 'true');
  await scene.focus();await page.keyboard.press('Home');
  assert.equal(await zoom(), initial);
  if(terrain)assert.equal(await page.locator('#map-tilt').inputValue(),'50');
  if(terrain)await testCamera(page,touch);
  assert.deepEqual(errors, []);
  await page.close();
  console.log((terrain ? '3D' : '2D') + ' ' + (touch ? 'touch' : 'mouse and keyboard') + ' passed');
}

(async () => {
  const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  try {
    for (const terrain of [false,true]) for (const touch of [false,true])
      await testNavigation(browser,terrain,touch);
  } finally {
    await browser.close();
  }
})().catch(error => {console.error(error);process.exitCode=1});
