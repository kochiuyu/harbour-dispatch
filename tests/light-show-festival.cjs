const {test}=require('node:test');
const assert=require('node:assert/strict');
const festival=require('../dist/simulations/harbour-light-show/festival.js');
const {decide,pose,count,phase,mapFrame}=require('../dist/simulations/harbour-light-show/performance.js');
const codes=['christmasday','newyear','lunar_new_year_1st'];

function booking(code,year,orderSeed=.99){
  const draws=[orderSeed,orderSeed,(year-1991+.5)/30,.1,.7];
  return festival.create(code,3,()=>draws.shift());
}

test('HKO paired rain dates update the next outlook, including rare groups',()=>{
  for(const [i,code] of codes.entries()){
    const s=booking(code,1992), outlook=festival.outlook(s);
    assert.equal(outlook.sample,30);
    assert.equal(outlook.rainy,[3,1,12][i]);
    const record=festival.book(s,outlook,'cancel','sample evidence',decide,()=>0);
    assert.equal(record.result.net,-2000);
    assert.throws(()=>festival.book(s,outlook,'run','',decide),/settled/);
    const next=festival.outlook(s);
    assert.equal(next.sample,record.wet?outlook.rainy:30-outlook.rainy);
    if(code==='newyear')assert.deepEqual([next.rainy,next.sample],[1,1]);
  }
});

test('published odds agree with exact model draws across the entire historical sample',()=>{
  for(const code of codes){
    const reference=festival.outlook(booking(code,1991));
    const counts={run:[0,0,0],delay:[0,0,0]};
    for(let year=1991;year<=2020;year++){
      for(let n=0;n<100;n++){
        const s=booking(code,year);
        const record=festival.book(s,reference,'run','',decide,()=>(n+.5)/100);
        for(const slot of ['run','delay']){
          const outcome=decide(slot,record.weather).status;
          counts[slot][['completed','recalled','grounded'].indexOf(outcome)]++;
        }
      }
    }
    for(const slot of ['run','delay']){
      const p=reference.slots[slot];
      ['clear','mist','wind'].forEach((key,i)=>assert.ok(Math.abs(p[key]-counts[slot][i]/30)<1e-8));
      assert.equal(festival.percentages(p).reduce((x,y)=>x+y),100);
    }
  }
});

test('the decision desk shows both slot forecasts and all three costs before a booking is made',()=>{
  const series=booking('christmasday',1992), outlook=festival.outlook(series);
  const session={outlook,reason:''};
  for(const t of Object.values(festival.labels)){
    const html=festival.desk(series,session,t,{prices:''},n=>'HK$'+n,'');
    const upfront=html.slice(0,html.indexOf('<details'));
    const values=[...upfront.matchAll(/<strong>(\d+)%<\/strong>/g)].map(m=>Number(m[1]));
    assert.deepEqual(values,['run','delay'].flatMap(slot=>festival.percentages(outlook.slots[slot])));
    const actions=[...upfront.matchAll(/<button[^>]*data-decision="(\w+)"[^>]*>([\s\S]*?)<\/button>/g)];
    assert.deepEqual(actions.map(a=>a[1]),['run','delay','cancel']);
    for(const [,action,button] of actions) {
      const cost=-decide(action,{run:{wind:36,visibility:5},delay:{wind:36,visibility:5}}).net;
      assert.ok(button.includes(t.costNote('HK$'+cost)));
    }
  }
  assert.equal(series.records.length,0);
});

test('one to three decisions settle once and festival finales retain all lamp identities',()=>{
  const poses=[];
  for(const [i,code] of codes.entries()){
    const length=i+1,s=festival.create(code,length,()=>.99);
    for(let day=0;day<length;day++){
      const f=festival.outlook(s);
      const r=festival.book(s,f,'run','<look>',decide,()=>0);
      assert.equal(r.result.status,'completed');
      assert.equal(r.result.festival,code);
      assert.equal(r.result.net,5000);
      const expected=Math.round(f.slots.run.clear*120-7000);
      assert.equal(r.expected.run,expected);
      assert.equal(r.expected.cancel,-2000);
      assert.equal(s.records.length,day+1);
    }
    assert.throws(()=>festival.outlook(s),/complete/);
    const result=s.records[0].result;
    const finale=Array.from({length:count},(_,j)=>pose(j,25,result));
    assert.equal(new Set(finale.map(p=>p.join(','))).size,80);
    assert.ok(finale.every(([x,y])=>Number.isFinite(x)&&y<0));
    poses.push(JSON.stringify(finale));
  }
  assert.equal(new Set(poses).size,3);
});

