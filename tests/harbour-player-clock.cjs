const test = require('node:test');
const assert = require('node:assert/strict');
// Load the packaged overlay with the same adjacent modules as the classroom build.
const fs = require('node:fs');
const path = require('node:path');
const base = require.resolve('../dist/simulations/harbour-light-show/performance.js');
const overlay = path.join(__dirname,'../tools/sync/assets/simulations/harbour-light-show/performance.js');
const lesson = {exports:{}};
require('node:vm').runInNewContext(fs.readFileSync(overlay,'utf8'), {
  module:lesson, require:require('node:module').createRequire(base)
});
const {frameIndex} = lesson.exports;
test('booking review sums chosen forecasts and distinguishes gains, misses and ties', () => {
  for (const [lang,above,below,tied] of [['en','above','below','matched'],['zh-HK','高','低','相同'],['zh-CN','高','低','相同']]) {
    for (const gap of [-12000,0,12000]) {
      const records = ['run','delay','cancel'].map((action,i)=>({
        action, expected:{run:1700,delay:1100,cancel:-2000},
        result:{net:[5000,-2200+gap,-2000][i]}, reason:'<private>'
      }));
      const result = lesson.exports.bookingReview(records,lang);
      assert.equal(result.actual,800+gap);
      assert.equal(result.expected,800);
      assert.ok(result.difference.includes(gap===0?tied:gap>0?above:below));
      assert.ok(!result.difference.includes('<private>'));
    }
  }
});
test('refresh jitter and low frame rates keep the original programme length', () => {
  const {elapsedShowTime} = lesson.exports;
  for (const rate of [2, 4, 15, 30, 60, 120]) {
    let previous = null, time = 0;
    for (let i=0; i<=31*rate; i++) {
      const now = 2000 + Math.round(i*1000/rate);
      time += elapsedShowTime(previous, now);
      previous = now;
    }
    assert.ok(Math.abs(time-31)<1e-9);
  }
});
test('a long graphics stall cannot skip a formation or build up a catch-up jump', () => {
  const {elapsedShowTime} = lesson.exports;
  assert.equal(elapsedShowTime(null,30000),0);
  assert.equal(elapsedShowTime(30000,47000),.5);
  assert.equal(elapsedShowTime(47000,47016),.016);
  assert.equal(elapsedShowTime(47016,47015),0);
});
const {formationStops, decide, nights, phase} = lesson.exports;
const cases = require('../dist/simulations/harbour-light-show/festival.js');
for (const code of cases.codes) {
  test('nightly review keeps the original forecast and weather for '+code, () => {
    const series = cases.create(code,3,()=>.35);
    for (const action of ['run','delay','cancel']) {
      const forecast = cases.outlook(series);
      const record = cases.book(series,forecast,action,'<private>',decide,()=>.55);
      const snapshot = JSON.stringify(series);
      for (const lang of ['en','zh-HK','zh-CN']) {
        const {rows,summary,table} = lesson.exports.nightReview(record,lang);
        assert.equal(rows.length,3);
        assert.equal(rows.find(r=>r.key===action).net,record.result.net);
        assert.doesNotMatch(table+summary,/undefined|NaN|<private>/);
        assert.match(table,/HK\$1,200/);
        if (action==='cancel') assert.doesNotMatch(table,/×/);
        else assert.match(table,action==='run' ? /× [\d.]+% − HK\$7,000/ : /× [\d.]+% − HK\$8,200/);
        assert.equal((table.match(/class="chosen"/g)||[]).length,1);
        for (const row of rows) {
          assert.equal(row.expected,record.expected[row.key]);
          if (row.key==='cancel') {
            assert.equal(row.net,-2000);
            assert.equal(row.odds,null);
          } else {
            const fee = record.possible[row.key]==='completed' ? 12000 : 0;
            assert.equal(row.net,fee-(row.key==='delay'?8200:7000));
            assert.equal(row.odds,cases.percentages(forecast.slots[row.key])[0]);
          }
        }
      }
      assert.equal(JSON.stringify(series),snapshot);
    }
  });
}
for (const festival of ['practice','christmasday','newyear','lunar_new_year_1st']) {
  test('formation navigation follows each ' + festival + ' programme', () => {
    for (const program of [0,1,2]) {
      const result = {...decide('delay',nights[0]),festival,program};
      const stops = formationStops(result);
      assert.equal(stops.length,5);
      const holds = [[3.5,5.5],[8,10.5],[13,16],[18.5,21],[24,28]];
      stops.forEach(({form,seconds},i)=>{
        assert.ok(seconds > holds[i][0] && seconds < holds[i][1]);
        assert.equal(phase(result,seconds),form);
        assert.ok(Number.isInteger(seconds*10));
      });
    }
  });
}
test('only flown formations can be revisited', () => {
  const recall = formationStops(decide('run',nights[1]));
  assert.equal(recall.length,1);
  assert.equal(recall[0].form,'wave');
  assert.ok(recall[0].seconds < 5);
  for (const result of [null,decide('run',nights[2]),decide('cancel',nights[0])])
    assert.equal(formationStops(result).length,0);
});
for (const hz of [24,30,60,75,90,120,144]) {
  test('show clock at '+hz+' Hz', () => {
    const frames = new Set();
    let previous = -1, legacy = -Infinity, sent = 0;
    for(let i=0;i<hz*31;i++) {
      const ms = Math.round(i*10000/hz)/10;
      if(ms-legacy >= 1000/30){sent++; legacy=ms;}
      const index = frameIndex(ms/1000);
      assert.ok(index >= previous && index - previous <= Math.ceil(30/hz)+1);
      frames.add(index);
      previous=index;
    }
    console.log(hz, sent, frames.size);
    assert.equal(frames.size, Math.min(30,hz)*31);
  });
}

