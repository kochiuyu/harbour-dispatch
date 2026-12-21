const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const b=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--disable-webgl']});
  try {
    const p=await b.newPage({viewport:{width:390,height:740},hasTouch:true});
    const errors=[];
    p.on('pageerror',e=>{console.log(e.message);errors.push(e.message);});
    p.setDefaultTimeout(120000);
    await p.addInitScript(()=>localStorage.setItem('harbour.map.display','2d'));
    const url=new URL(process.argv[2]||'http://127.0.0.1:8037/explore.html');
    url.search='?place=photo-lui-seng-chun';url.hash='scene';
    await p.goto(url.href,{waitUntil:'domcontentloaded'});
    await p.waitForSelector('.hd-ready #hd-photo');
    assert.equal(await p.locator('#hd-photo').innerText(),'View photo');
    assert.equal(await p.locator('#hd-photo img,#hd-photo canvas').count(),0);
    assert.ok(await p.locator('#hd-photo-plan path').getAttribute('d'));
    if(process.env.OUT)await p.screenshot({path:process.env.OUT+'plan.png'});
    await p.locator('#hd-photo').tap();
    await p.locator('#hd-comparison').waitFor();
    assert.match(await p.locator('#hd-comparison footer').textContent(),/李家宇/);
    await p.locator('#hd-comparison button').tap();
    await p.locator('[data-panel=places]').tap();
    await p.locator('button[data-text=photos]').tap();
    for(const [query,count] of [['Causeway Bay',20],['尖沙咀',18],['希慎广场',11],
      ['和昌大押',1],['新寶寧',1],['多寶樂茶餐廳',1],['創興銀行',1],['忠記粥品',1],['新光戲院',2],
      ['東匯坊',2],['錢大媽',2],['榮昇藥業',1],['港基大廈',2],['紅茶館酒店',1],['利澤樓',2],['順發粉麵',1],
      ['海怡廣場',1],['安盛匯',2],['南朗山道熟食市場',1],['太安樓',2],['新翠商場',1],['小西灣廣場',3],
      ['藍灣廣場',2],['康民街',3],['超人燒味',1],['中國藥房',1],['太古城中心',2],['康怡廣場',3],['新龍珠餅店',1],['成記雲吞麵',1],
      ['油麻地',19],['深水埗',16],['信和中心',2],['黃金電腦商場',2],['重慶大廈',1]]){
      await p.locator('#hd-query').fill(query);
      assert.equal(await p.locator('.hd-card').count(),count,query);
    }
    await p.locator('#hd-query').fill('CBD commercial');
    assert.equal(await p.locator('.hd-card').count(),28);
    await p.locator('.hd-card button:first-child').first().tap();
    assert.equal(await p.locator('#place-select').inputValue(),'photo-jardine-house');
    assert.equal((await p.locator('#hd-photo-plan path').getAttribute('d')).split('M').length-1,3);
    await p.locator('#hd-photo').tap();
    await p.waitForFunction(()=>document.querySelector('#hd-comparison > img').naturalWidth===1280);
    assert.match(await p.locator('#hd-comparison footer').textContent(),/2008 · WiNG/);
    await p.locator('#hd-comparison button').tap();
    await p.locator('[data-panel=places]').tap();
    await p.locator('button[data-text=photos]').tap();
    await p.locator('#hd-query').fill('industrial');
    assert.equal(await p.locator('.hd-card').count(),6);
    await p.locator('.hd-card').filter({hasText:/Jockey Club/i}).locator('button').first().tap();
    assert.equal(await p.locator('#place-select').inputValue(),'photo-jockey-club-creative-arts-centre');
    const cbd=await p.locator('optgroup[label*="CBD"] option').evaluateAll(opts=>opts.slice(4).map(o=>o.value));
    assert.equal(cbd.length,24);
    const districts=await p.locator('optgroup[label$="Commercial"] option').evaluateAll(opts=>opts.map(o=>o.value));
    assert.equal(districts.length,188);
    for(const key of [...cbd,...districts]){
      await p.locator('#place-select').evaluate((el,id)=>{
        el.value=id;
        el.dispatchEvent(new Event('change',{bubbles:true}));
      },key);
      await p.waitForFunction(id=>document.querySelector('#scene').dataset.northPlace===id,key);
      assert.ok(await p.locator('#hd-photo').isVisible());
      assert.ok(await p.locator('#hd-comparison').isHidden());
      if(key==='photo-hysan-place'||key==='photo-the-peninsula-hong-kong'){
        const zoom=await p.evaluate(()=>{
          const limit=FlightView.maxTerrainZoom;
          const out=FlightView.nextZoom(limit,-1,true);
          return [limit,out,FlightView.nextZoom(out,1,true),FlightView.maxLandmarkZoom];
        });
        assert.deepEqual(zoom,key==='photo-hysan-place'?[226,180.8,226,226]:[70,56,70,70]);
      }
      assert.ok(await p.locator('#hd-photo-plan path').getAttribute('d'));
    }
    // A second street face should also switch the photo, attribution and plan.
    await p.locator('#place-select').evaluate(el=>{
      el.value='photo-sino-centre';
      el.dispatchEvent(new Event('change',{bubbles:true}));
    });
    await p.waitForFunction(()=>document.querySelector('#scene').dataset.northPlace==='photo-sino-centre');
    await p.locator('#hd-photo').tap();
    await p.locator('#hd-angles button').tap();
    await p.waitForFunction(()=>document.querySelector('#scene').dataset.northPlace==='photo-sino-centre-entrance');
    assert.equal(await p.locator('#place-select').inputValue(),'photo-sino-centre-entrance');
    assert.ok(await p.locator('#hd-comparison').isHidden());
    assert.equal((await p.locator('#hd-photo-plan path').getAttribute('d')).split('M').length-1,1);
    await p.locator('#hd-photo').tap();
    assert.match(await p.locator('#hd-comparison footer').textContent(),/2014 · Wpcpey/);
    assert.deepEqual(errors,[]);
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
