const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const orbit=process.env.ORBIT==='1';
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:orbit?
    ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']:['--disable-webgl']});
  try{
    const page=await browser.newPage({viewport:{width:390,height:760},reducedMotion:'reduce',hasTouch:true});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.setDefaultTimeout(180000);
    await page.addInitScript(mode=>localStorage.setItem('harbour.map.display',mode),orbit?'3d':'2d');
    const url=new URL(process.argv[2]||'http://127.0.0.1:8037/explore.html');
    url.search='?place=peak-tram';url.hash='scene';
    await page.goto(url.href,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(mode=>document.querySelector('#scene').dataset.orbit===String(mode)&&
      document.querySelector('#peak-guide path')?.getAttribute('d')?.length>10,orbit);
    const menu=page.locator('#peak-tools select');
    assert.equal(await menu.locator('option').count(),8);
    assert.equal(await page.locator('#peak-guide text:visible').count(),6);
    const dots=()=>page.locator('.peak-dot').evaluateAll(el=>el.map(dot=>dot.getAttribute('cx')));
    const initial=await dots();
    await page.locator('#peak-tools button').last().tap();
    await page.waitForFunction(before=>document.querySelector('.peak-dot').getAttribute('cx')!==before,initial[0]);
    await page.locator('#peak-tools button').last().tap();
    const paused=await dots();
    await page.waitForTimeout(320);
    assert.deepEqual(await dots(),paused);
    await page.locator('#peak-tools button').first().tap();
    await page.waitForFunction(()=>document.querySelector('#place-select').value==='peak-tram-loop');
    assert.equal(await menu.inputValue(),'peak-tram-loop');
    if(!orbit){
      for(const id of ['garden','kennedy','macdonnell','may','barker','peak']){
        await menu.selectOption('peak-tram-'+id);
        assert.equal(await page.locator('#place-select').inputValue(),'peak-tram-'+id);
      }
      await page.locator('#place-select').evaluate(el=>{
        el.value='the-peak';el.dispatchEvent(new Event('change',{bubbles:true}));
      });
      assert.ok(await menu.isHidden());
    }
    assert.deepEqual(errors,[]);
    console.log(orbit?'3D':'2D','Peak Tram controls and motion passed');
  }finally{await browser.close()}
})();