test('moving silhouettes remain distinct and settle without jumps', () => {
  // Two-dimensional visual overlap only, measured in stage-height units.
  let closePairs = 0;
  for (const festival of ['practice','christmasday','newyear','lunar_new_year_1st']) {
    for (let program=0; program<3; program++) {
      const result = {...decide('run',nights[0]),festival,program,slot:{wind:0,visibility:8}};
      const at = t => lesson.exports.mapFrame(result,t,nights[0],1).lights;
      for (const [start,end] of [[5.5,8],[10.5,13],[16,18.5],[21,24]]) {
        for (const t of [start,end]) {
          const before = at(t-.001), after = at(t+.001);
          before.forEach(([x,y],i) => assert.ok(Math.hypot(x-after[i][0],y-after[i][1]) < .0001));
        }
        for (let k=1;k<10;k++) {
          const points = at(start+k*(end-start)/10);
          assert.equal(points.length,80);
          points.forEach(([x,y],i)=>{
            assert.ok(Math.abs(x)<.36 && y<-.13 && y>-.71);
            for (let j=0;j<i;j++) {
              if ((x-points[j][0])**2+(y-points[j][1])**2 < .01**2) closePairs++;
            }
          });
        }
      }
    }
  }
  // Independent curved paths produced 1,250 close pairs across these frames.
  assert.ok(closePairs < 950, String(closePairs));
});

test('launch, landing and airborne lamps stay clear of overlaid controls', () => {
  const {drawDiagram,mapFrame} = lesson.exports;
  for (const [width,height,visible] of [[1425,598,.813],[960,440,.63],[740,360,.48],[360,740,.70]]) {
    let lamps = 0;
    const ctx = {
      createLinearGradient:()=>({addColorStop(){}}), fillRect(){},beginPath(){},fill(){},
      arc(x,y,r) {
        if (this.globalAlpha < .5) return;
        lamps++;
        assert.ok(x>r && x<width-r && y>r && y+r<height*visible);
      }
    };
    const canvas = {width,height,getContext:()=>ctx};
    const result = decide('run',nights[0]);
    for (let tick=0;tick<=310;tick++) drawDiagram(canvas,mapFrame(result,tick/10,nights[0],1),visible);
    assert.equal(lamps,311*80);
  }
});

test('lightweight playback preserves proportions and all lamps across aspect ratios', () => {
  const {drawDiagram,mapFrame} = lesson.exports;
  const show = decide('run',nights[0]);
  for (const [width,height] of [[1440,649],[640,480],[640,1440]]) {
    const lamps = [];
    const ctx = {
      createLinearGradient:()=>({addColorStop(){}}),
      fillRect(){},beginPath(){},fill(){},
      arc(x,y,r){if (this.globalAlpha === 1) lamps.push([x,y,r]);}
    };
    const canvas = {width,height,getContext:()=>ctx};
    for (const {seconds} of formationStops(show)) {
      lamps.length = 0;
      const frame = mapFrame(show,seconds,nights[0],1);
      drawDiagram(canvas,frame);
      assert.equal(lamps.length,80);
      lamps.forEach(([x,y,r],i)=>{
        assert.ok(x>r && x<width-r && y>r && y<height-r);
        const [u,v] = frame.lights[i], [a,b] = frame.lights[0];
        const dx = x-lamps[0][0], dy = y-lamps[0][1];
        assert.ok(Math.abs(dx*(v-b)-dy*(u-a)) < 1e-8);
      });
      const mid = lamps.reduce((sum,p)=>sum+p[1],0)/lamps.length;
      assert.ok(mid>height*.25 && mid<height*.65);
    }
    lamps.length = 0;
    drawDiagram(canvas,mapFrame(decide('cancel',nights[0]),0,nights[0],1));
    assert.equal(lamps.length,0);
  }
});

