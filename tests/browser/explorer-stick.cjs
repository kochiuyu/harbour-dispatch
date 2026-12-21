// Run against the full Explorer URL. Use real touch events for pointer capture.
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
    const walk=!!process.env.TEST_WALK;
    url.search=walk?'?place=north-point-market&walk=1':'?place=shops-yuen-long';
    url.hash='scene';
    await page.goto(url.href,{waitUntil:'domcontentloaded'});
    const stick=page.locator('#hd-stick');
    await stick.waitFor();
    await page.evaluate(()=>{
      const old=window.ExplorerAltitude.apply;
      window.ExplorerAltitude.apply=(view,map,...args)=>{
        window.state={x:map.x,y:map.y,heading:map.angle+(map.onboard?.yaw||0),first:!!map.onboard,pitch:map.onboard?.pitch,zoom:map.onboard?.zoom};
        old(view,map,...args);
      };
      window.ExplorerAltitude.move(0);
    });
    const client=await page.context().newCDPSession(page);
    const touch=(type,...touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints});

    const state=()=>page.evaluate(()=>window.state);
    if(!walk)await page.locator('#hd-navigation [data-tip=orbit]').tap();
    await page.waitForFunction(()=>window.state);
    if(process.env.STICK_SCREEN)await page.screenshot({path:process.env.STICK_SCREEN});
    for(const first of walk?[true]:[false,true]){
      if(first&&!walk)await page.locator('#view-first').tap();
      await page.waitForFunction(flag=>window.state.first===flag,first);
      const box=await stick.boundingBox();
      const pad={id:1,x:box.x+box.width/2,y:box.y+box.height/2};
      const start=await state();
      console.log('Start',start);
      const look={id:2,x:243,y:371};
      if(walk)await touch('touchStart',look);
      const other=walk?[look]:[];
      await touch('touchStart',...other,pad);
      if(first)await page.locator('#hd-rudder').waitFor();
      const push=first&&!walk?{...pad,x:pad.x+36}:{...pad,y:pad.y-36};
      await touch('touchMove',...other,push);
      await page.waitForFunction(p=>Math.hypot(window.state.x-p.x,window.state.y-p.y)>.001,start);
      const moved=await state();
      if(first)assert.ok(moved.x>start.x);
      else assert.ok(moved.y<start.y);
      if(!walk)await touch('touchStart',push,look);
      await touch('touchMove',push,{...look,x:193});
      await page.waitForFunction(angle=>window.state.heading!==angle,start.heading);
      assert.equal((await state()).first,first);
      if(first){
        const turned=await state();
        await touch('touchMove',push,{...look,x:174,y:328});
        await page.waitForFunction(prev=>window.state.pitch!==prev.pitch &&
          window.state.heading!==prev.heading &&
          Math.hypot(window.state.x-prev.x,window.state.y-prev.y)>.001,turned);
        assert.equal((await state()).zoom,start.zoom);
        assert.ok(await stick.evaluate(el=>el.classList.contains('moving')));
      }
      await touch('touchEnd');
      await page.waitForFunction(()=>!document.querySelector('#hd-stick').classList.contains('moving'));
      await page.locator('#hd-altitude').waitFor();
      await page.waitForTimeout(500);
      const stopped=await state();
      await page.waitForTimeout(400);
      assert.deepEqual(await state(),stopped);
      console.log({start,moved,stopped});
    }
    await page.locator('#view-2d').tap();
    await stick.waitFor({state:'hidden'});
    assert.deepEqual(errors,[]);
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
