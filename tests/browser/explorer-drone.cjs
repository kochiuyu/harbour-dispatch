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
    url.search='?place=north-point-market&fly=1';
    url.hash='scene';
    await page.goto(url.href,{waitUntil:'domcontentloaded'});
    const stick=page.locator('#hd-stick');
    await stick.waitFor();
    await page.evaluate(()=>{
      const old=window.ExplorerAltitude.apply;
      window.ExplorerAltitude.apply=(view,map,...args)=>{
        window.state={height:ExplorerAltitude.metres,x:map.x,y:map.y,heading:map.angle+(map.onboard?.yaw||0),first:!!map.onboard,pitch:map.onboard?.pitch,zoom:map.onboard?.zoom};
        old(view,map,...args);
      };
      window.ExplorerAltitude.move(0);
    });
    const client=await page.context().newCDPSession(page);
    const touch=(type,...touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints});

    const state=()=>page.evaluate(()=>window.state);
    const rudder=page.locator('#hd-rudder');
    await rudder.waitFor();
    await page.waitForFunction(()=>window.state?.first);
    const speed=page.locator('#hd-speed');
    assert.equal(await speed.inputValue(),'normal');
    // Use equal frame times so software rendering speed cannot skew comparisons.
    const rates=await page.evaluate(()=>{
      const picker=document.querySelector('#hd-speed');
      const raf=window.requestAnimationFrame, original=ExplorerMarket.move;
      let tick;
      const results=[];
      try{
        window.requestAnimationFrame=fn=>{tick=fn;return 123456;};
        ExplorerMarket.move=(x,y,seconds)=>{results.push(y*7*seconds);return true;};
        for(const name of ['cine','sport','normal']){
          picker.value=name;
          picker.dispatchEvent(new Event('change',{bubbles:true}));
          for(const fast of [true,false]){
            const key=type=>document.body.dispatchEvent(new KeyboardEvent(type,{key:'w',shiftKey:fast,bubbles:true}));
            if(fast)key('keydown');
            else document.querySelector('#hd-walk').click();
            tick(performance.now()+110);
            if(fast){
              key('keyup');
              document.body.dispatchEvent(new KeyboardEvent('keyup',{key:'Shift',bubbles:true}));
            }else document.querySelector('#hd-walk').click();
          }
        }
      }finally{
        window.requestAnimationFrame=raf;
        ExplorerMarket.move=original;
      }
      return results;
    });
    assert.deepEqual(rates.map(v=>Math.round(v*1000)),[300,111,1500,557,700,260]);
    console.log('Full speed and cruise, mm per 100 ms',rates.map(v=>Math.round(v*1000)));
    await speed.selectOption('cine');
    const centre=async(el,id)=>{
      const b=await el.boundingBox();
      return {id,x:b.x+b.width/2,y:b.y+b.height/2};
    };
    const left=await centre(rudder,1),right=await centre(stick,2);
    assert.ok(left.x<right.x);
    if(process.env.STICK_SCREEN)await page.screenshot({path:process.env.STICK_SCREEN});
    const hud=page.locator('#hd-telemetry');
    const readings=()=>hud.locator('b').allTextContents();
    await hud.waitFor();
    assert.deepEqual(await readings(),['0.0 m/s','0.0 m','077° E','0.0 m']);
    const start=await state();
    console.log({start,left,right});
    await touch('touchStart',left,right);
    await touch('touchMove',{...left,x:left.x+18,y:left.y-28},{...right,y:right.y-34});
    await page.waitForFunction(p=>window.state.heading>p.heading+.5 && window.state.height>p.height+.1 &&
      Math.hypot(window.state.x-p.x,window.state.y-p.y)>.001,start);
    await page.waitForFunction(()=>parseFloat(document.querySelector('#hd-telemetry b').textContent)>0);
    const flying=await state();
    console.log({flying});
    assert.equal(flying.pitch,start.pitch);
    assert.equal(flying.zoom,start.zoom);
    await touch('touchMove',{...left,x:left.x-25,y:left.y+22},right);
    await page.waitForFunction(p=>window.state.heading<p.heading && window.state.height<p.height,flying);
    await touch('touchEnd');
    await page.waitForFunction(()=>!document.querySelector('#hd .moving'));
    await page.waitForTimeout(800);
    const hover=await state();
    await page.waitForTimeout(500);
    assert.deepEqual(await state(),hover);
    const [speedText,altText,headingText,homeText]=await readings();
    console.log({hover,speedText,altText,headingText,homeText});
    assert.equal(speedText,'0.0 m/s');
    assert.equal(parseInt(headingText,10),(Math.round(hover.heading)+360)%360);
    assert.ok(Math.abs(parseFloat(homeText)-Math.hypot((hover.x-start.x)*87,(hover.y-start.y)*58))<.06);
    assert.ok(Number.isFinite(parseFloat(altText)));
    await page.locator('#view-2d').tap();
    await stick.waitFor({state:'hidden'});
    await rudder.waitFor({state:'hidden'});
    await speed.waitFor({state:'hidden'});
    await hud.waitFor({state:'hidden'});
    assert.deepEqual(errors,[]);
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