test('keyboard resume keeps focused controls visible until pointer use or focus leaves', () => {
  const source = fs.readFileSync(overlay,'utf8');
  const handlers = {};
  const control = {};
  const document = {
    activeElement: control,
    addEventListener(name,fn) { handlers[name] = fn; }
  };
  const player = {
    contains: target => target === control,
    addEventListener(name,fn) { handlers['player:'+name] = fn; }
  };
  let idle, timeout;
  const context = {
    document,player,playing:true,enlarged:false,idleTimer:null,
    setIdle(value) { idle = value; },
    clearTimeout() { timeout = null; },
    setTimeout(fn,ms) { assert.equal(ms,3000); timeout = fn; }
  };
  require('node:vm').runInNewContext(source.slice(source.indexOf('let keyboardNavigation'),
    source.indexOf('expertButton.onclick')),context);
  for (const key of ['Enter',' ','Tab']) {
    handlers.pointerdown();
    handlers['player:pointerdown']();
    timeout();
    assert.equal(idle,true);
    handlers.keydown({key,target:key==='Tab' ? document : control});
    assert.equal(idle,false);
    timeout();
    assert.equal(idle,false);
  }
  handlers['player:focusout']();
  document.activeElement = null;
  timeout();
  assert.equal(idle,true);
});

test('hidden player pauses, clears interrupted seeks and never resumes itself', () => {
  const source = fs.readFileSync(overlay,'utf8');
  const slice = (start,end) => source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)));
  const events = {};
  const listen = (type,fn) => { events[type] = fn; };
  const document = {hidden:false,addEventListener:listen};
  const field = {hasAttribute:name=>name==='data-scrub',isConnected:true,value:'31'};
  const session = {seconds:8.4,result:{end:31}};
  const cancelled = [];
  let renders = 0, finishes = 0;
  const ctx = {
    document,window:{addEventListener:listen},host:{addEventListener:listen},
    session,playing:true,frame:13,lastTick:300,
    cancelAnimationFrame:id=>cancelled.push(id),wake(){},paint(){},
    render(){ renders++; },finishSeek(){ finishes++; }
  };
  require('node:vm').runInNewContext([
    slice('function stop()','function reveal('),
    slice('let dragSeek = null','function finishSeek()'),
    slice("host.addEventListener('input'","host.addEventListener('change'"),
    slice("document.addEventListener('visibilitychange'","language.addEventListener('change'")
  ].join('\n'),ctx);
  document.hidden = true;
  events.visibilitychange();
  assert.deepEqual(cancelled,[13]);
  assert.equal(ctx.lastTick,null);
  assert.equal(session.seconds,8.4);
  document.hidden = false;
  events.visibilitychange();
  assert.equal(ctx.playing,false);
  assert.equal(renders,1);
  events.pointerdown({target:field,isPrimary:true,button:0,pointerId:5});
  events.input({target:field});
  events.pointerup({type:'pointerup',pointerId:6});
  assert.equal(finishes,0);
  document.hidden = true;
  events.visibilitychange();
  assert.equal(finishes,1);
  events.blur({type:'blur'});
  assert.equal(finishes,1);
  document.hidden = false;
  events.visibilitychange();
  field.value = '0';
  events.input({target:field});
  assert.equal(finishes,2);
  assert.equal(session.seconds,0);
});

