const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
  try{
    const width=Number(process.env.WALK_WIDTH||390);
    const page=await browser.newPage({viewport:{width,height:740},hasTouch:width<700,reducedMotion:'reduce'});
    page.setDefaultTimeout(150000);
    const errors=[];
    page.on('pageerror',e=>{console.error(e.message);errors.push(e.message);});
    const url=new URL(process.argv[2]||'http://127.0.0.1:8037/explore.html');
    url.search='?place=north-point-market&fly=1';
    url.hash='scene';
    await page.goto(url.href,{waitUntil:'domcontentloaded'});
    const walk=page.locator('#hd-walk');
    await page.waitForSelector('.hd-ready #hd-walk');
    assert.equal(await page.locator('#view-first').innerText(),'Drone view');
    assert.equal((await walk.innerText()).trim(),'Fly');
    await page.evaluate(()=>{
      const old=ExplorerAltitude.apply;
      ExplorerAltitude.apply=(v,m,...args)=>{
        window.position=[m.x*87,m.y*58,m.angle+m.onboard.yaw,m.onboard.pitch];
        old(v,m,...args);
      };
      ExplorerAltitude.move(0);
    });
    await page.waitForFunction(()=>window.position);
    if(process.env.WALK_SCREEN)await page.screenshot({path:process.env.WALK_SCREEN});
    const pos=()=>page.evaluate(()=>window.position);
    const advance=from=>page.waitForFunction(p=>window.position[0]>p[0]+.15,from);
    const start=await pos();
    await page.keyboard.down('w');
    await advance(start);
    await page.keyboard.up('w');
    const after=await pos();
    assert.equal(after[3],start[3]);
    console.log('W',start,after);
    await page.keyboard.down('ArrowUp');
    await advance(after);
    await page.keyboard.up('ArrowUp');
    assert.equal((await pos())[3],start[3]);
    await walk.click();
    assert.equal(await walk.getAttribute('aria-pressed'),'true');
    assert.equal(await walk.getAttribute('aria-label'),'Stop');
    const moving=await pos();
    await advance(moving);
    await walk.click();
    assert.equal(await walk.getAttribute('aria-pressed'),'false');
    await page.waitForTimeout(600);
    const stopped=await pos();
    await page.waitForTimeout(500);
    assert.deepEqual(await pos(),stopped);
    console.log('Walk',moving,stopped);
    await page.locator('#hd-navigation [data-tip=up]').click();
    await page.waitForFunction(p=>window.position[3]<p[3],start);
    await page.locator('#view-2d').click();
    await walk.waitFor({state:'hidden'});
    assert.deepEqual(errors,[]);
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
