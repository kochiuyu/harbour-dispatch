// Exercise the real Web Audio decoder and clock without loading the city.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN});
  try{
    const page=await browser.newPage();
    const base=process.argv[2]||'http://127.0.0.1:8037/';
    await page.route('**/sound-test',route=>route.fulfill({contentType:'text/html',body:'<button>Enable</button>'}));
    await page.goto(new URL('sound-test',base).href);
    const src=await (await page.request.get(new URL('explorer-peak.js',base).href)).text();
    await page.addScriptTag({content:'const HarbourOutdoors={places:{}},HarbourTraffic={};'+
      src.replace('return {callSlots,controls','return {railAudio,callSlots,controls')});
    await page.evaluate(()=>{
      const Original=window.AudioContext;
      window.clips=[];
      window.AudioContext=class extends Original{
        constructor(){super();window.context=this}
        createBufferSource(){
          const node=super.createBufferSource(),start=node.start.bind(node);
          node.start=(...args)=>{
            if(args.length===3)clips.push(args[1]);
            if(node.loop&&node.buffer.duration>10)window.rolling=node.buffer.duration;
            start(...args);
          };
          return node;
        }
      };
      document.querySelector('button').onclick=()=>{window.rail=ExplorerPeak.railAudio()};
    });
    await page.click('button');
    await page.waitForFunction(()=>window.rolling>15&&window.rolling<15.2);
    await page.evaluate(()=>rail.update(15,1,true,1,'en'));
    assert.deepEqual(await page.evaluate(()=>clips),[]);
    await page.evaluate(()=>rail.effects(true));
    await page.waitForFunction(()=>{
      rail.update(15,1,true,1,'en');
      return clips.length>0;
    });
    assert.deepEqual(await page.evaluate(()=>clips),[2.5,17.5]);
    await page.evaluate(()=>rail.update(15,1,false,1,'en'));
    await page.waitForFunction(()=>context.state==='suspended');
    await page.evaluate(()=>{
      rail.update(15,1,true,1,'en');
      rail.update(16,1,true,1,'en');
      rail.reset();
      rail.update(18,4,true,4,'zh-HK');
    });
    await page.waitForFunction(()=>context.state==='running');
    assert.deepEqual(await page.evaluate(()=>clips),[2.5,17.5,10]);
    await page.evaluate(()=>{rail.effects(false);rail.update(22,1,true,3,'en')});
    assert.deepEqual(await page.evaluate(()=>clips),[2.5,17.5,10]);
    await page.evaluate(()=>rail.close());
    await page.waitForFunction(()=>context.state==='closed');
    console.log('Decoded station calls, pause, resume, reset and close passed');
  }finally{await browser.close()}
})();
