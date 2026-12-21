const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const orbit=process.env.ORBIT==='1';
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,
    args:orbit?['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']:['--disable-webgl']});
  try{
    for(const mobile of [true,false]){
      const viewport=mobile?{width:390,height:760}:{width:900,height:650};
      const page=await browser.newPage({viewport,hasTouch:mobile,reducedMotion:'reduce'});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.setDefaultTimeout(180000);
      const loaded=[];
      page.on('request',r=>{if(/explorer-photo-(?!thumb-).*jpg/.test(r.url()))loaded.push(r.url())});
      await page.addInitScript(mode=>{
        localStorage.setItem('harbour.map.display',mode);
        localStorage.setItem('harbour.explorer.aerial','on');
      },orbit?'3d':'2d');
      const url=new URL(process.argv[2]||'http://127.0.0.1:8037/explore.html');
      url.search='?place=photo-jardine-house';url.hash='scene';
      await page.goto(url.href,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(mode=>document.querySelector('#scene').dataset.orbit===String(mode)&&
        HarbourOutdoors.surveys.some(s=>s.name==='cbd'&&s.data)&&window.ExplorerPick,orbit);
      const x=viewport.width/2,y=viewport.height/2;
      if(mobile)await page.touchscreen.tap(x,y);
      else await page.mouse.click(x,y);
      const card=page.locator('#hd-building');
      await card.waitFor();
      assert.match(await card.innerText(),/178\.3 m.*1,829 m²/);
      assert.ok(await page.locator('#hd-selection path').getAttribute('d'));
      assert.equal(await page.locator('#hd-photo img,#hd-photo canvas,#hd-building img').count(),0);
      assert.equal(await page.locator('#hd-photo').innerText(),'View photo');
      assert.ok(await page.locator('#hd-comparison').isHidden());
      assert.equal(await page.locator('#hd-aerial').isChecked(),false);
      assert.equal(await page.locator('#lantau-hills-photo-chart').isVisible(),false);
      assert.deepEqual(loaded,[]);
      await card.locator('.hd-reference').click();
      await page.locator('#hd-comparison').waitFor();
      assert.equal(await page.locator('#hd-comparison h2').textContent(),'Jardine House');
      await page.locator('#hd-comparison header button').click();
      if(mobile&&!orbit){
        // Two pixels beyond the west wall at this viewport.
        await page.mouse.click(181,371);
        assert.ok(await card.isHidden());
        await page.touchscreen.tap(181,371);
        assert.match(await card.innerText(),/Jardine House/);
        assert.ok(await card.isVisible());
        await page.touchscreen.tap(195,420);
        assert.ok(await card.isHidden());
      }
      await page.mouse.move(x-35,y);
      await page.mouse.down();
      await page.mouse.move(x,y,{steps:3});
      await page.mouse.up();
      assert.ok(await card.isHidden());
      if(mobile&&!orbit){
        // Two different shopfronts on the same surveyed footprint.
        for(const [slug,shop] of [['hoixe-alc','Hoixe Cake'],['lei-chak-stationery','Stationery']]){
          await page.evaluate(id=>{
            const select=document.querySelector('#place-select');
            select.value='photo-'+id;
            select.dispatchEvent(new Event('change',{bubbles:true}));
          },slug);
          await page.waitForFunction(id=>document.querySelector('#scene').dataset.northPlace==='photo-'+id&&
            HarbourOutdoors.surveys.some(s=>s.name==='island'&&s.data),slug);
          await page.touchscreen.tap(x,y);
          await card.waitFor();
          assert.equal(await card.locator('.hd-reference').getAttribute('aria-label'),'View photo · Façade photo · Lei Chak House · '+shop);
          assert.match(await card.innerText(),/68\.9 m.*1,466 m²/);
        }
      }
      assert.deepEqual(errors,[]);
      console.log(orbit?'3D':'2D',mobile?'mobile':'desktop','selection, photo and drag passed');
      await page.close();
    }
  }finally{await browser.close()}
})();