test('2D sky draws once per frame and follows changing fog, controls and height', () => {
  const {drawDiagram,mapFrame} = lesson.exports;
  const gradients = [];
  let fills = 0;
  const ctx = {
    createLinearGradient() {
      const stops = [];
      gradients.push(stops);
      return {addColorStop(offset,colour){ stops.push([offset,colour]); }};
    },
    fillRect(){ fills++; },beginPath(){},arc(){},fill(){}
  };
  const canvas = {width:960,height:516,getContext:()=>ctx};
  const result = decide('run',nights[0]);
  for (let i=0;i<90;i++) drawDiagram(canvas,mapFrame(result,i/30,nights[0],1));
  assert.equal(fills,90);
  assert.equal(gradients.length,1);
  const fog = mapFrame(decide('run',nights[1]),4,nights[1],1);
  drawDiagram(canvas,fog);
  assert.notEqual(gradients[0][1][1],gradients[1][1][1]);
  drawDiagram(canvas,fog,.6);
  assert.notEqual(gradients[1][1][0],gradients[2][1][0]);
  canvas.height = 480;
  drawDiagram(canvas,fog,.6);
  assert.equal(gradients.length,4);
  assert.equal(fills,93);
});

test('halo sheet reuses colours without moving cores or caching a dense transition', () => {
  const {drawDiagram,mapFrame} = lesson.exports;
  const frame = mapFrame(decide('run',nights[0]),3,nights[0],1);
  const cores = [], tiles = [];
  let copies = 0;
  const path = {beginPath(){},fill(){}};
  const atlas = {...path,arc(x,y){ tiles.push([x,y]); },clearRect(){tiles.length=0;}};
  const sheet = {getContext:()=>atlas};
  const ctx = {
    ...path,createLinearGradient:()=>({addColorStop(){}}),fillRect(){},
    arc(x,y,r){if (this.globalAlpha === 1) cores.push([x,y,r,this.fillStyle]);},
    drawImage(image,x,y,w,h){
      assert.equal(image,sheet);
      assert.ok(x>=0 && y>=0 && x+w<=sheet.width && y+h<=sheet.height);
      copies++;
    }
  };
  const canvas = {width:960,height:516,getContext:()=>ctx,ownerDocument:{createElement:()=>sheet}};
  drawDiagram(canvas,frame);
  const reference = cores.splice(0);
  assert.equal(reference.length,80);
  for (let repeat=1;repeat<=2;repeat++) {
    drawDiagram(canvas,frame);
    assert.deepEqual(cores.splice(0),reference);
    assert.equal(copies,80*repeat);
    assert.equal(tiles.length,2*new Set(frame.colours).size);
  }
  drawDiagram(canvas,{...frame,colours:frame.lights.map((_,i)=>'#abcd'+i.toString(16).padStart(2,'0'))});
  assert.equal(copies,160);
  assert.equal(cores.length,80);
  drawDiagram(canvas,{...frame,fog:.5});
  assert.equal(copies,160);
});

test('camera failure restores lost player focus without stealing outside focus', () => {
  const source = fs.readFileSync(overlay,'utf8');
  let moved;
  const control = name => ({
    focus(){ moved = name; },
    getClientRects(){ return this.hidden ? [] : [{}]; }
  });
  const viewSelect = control('view'), retry = control('retry'), outside = control('outside');
  const camera = control('camera'), map = {...control('map'),style:{}};
  const document = {activeElement:null};
  const context = {
    player:{contains:el=>el && el!==outside && !el.removed,classList:{toggle(){}}},
    map,viewSelect,retry,document,display:'3d',cinemaMode:'map',
    $:()=>({}),setCinema(){},words(){},festivalWords(){},paint(){},
    renderView(){
      retry.hidden = context.display === '3d';
      viewSelect.hidden = !retry.hidden;
      camera.hidden = camera.removed = true;
    }
  };
  require('node:vm').runInNewContext(source.slice(source.indexOf('function setDisplay(mode)'),
    source.indexOf('function loadMap()')),context);
  for (const [focused,expected] of [[viewSelect,'retry'],[map,'retry'],[camera,'retry'],
    [control('slider'),undefined],[outside,undefined]]) {
    context.setDisplay('3d');
    camera.removed = false;
    document.activeElement = focused;
    moved = undefined;
    context.setDisplay('diagram');
    assert.equal(moved,expected);
  }
  document.activeElement = retry;
  context.setDisplay('3d');
  assert.equal(moved,'view');
});

