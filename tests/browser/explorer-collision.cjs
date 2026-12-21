// Exercise the same movement function as the joystick against streamed Yuen Long geometry.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
  try{
    const page=await browser.newPage({viewport:{width:390,height:740},hasTouch:true,reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(150000);
    await page.addInitScript(()=>localStorage.setItem('harbour.map.display','3d'));
    const url=new URL(process.argv[2]||'http://127.0.0.1:8037/explore.html');
    url.search='?place=shops-yuen-long';
    url.hash='scene';
    await page.goto(url.href,{waitUntil:'domcontentloaded'});
    await page.waitForSelector('#hd-stick');
    await page.evaluate(()=>{
      const old=window.ExplorerAltitude.apply;
      window.ExplorerAltitude.apply=(v,m,...args)=>{
        window.eye={x:m.x,y:m.y,first:!!m.onboard};
        old(v,m,...args);
      };
      window.ExplorerAltitude.move(0);
    });
    await page.waitForFunction(()=>window.eye&&HarbourOutdoors.surveys.find(s=>s.name==='yuen-long')?.data);
    async function move(x,y,n){
      return page.evaluate(async ([x,y,n])=>{
        const from=window.eye;
        for(let i=0;i<n;i++)ExplorerMarket.move(x,y,.1);
        window.ExplorerAltitude.move(0);
        while(from===window.eye)await new Promise(requestAnimationFrame);
        return [(window.eye.x-from.x)*87,(from.y-window.eye.y)*58];
      },[x,y,n]);
    }
    for(const first of [false,true]){
      if(first){
        await page.locator('#hd-navigation [data-tip=recenter]').tap();
        await page.locator('#view-first').tap();
        await page.waitForFunction(()=>window.eye.first);
      }
      const approach=await move(0,1,35);
      const blocked=await move(0,1,6);
      const sideways=await move(.6,.8,5);
      const reverse=await move(0,-1,4);
      console.log({first,approach,blocked,sideways,reverse});
      assert.ok(approach[1]>7 && approach[1]<12);
      assert.ok(Math.abs(blocked[1])<.001);
      assert.ok(sideways[0]>1 && Math.abs(sideways[1])<.01);
      assert.ok(reverse[1]<-2);
    }
    await page.evaluate(()=>window.ExplorerAltitude.move(1,50));
    const overRoof=await move(0,1,35);
    console.log({overRoof});
    assert.ok(overRoof[1]>23);
    // Face away from the same wall and back up to it.
    await page.locator('#view-3d').tap();
    await page.locator('#hd-navigation [data-tip=recenter]').tap();
    await page.evaluate(()=>{
      for(let i=0;i<12;i++)document.querySelector('#hd-navigation [data-tip=right]').click();
    });
    await page.waitForFunction(()=>!window.eye.first);
    const backing=await move(0,-1,36);
    console.log({backing});
    assert.ok(backing[1]>7 && backing[1]<12);
    assert.deepEqual(errors,[]);
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
