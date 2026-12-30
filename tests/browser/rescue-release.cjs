'use strict';
// Exercise the actual release artifacts with the existing native map test harness.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');

module.exports = async function rescueRelease(t, d, origin, profile, {
  ROOT, CLASSROOM, STANDALONE, classroomMap, sha, until, ev, navigate, dimensions, tap
}) {
  const bytes = fs.readFileSync(path.join(ROOT,'dist',CLASSROOM));
  const offline = path.join(profile,'Classroom test');
  const lesson = 'simulations/mountain-rescue/';
  const files = ['index.html','simulations/index.html','simulations/pages.js','simulations/pages.css',
    'study-data.js','simulations/covers/lion-rock.svg','Mountain-Rescue-Map.html',
    'simulations/landing.css','simulations/covers/dispatch.webp','simulations/covers/light-show.webp',
    'simulations/covers/air-taxi.webp','simulations/covers/explorer.webp',
    ...fs.readdirSync(path.join(ROOT,'dist',lesson)).map(name=>lesson+name)];
  for (const name of files) {
    const file = path.join(offline,name);
    const data = classroomMap(bytes,name);
    fs.mkdirSync(path.dirname(file),{recursive:true});
    fs.writeFileSync(file,data);
    if (name==='Mountain-Rescue-Map.html') {
      assert.equal(sha(data),sha(fs.readFileSync(path.join(ROOT,'dist',STANDALONE))));
    } else if (name.startsWith(lesson)) {
      const web = fs.readFileSync(path.join(ROOT,'dist',name),'utf8');
      assert.equal(data.toString(),web.replace('../../index.html?place=', '../../Mountain-Rescue-Map.html?place='));
    }
  }
  const find = (selector,ms=18000)=>until(()=>ev(d,
    `!!document.querySelector(${JSON.stringify(selector)})?.getClientRects().length`).catch(()=>false), 'Missing '+selector,ms);
  const action = name=>'[data-act="'+name+'"]';
  const cmd = name=>'[data-do="'+name+'"]';
  const press = async selector=>{
    try {
      await until(()=>ev(d,`location.protocol==='chrome-error:' || !!document.querySelector(${JSON.stringify(selector)})?.getClientRects().length`).catch(()=>false),'Missing '+selector,26000);
      assert.notEqual(await ev(d,'location.protocol'),'chrome-error:',selector);
      await tap(d,selector);
    } catch(e) {
      t.diagnostic('Failed control '+selector);
      t.diagnostic(d.c.requests.filter(v=>v.startsWith('file:')).slice(-6).map(v=>v.split('/').slice(-3).join('/')).join(' '));
      t.diagnostic(await ev(d,"JSON.stringify([location.href,document.readyState,innerWidth,document.body.innerText.slice(0,300),window.__blueTouch])"));
      throw e;
    }
  };
  const fit = async name=>{
    const state=await ev(d,`({page:document.documentElement.scrollWidth,screen:innerWidth,
      clipped:[...document.querySelectorAll('.try-shift button, .try-invite button')].filter(b=>b.scrollWidth>b.clientWidth+1).map(b=>b.innerText)})`);
    assert.ok(state.page<=state.screen+1,name+' '+JSON.stringify(state));
    assert.deepEqual(state.clipped,[],name);
  };
  const waitForMap = async ()=>{
    await ev(d,"document.querySelector('#lesson-map').scrollIntoView({block:'center'})");
    const context=await until(async()=>{
      const {frameTree}=await d.send('Page.getFrameTree');
      const frame=frameTree.childFrames?.find(v=>v.frame.url.includes('lessonMap=1'))?.frame;
      const ctx=frame && d.c.contexts.get(frame.id);
      if(!ctx)return false;
      const ready=await ev(d,"!!document.querySelector('#rescue-overlay[data-view] g[transform]')",ctx).catch(()=>false);
      return ready && ctx;
    },'The embedded map did not display the rescue marker',90000);
    for(const view of ['2d','3d']){
      await ev(d,`document.getElementById('view-${view}').click()`,context);
      await until(()=>ev(d,`document.querySelector('#rescue-overlay')?.dataset.view==='${view}'`,context),'Missing '+view+' marker',40000);
    }
  };
  const web=origin+'/dist/'+lesson;
  const file=pathToFileURL(path.join(offline,lesson)+path.sep).href;
  await dimensions(d,1180);
  await navigate(d,web+'index.html?lang=en');
  await find(action('practice'));
  await fit('desktop');
  await ev(d,"document.querySelector('[data-act=practice]').click()");
  await find(action('pick-ground'));
  await fit('desktop practice');
  t.diagnostic('Desktop lesson and first decision loaded');
  await dimensions(d,320);
  await navigate(d,web+'index.html?lang=zh-HK');
  await find(action('practice'));
  await until(()=>ev(d,"document.documentElement.lang==='zh-HK'"),'Traditional Chinese');
  await press(action('plan-ground'));
  await press(action('practice'));
  await press(action('pick-mixed'));
  await fit('320 decision');
  await press(action('recover-air'));
  await find('.try-meter');
  assert.match(await ev(d,"document.querySelector('.try-sum').textContent"),/20/);
  await fit('320 result');
  await press(action('leave'));
  await find('[data-act="plan-ground"][aria-pressed="true"]');
  t.diagnostic('320px touch, Traditional Chinese, aircraft 20 min, saved plan restored');
  await navigate(d,'about:blank');
  await until(()=>ev(d,"location.href==='about:blank'").catch(()=>false),'Leave hosted page');
  await d.send('Network.setCacheDisabled',{cacheDisabled:true});
  await d.send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  const index=d.c.requests.length;
  await dimensions(d,390);
  await navigate(d,pathToFileURL(path.join(offline,'index.html')).href);
  await until(()=>ev(d,"document.readyState==='complete' && document.body.classList.contains('landing')").catch(()=>false),'Classroom menu');
  await fit('390 menu');
  await until(()=>ev(d,"document.querySelector('.landing a[href*=\"mountain-rescue/index.html\"]')?.href.includes('lang=')"),'Classroom menu script');
  const card='a.launch-card[href*="mountain-rescue/index.html"]';
  assert.ok(fs.existsSync(path.join(offline,lesson,'index.html')));
  await until(()=>ev(d,"[...document.images].every(i=>i.complete)"),'Menu images');
  await press(card);
  await press(action('practice'));
  await press(action('pick-ground'));
  await press(action('recover-ground'));
  await find('.try-meter');
  assert.match(await ev(d,"document.querySelector('.try-sum').textContent"),/40/);
  await press(action('carry'));
  await find('#exercise');
  assert.deepEqual(await ev(d,"[document.getElementById('exercise').value,document.getElementById('outlook').value]"),['pair','chance']);
  await press(action('start'));
  await find('.live');
  t.diagnostic('Offline menu and practice complete, checking initial map');
  await press(action('map'));
  await waitForMap();
  await press(action('calls'));
  await press(action('next'));
  await press(action('send-ground'));
  await press(action('next'));
  await fit('390 shift');
  t.diagnostic('390px offline menu, ground 40 min, roster carry, both map views, manual recovery');
  await navigate(d,file+'year.html?lang=zh-CN&year=1');
  await find(cmd('commit'));
  assert.equal(await ev(d,'document.documentElement.lang'),'zh-CN');
  await press(cmd('preset-rotor'));
  await press(cmd('commit'));
  await press(cmd('report'));
  await press(cmd('replay'));
  await press(cmd('preset-network'));
  await press(cmd('commit'));
  await press(cmd('report'));
  await find('.contrast');
  await fit('390 annual replay');
  t.diagnostic('Simplified Chinese annual replay with a second plan');
  await navigate(d,file+'days.html?lang=en&mission=local');
  await press(cmd('localSend-2'));
  await find('.decision-stop',45000);
  assert.match(await ev(d,"document.querySelector('.decision-stop p').textContent"),/64 min/);
  await press(cmd('restartLocal'));
  await press(cmd('localBook-0'));
  await find('.decision-stop',45000);
  assert.match(await ev(d,"document.querySelector('.decision-stop p').textContent"),/45 min/);
  await fit('390 same-call replay');
  await press(cmd('finish'));
  await find('.score');
  await fit('390 report');
  // Exercise the same local-file download and re-import paths as a class with no network.
  // Capture the object URLs instead of leaving test reports in the user's Downloads folder.
  const evidence=await ev(d,`(async()=>{
    const one=selector=>document.querySelector(selector);
    const press=name=>one('[data-class="'+name+'"]').click();
    const change=(selector,value)=>{
      const el=one(selector);el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));
    };
    const capture=[],original=HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click=function(){
      if(!this.download)return original.call(this);
      capture.push([this.download,fetch(this.href).then(r=>r.text())]);
    };
    try{
      press('assess');
      const fit=()=>one('dialog').scrollWidth<=one('dialog').clientWidth+1;
      const quizFit=fit();
      for(const [i,n] of [6,2,1].entries())change('#answer-'+i,String(n));
      press('mark');
      change('#class-code','TEAM7');
      change('#class-note','Used 100 credits, waited 3 min. <b>Evidence</b>');
      press('handIn');press('readReport');press('close');
      press('save');press('download');press('close');
      const [json,html,save]=await Promise.all(capture.map(x=>x[1]));
      const file=(id,name,content)=>{
        const el=one('#class-'+id),dt=new DataTransfer();
        dt.items.add(new File([content],name,{type:'application/json'}));
        el.files=dt.files;el.dispatchEvent(new Event('change',{bubbles:true}));
      };
      press('teacher');
      file('import','team.json',json);
      window.classTest={file,save,json};
      const doc=new DOMParser().parseFromString(html,'text/html');
      return {quizFit,mark:JSON.parse(json).mark,files:capture.map(x=>x[0]),safe:!doc.querySelector('script')&&
        doc.querySelector('.note').textContent.includes('<b>Evidence</b>')};
    }finally{HTMLAnchorElement.prototype.click=original}
  })()`);
  assert.deepEqual(evidence,{quizFit:true,mark:3,files:['Rescue-days-TEAM7.json','Rescue-days-TEAM7.html','Rescue-days-save.json'],safe:true});
  await find('.class-table');
  assert.ok(await ev(d,`document.querySelector('.class-table').innerText.includes('TEAM7')&&
    document.querySelector('dialog').scrollWidth<=document.querySelector('dialog').clientWidth+1`));
  await ev(d,`document.querySelector('[data-class=close]').click();
    document.querySelector('[data-do=retryMission]').click();
    document.querySelector('[data-class=save]').click();
    window.classTest.file('restore','save.json',window.classTest.save);true`);
  await find('[data-class=assess]');
  await ev(d,"document.querySelector('[data-class=assess]').click();true");
  assert.deepEqual(await ev(d,"[document.querySelector('.class-mark b').textContent,document.querySelector('#class-code').value]"),['3 / 3','TEAM7']);
  t.diagnostic('Disconnected assessment, original mark, report and save file exports, teacher import and file resume passed');
  assert.deepEqual(d.c.requests.slice(index).filter(url=>/^https?:/i.test(url)),[]);
  t.diagnostic('Offline mission 4, 64 vs 45 min, report and zero HTTP requests');

  // Use the same disconnected profile to check the fare desk in the delivered ZIP.
  const taxi = 'simulations/harbour-air-taxi/';
  const folder = path.join(offline,taxi);
  fs.mkdirSync(folder,{recursive:true});
  for (const name of ['index.html','market.css','airport-map.css','market.js','market-copy.js',
    'airport-region.js','airport-map.js','fare-shift.js','flight-window.js','pricing.js']) {
    fs.writeFileSync(path.join(folder,name),classroomMap(bytes,taxi+name));
  }
  await dimensions(d,1180);
  await d.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
  await navigate(d,pathToFileURL(path.join(folder,'index.html')).href+'?lang=en');
  await find('#pricing-low');
  await ev(d,"document.querySelector('#pricing-low').click()");
  const caption = part => ev(d,"document.querySelector('.flight-caption "+part+"').textContent");
  await until(async()=> (await caption('strong'))==='Crossing the estuary to Shenzhen','Offline outbound flight',16000);
  const paid = Number((await caption('span'))[0]);
  assert.ok(paid===1 || paid===2);
  assert.ok(await ev(d,"document.querySelector('.flight-window canvas').offsetWidth > 0"));
  await until(async()=> (await caption('strong'))==='Crossing the estuary to Hong Kong','Offline return flight',20000);
  assert.equal(await caption('span'),'0 / 2 seats occupied');
  const result = id => ev(d,"document.getElementById('"+id+"').textContent");
  assert.equal(await result('flight-seats'),paid+' / 2');
  const profit = paid===2 ? 'HK$100' : '−HK$700';
  assert.equal(await result('pricing-profit'),profit);
  await until(()=>ev(d,"document.querySelector('.flight-window').hidden"),'Return to Hong Kong',12000);
  assert.equal(await result('shift-total'),profit);
  assert.deepEqual(d.c.requests.slice(index).filter(url=>/^https?:/i.test(url)),[]);
  t.diagnostic('Disconnected air taxi: '+paid+' paid outbound, empty return, '+profit+' credited once');
};