test('forecast ties and hindsight differences stay separate across all decisions', () => {
  const series = cases.create(cases.codes[0],1,()=>.35);
  const forecast = cases.outlook(series);
  const expected = {run:200,delay:200,cancel:-2000};
  // A 60% run and 70% delay produce the same expected net.
  for (const [action,clear] of [['run',60],['delay',70]]) {
    forecast.slots[action] = {clear,mist:100-clear,wind:0};
  }
  for (const [weather,winner] of [[nights[0],'run'],[nights[1],'delay'],[nights[2],'cancel']]) {
    for (const action of ['run','delay','cancel']) {
      const result = decide(action,weather);
      const extra = decide(winner,weather).net-result.net;
      for (const [lang,chosen,highest] of [['en','Your choice','Highest'],['zh-HK','你的選擇','最高'],['zh-CN','你的选择','最高']]) {
        const {table} = lesson.exports.nightReview({forecast,expected,action,weather,result},lang);
        assert.doesNotMatch(table,/[?]|NaN|undefined/);
        assert.equal(table.split('<small>'+chosen+'</small>').length-1,1);
        assert.equal(table.split('<small>'+highest+'</small>').length-1,3);
        const explanation = table.split('</table>')[1].split('</p>')[0];
        if (extra) {
          assert.ok(explanation.includes(cases.labels[lang].actions[winner]));
          assert.ok(explanation.includes('HK$'+extra.toLocaleString('en-HK')));
        } else assert.doesNotMatch(explanation,/HK/);
      }
    }
  }
});

test('all booking lengths count only chosen decisions after repeated comparisons', () => {
  const options = ['run','delay','cancel'];
  const costs = {run:7000,delay:8200,cancel:2000};
  for (const code of cases.codes) {
    for (const length of [1,2,3]) {
      for (let path=0;path<3**length;path++) {
        const series = cases.create(code,length,()=>.42);
        let expected = 0, actual = 0;
        for (let day=0;day<length;day++) {
          const forecast = cases.outlook(series);
          const action = options[Math.floor(path/3**day)%3];
          const odds = forecast.slots[action]?.clear ?? 0;
          expected += Math.round(12000*odds/100-costs[action]);
          const record = cases.book(series,forecast,action,'',decide,()=>[.02,.51,.98][day]);
          const slot = record.weather[action];
          actual += (slot && slot.wind<30 && slot.visibility>=2 ? 12000 : 0)-costs[action];
          const snapshot = JSON.stringify(series);
          for (const lang of ['en','zh-HK','zh-CN']) {
            const {rows} = lesson.exports.nightReview(record,lang);
            assert.equal(rows.find(row=>row.key===action).net,record.result.net);
            const review = lesson.exports.bookingReview(series.records,lang);
            assert.equal(review.expected,expected);
            assert.equal(review.actual,actual);
          }
          assert.equal(JSON.stringify(series),snapshot);
        }
      }
    }
  }
});

test('header toggles detail and both pressed states independently of map controls', () => {
  const buttons = {};
  const comparison = {open:false};
  const doc = {documentElement:{dataset:{}}, getElementById:id=>buttons[id],
    querySelector:key=>key==='.outcome-details' ? comparison : null};
  lesson.exports.bindDetail(doc);
  assert.equal(doc.documentElement.dataset.detail,undefined);
  for (const id of ['detail-simple','detail-expert','show-expert']) {
    buttons[id] = {
      addEventListener(event,fn){this[event]=fn;},
      setAttribute(name,value){this[name]=value;}
    };
  }
  lesson.exports.bindDetail(doc);
  for (const mode of ['simple','expert','expert','simple']) {
    if (mode !== 'simple' || doc.documentElement.dataset.detail === 'expert') buttons['detail-'+mode].click();
    assert.equal(doc.documentElement.dataset.detail,mode);
    if (mode === 'expert') assert.equal(comparison.open,true);
    for (const key of ['simple','expert']) {
      assert.equal(buttons['detail-'+key]['aria-pressed'],String(key===mode));
    }
  }
  assert.equal(buttons['show-expert'].click,undefined);
});
test('payment, revenue and booking balance stay unchanged by replay',()=>{
  const {cashFlow,decide}=lesson.exports;
  const records=[];
  let total=0;
  for(const [action,wind,visibility,paid,earned] of [
    ['run',12,6,-7000,12000],['delay',12,6,-8200,12000],['cancel',12,6,-2000,0],
    ['delay',31,6,-8200,0],['run',12,1,-7000,0]
  ]){
    const result=decide(action,{[action]:{wind,visibility}});
    records.push({result});
    for(let i=0;i<2;i++) assert.deepEqual({...cashFlow(result,records)},
      {paid,earned,before:total,after:total+paid+earned});
    total+=paid+earned;
    assert.equal(cashFlow(result).after,result.net);
  }
});
