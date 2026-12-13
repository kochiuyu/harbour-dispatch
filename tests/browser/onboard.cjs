const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const url = pathToFileURL(path.resolve(__dirname, '../../dist/Harbour-Dispatch-Split-Shift.html')).href;

// Read the projection actually drawn by WebGL, including its position and lens.
function currentView() {
  const gl=document.querySelector('#harbour-orbit').getContext('webgl');
  const program=gl.getParameter(gl.CURRENT_PROGRAM);
  const read=name=>Array.from(gl.getUniform(program,gl.getUniformLocation(program,name)));
  return {position:read('focus'),axes:read('axes'),lens:read('lens')};
}

async function onboard(browser) {
  const page=await browser.newPage({viewport:{width:1180,height:900},reducedMotion:'no-preference'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    if(!localStorage.getItem('harbour.map.display'))localStorage.setItem('harbour.map.display','2d');
  });
  await page.goto(url);
  const el=id=>page.locator('#'+id),scene=el('scene');
  const draw=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>
    requestAnimationFrame(()=>requestAnimationFrame(done)))));
  await el('view-first').click();
  await page.waitForFunction(()=>document.querySelector('#scene').dataset.onboard==='true');
  await scene.scrollIntoViewIfNeeded();await draw();
  const pad=await page.evaluate(currentView);
  assert.equal(pad.lens[0],0);
  assert.match(await el('pilot-bearing').innerText(),/^(N|NE|E|SE|S|SW|W|NW) \d{3}\u00b0$/);
  assert.ok(await el('map-tilt').isHidden());
  assert.ok(await el('pin-ma').isHidden());
  await scene.press('ArrowRight');await scene.press('ArrowUp');await el('map-in').click();await draw();
  const looking=await page.evaluate(currentView);
  assert.deepEqual(looking.position,pad.position);
  assert.notDeepEqual(looking.axes,pad.axes);
  assert.ok(looking.lens[1]>pad.lens[1]);
  await el('map-reset').click();await draw();
  assert.deepEqual(await page.evaluate(currentView),pad);
  await el('map-expand').click();
  assert.ok(await el('view-first').isVisible());await el('map-expand').click();

  await page.locator('[data-route=ma]').click();
  await scene.scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>document.querySelector('#drone-status').textContent==='Outbound');
  const outbound=await page.evaluate(currentView);
  assert.ok(outbound.position[1]>pad.position[1]+1);
  assert.ok(Math.hypot(outbound.position[0]-pad.position[0],outbound.position[2]-pad.position[2])>.1);
  await el('view-3d').dispatchEvent('click');await draw();
  assert.ok((await page.evaluate(currentView)).lens[0]>0);
  await el('view-first').dispatchEvent('click');await draw();
  assert.equal((await page.evaluate(currentView)).lens[0],0);
  await page.waitForFunction(()=>document.querySelector('#drone-status').textContent==='Returning' &&
    document.querySelector('#pilot-bearing').textContent.split(' ')[0].includes('W'));
  const returning=await page.evaluate(currentView);
  assert.ok(outbound.axes[1]>0 && returning.axes[1]<0,'cross the harbour eastward and return westward');
  await page.waitForFunction(()=>!document.querySelector('#scene').dataset.flying);await draw();
  const landed=await page.evaluate(currentView);
  assert.ok(Math.abs(landed.position[1]-pad.position[1])<.02);
  assert.ok(Math.hypot(landed.position[0]-pad.position[0],landed.position[2]-pad.position[2])<2);
  await page.reload();
  await page.waitForFunction(()=>document.querySelector('#scene').dataset.onboard==='true');
  await el('camera-follow').click();
  assert.equal(await el('view-3d').getAttribute('aria-pressed'),'true');
  assert.deepEqual(errors,[]);
  await page.close();
}

async function fallback(browser) {
  const page=await browser.newPage();
  await page.addInitScript(()=>{
    localStorage.setItem('harbour.map.display','2d');
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      return type==='webgl'?null:get.call(this,type,...args);
    };
  });
  await page.goto(url);await page.locator('#view-first').click();
  assert.equal(await page.locator('#view-2d').getAttribute('aria-pressed'),'true');
  assert.ok(await page.locator('#view-first').isDisabled());
  await page.close();
}

(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  try{await onboard(browser);await fallback(browser);console.log('Onboard flight, controls, switching, and fallback passed.')}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