test('each booking draws three distinct shows and each night replays the same five formations',()=>{
  const themed={christmasday:['snowflake','tree'],newyear:['clock','burst'],lunar_new_year_1st:['fan','lantern']};
  for(const code of codes) {
    const series=booking(code,2008);
    const programs=new Set();
    for(let day=0;day<3;day++) {
      const {result,weather}=festival.book(series,festival.outlook(series),day===1?'delay':'run','',decide,()=>0);
      const times=[4,9,14,20,25];
      const forms=times.map(t=>phase(result,t));
      assert.deepEqual([forms[0],forms[2],forms[4]],['wave',...themed[code]]);
      assert.equal(new Set(forms).size,5);
      programs.add(forms.join('/'));
      const frames=times.map(t=>mapFrame(result,t,weather,2,code));
      for (const [i,t] of times.entries()) {
        assert.deepEqual(mapFrame(result,t,weather,1,code).lights,frames[i].lights);
        assert.equal(new Set(frames[i].lights.map(point=>point.join(','))).size,count);
      }
      for(let t=0;t<=result.end;t+=.25) {
        assert.ok(mapFrame(result,t,weather,2,code).lights.every(point=>point.every(n=>Number.isFinite(n)&&Math.abs(n)<1)));
      }
    }
    assert.equal(programs.size,3);
  }
  const a=festival.create('christmasday',3,()=>0);
  const b=festival.create('christmasday',3,()=>.99);
  assert.notDeepEqual(a.programs,b.programs);
});

test('each formation moves in still air and seeking restores each lamp and colour',()=>{
  const forecast = {run:{wind:0,visibility:8}};
  for (const code of [...codes,'practice']) {
    for (const program of [0,1,2]) {
      const result = {...decide('run',forecast),festival:code,program};
      const frame = (t,shore=2) => mapFrame(result,t,forecast,shore,code);
      for (const [begin,end] of [[3.5,5.5],[8,10.5],[13,16],[18.5,21],[24,28]]) {
        const early = frame(begin+.2), late = frame(end-.4);
        assert.ok(early.lights.some(([x,y],i)=>Math.hypot(x-late.lights[i][0],y-late.lights[i][1])>.015),
          `${code} ${phase(result,begin)} should move`);
        assert.equal(late.colours.length,count);
        assert.ok(new Set(late.colours).size>1);
        assert.deepEqual(frame(begin+.2,1),{...early,shore:1});
        for (const t of [begin,end]) {
          const before = frame(t-.001), after = frame(t+.001);
          assert.ok(before.lights.every(([x,y],i)=>Math.hypot(x-after.lights[i][0],y-after.lights[i][1])<.001),
            `${code} programme ${program} jumped at ${t}s`);
        }
      }
      assert.deepEqual(frame(31),frame(0));
    }
  }
});

test('the folding fan and firework open out while the lantern rises',()=>{
  const forecast = {run:{wind:0,visibility:8}};
  function positions(festival,time) {
    return mapFrame({...decide('run',forecast),festival},time,forecast,2).lights;
  }
  const width = points => Math.max(...points.map(p=>p[0])) - Math.min(...points.map(p=>p[0]));
  const averageY = points => points.reduce((total,p)=>total+p[1],0)/count;
  const lunar = 'lunar_new_year_1st';
  assert.ok(width(positions(lunar,16)) > 2*width(positions(lunar,13)));
  assert.ok(averageY(positions(lunar,28)) < averageY(positions(lunar,24))-.05);
  assert.ok(width(positions('newyear',27)) > 3*width(positions('newyear',24)));
});
