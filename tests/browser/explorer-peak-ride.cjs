const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
  try{
    const p=await browser.newPage({viewport:{width:720,height:480},reducedMotion:'reduce'});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(200000);
    await p.addInitScript(()=>localStorage.setItem('harbour.map.display','2d'));
    const url=new URL(process.argv[2]||'http://127.0.0.1:8037/explore.html');
    url.search='?place=peak-tram';url.hash='scene';
    await p.goto(url.href,{waitUntil:'domcontentloaded'});
    await p.locator('#peak-board').click();
    const seat=p.locator('#peak-passenger');
    await p.waitForFunction(()=>document.querySelector('#scene').dataset.orbit==='true'&&
      document.querySelector('#peak-passenger .up').getAttribute('aria-pressed')==='true');
    await p.waitForFunction(()=>parseFloat(document.querySelector('.ride-line').style.getPropertyValue('--travel'))>0);
    const press=cls=>seat.locator('.'+cls).evaluate(el=>el.click());
    await press('hold');
    const position=()=>seat.locator('.ride-line').evaluate(el=>el.style.getPropertyValue('--travel'));
    let paused;
    const sound=seat.locator('.sound');
    assert.equal(await sound.getAttribute('aria-pressed'),'false');
    await sound.click();
    assert.equal(await sound.getAttribute('aria-pressed'),'true');
    const canvas=seat.locator('canvas');
    await p.waitForFunction(()=>document.querySelector('#peak-passenger canvas').width>300);
    const frame=()=>canvas.evaluate(el=>el.toDataURL());
    const front=await frame();
    for(const side of ['port','starboard','aisle']){
      await press(side);
      await p.waitForFunction(data=>document.querySelector('#peak-passenger canvas').toDataURL()!==data,front);
      if(side==="port")paused=await position();
      assert.equal(await seat.locator('.centre').textContent(),'Look ahead');
      await press('centre');
      await p.waitForFunction(data=>document.querySelector('#peak-passenger canvas').toDataURL()===data,front);
    }
    const rate=seat.locator('.ride-speed');
    assert.equal(await rate.inputValue(),'1');
    for(const value of ['0.5','2','4'])await rate.selectOption(value);
    await p.waitForTimeout(350);
    assert.equal(await position(),paused);
    await press('centre');
    assert.equal(await seat.locator('.centre').textContent(),'Look ahead');
    await p.keyboard.press('ArrowLeft');
    await press('centre');
    assert.equal(await seat.locator('.centre').textContent(),'Harbour');
    await press('down');
    assert.equal(await rate.inputValue(),'4');
    assert.equal(await seat.locator('.down').getAttribute('aria-pressed'),'true');
    await p.waitForFunction(()=>parseFloat(document.querySelector('.ride-line').style.getPropertyValue('--travel'))<100);
    assert.ok(parseFloat(await position())>50);
    await rate.selectOption('1');
    await p.keyboard.press('Escape');
    assert.ok(await seat.isHidden());
    assert.equal(await sound.getAttribute('aria-pressed'),'false');
    assert.equal(await p.locator('#scene').getAttribute('data-orbit'),'false');
    assert.ok(await p.locator('#peak-tools').isVisible());
    assert.deepEqual(errors,[]);
    console.log('Board from chart, ride both ways, pause, look around and exit passed');
  }finally{await browser.close()}
})();
