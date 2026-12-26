const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'../dist/simulations/mountain-rescue');
const load=name=>require(path.join(root,name));
const Y=load('year-model.js'),D=load('days-model.js');
const regions=Y.geography(load('regions.js'),require('../dist/study-data.js'));
const base=Y.preset('rotor'),winter=D.draw(1,'winter');
const setup=(scenario=winter)=>D.create(base,regions,scenario);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b);
const metrics=r=>[r.paid,r.total,r.onTime,r.unmet,r.longest,r.coverage];

test('season and case fix arrivals, eight regions, one unexpected surge and weather before staffing',()=>{
  for(const n of [1,12,117,9999])for(const [i,season] of D.seasons.entries()){
    const draw=D.draw(n,season);
    assert.deepEqual(draw,D.draw(n,season));
    assert.equal(draw.calls.length,[10,11,13,12][i]);
    assert.equal(draw.calls.filter(c=>c.surge).length,1);
    assert.equal(draw.forecast.reduce((v,d)=>v+d.base,0)+1,draw.calls.length);
    assert.equal(new Set(draw.calls.map(c=>c.id)).size,draw.calls.length);
    assert.equal(new Set(draw.calls.map(c=>c.region)).size,8);
    assert.ok(draw.calls.every((c,j)=>Object.isFrozen(c)&&(!j||c.at>draw.calls[j-1].at)));
    assert.ok(Object.isFrozen(draw.windows));
    assert.equal(draw.windows.length,9);
    assert.deepEqual([...new Set(draw.windows.map(w=>w.level))].sort(),season==='autumn'?[1,2]:[0,1,2]);
    assert.ok(draw.calls.every(c=>/^[123][ABCDE]$/.test(c.id)));
  }
  assert.notDeepEqual(D.draw(2,'winter'),winter);
  assert.throws(()=>D.draw(1,'unknown'));
  assert.throws(()=>D.draw(10000,'spring'));
});

test('budget paid once and no extra spending in the live roster',()=>{
  const s=setup();
  assert.throws(()=>D.create({...base,command:1},regions,winter));
  assert.throws(()=>D.create({...base,ground:[]},regions,winter));
  assert.throws(()=>D.create({...base,scout:[8]},regions,winter));
  assert.throws(()=>D.report(s));
  assert.throws(()=>D.advance(s,271));
  assert.throws(()=>D.advance(s,-1));
  assert.throws(()=>D.advance(s,2.5));
  const basic=D.create({ground:[0],scout:[1],heli:0,evtol:0,command:0},regions,winter);
  D.advance(basic,D.end);
  const r=D.report(basic);
  assert.deepEqual([r.paid,r.standby,r.spent,r.unmet,r.locate,r.elapsed,r.perCase],[30,30,0,r.total,null,null,null]);
  assert.equal(r.longest,D.end);
  assert.equal(D.decision(basic),-1);
  assert.throws(()=>D.assign(basic,0,1));
});

test('manual search, queue and recovery allow holding a fast unit for a later call',()=>{
  const a=setup(),b=setup();
  assert.deepEqual(D.choices(a,0).map(x=>[x.unit,x.length]),[[3,13],[2,19]]);
  assert.equal(D.decision(a),0);
  assert.throws(()=>D.assign(a,0,4));
  assert.throws(()=>D.assign(a,1,2));
  D.assign(a,0,3);
  assert.throws(()=>D.assign(a,0,2));
  assert.throws(()=>D.service(a,3));
  D.advance(a,4);
  assert.throws(()=>D.assign(a,1,3));
  D.assign(a,1,2);
  D.advance(a,5);
  assert.equal(D.choices(a,2).length,0);
  assert.equal(D.next(a),13);
  D.advance(a,13);
  assert.deepEqual(D.choices(a,0).map(x=>x.finish),[27,46,58]);
  D.assign(a,0,1);
  D.assign(a,2,3);
  assert.equal(D.queue(a.calls[2],13),8);
  D.advance(a,D.end,true);D.advance(b,D.end,true);
  const x=D.report(a),y=D.report(b);
  assert.deepEqual([x.calls[0].elapsed,x.calls[2].elapsed],[46,35]);
  assert.deepEqual([y.calls[0].elapsed,y.calls[2].elapsed],[27,54]);
  assert.equal(x.manual,4);
  assert.deepEqual(x.scenario,y.scenario);
  assert.equal(winter.calls[0].search,undefined);
});

test('handover preserves busy units, a pending rescue and weather across the day boundary',()=>{
  const s=setup();
  D.advance(s,45,true);
  assert.deepEqual(D.handover(s,45),{t:45,carried:2,working:2,down:0});
  D.advance(s,90,true);
  assert.deepEqual(D.handover(s,90),{t:90,carried:1,working:1,down:0});
  assert.equal(s.calls[3].search.end,93);
  assert.equal(s.calls[3].at,74);
  assert.deepEqual(D.choices(s,4).map(o=>o.unit),[3]);
  assert.equal(D.current(s.units[2],90).id,'1D');
  D.advance(s,135,true);
  assert.equal(D.handover(s,135).down,1);
  D.advance(s,180,true);
  D.advance(s,225,true);
  D.advance(s,270,true);
  assert.deepEqual(D.report(s),D.automatic(base,regions,winter));
});

test('Spring 1 classroom comparison isolates the cost of moving a recharge earlier',()=>{
  const spring=D.draw(1,'spring');
  const s=setup(spring),a=D.automatic(base,regions,spring);
  D.advance(s,45,true);
  assert.ok(D.canService(s,3));
  D.service(s,3);
  assert.equal(D.resting(s.units[3],52).early,true);
  assert.equal(D.resting(s.units[3],53),undefined);
  assert.equal(s.units[3].uses,0);
  assert.throws(()=>D.service(s,3));
  D.advance(s,270,true);
  const b=D.report(s);
  assert.deepEqual(metrics(a),[100,11,6,1,21,4]);
  assert.deepEqual(metrics(b),[100,11,5,0,9,4]);
  assert.equal(b.early,1);
  assert.equal(a.perCase,10);
  near(b.perCase,100/11);
  assert.equal(a.scenario,b.scenario);
});

test('closures disallow new aircraft jobs, never cancel work already assigned, and respect eligibility',()=>{
  const sample={...winter,windows:[{at:0,level:2},{at:14,level:0},{at:27,level:1}],
    calls:[{id:'1A',at:0,region:4,air:true},{id:'1B',at:1,region:0,air:true},{id:'1C',at:18,region:3,air:false}]};
  const s=setup(sample);
  D.assign(s,0,3);
  D.advance(s,1);D.assign(s,1,2);
  D.advance(s,13);D.assign(s,0,4);
  D.advance(s,18);D.assign(s,2,3);
  assert.equal(D.level(s),0);
  assert.equal(D.current(s.units[4],18).id,'1A');
  assert.ok(!D.choices(s,1).some(o=>o.unit===4));
  D.advance(s,27);
  assert.ok(D.choices(s,1).some(o=>o.unit===4));
  assert.ok(!D.choices(s,2).some(o=>o.unit===4));
  assert.equal(Y.status(s.calls[0],27).phase,'complete');
  const closed=setup(D.draw(1,'summer'));
  D.advance(closed,19,true);
  assert.equal(D.level(closed),0);
  assert.equal(closed.units[4].jobs.length,0);
});

test('seasonal investment uses the same automatic policy on both sides without changing the roster',()=>{
  const r=D.automatic(base,regions,winter);
  const c=D.compare(r,regions,'ground',7);
  assert.deepEqual(c.map(k=>[k.base.onTime,k.extra.onTime]),[[5,5],[6,6],[2,4],[7,8]]);
  assert.deepEqual([c[2].base.longest,c[2].extra.longest],[48,15]);
  for(const kind of Y.types){
    for(const row of D.compare(r,regions,kind,7)){
      assert.equal(row.base.scenario,row.extra.scenario);
      assert.equal(row.extra.paid,100+Y.prices[kind]);
      assert.equal(row.base.manual+row.extra.manual,0);
      assert.throws(()=>D.create(row.extra.plan,regions,winter));
    }
  }
  assert.deepEqual(r.plan,base);
  assert.throws(()=>D.compare(r,regions,'unknown',1));
});

test('no double booking or unpriced minutes over 400 seasonal plans with maintenance and shift changes',()=>{
  for(let n=1;n<=25;n++)for(const season of D.seasons)for(const plan of ['rotor','network','electric','reserve']){
    const r=D.automatic(Y.preset(plan),regions,D.draw(n,season));
    for(const u of r.units){
      assert.equal(u.busy+u.blocked+u.down+u.idle,D.end);
      const spans=[...u.jobs,...u.breaks].sort((a,b)=>a.start-b.start);
      for(let j=1;j<spans.length;j++)assert.ok(spans[j-1].end<=spans[j].start);
      assert.equal(u.breaks.length,Math.floor(u.jobs.length/2));
      for(const [j,b] of u.breaks.entries()){
        assert.equal(b.end-b.start,D.downtime[u.kind]);
        assert.equal(b.start,u.jobs[2*j+1].end);
      }
      for(const j of u.jobs)assert.ok(Y.ready(u.kind,Y.levelAt(r.scenario,j.start)));
    }
    for(const c of r.calls){
      if(c.recovery)assert.ok(c.recovery.start>=c.search.end);
      if(!c.air&&c.recovery)assert.equal(c.recovery.kind,'ground');
      assert.equal(c.onTime,c.elapsed!=null&&c.elapsed<=45);
      assert.equal(c.elapsed!=null,Y.status(c,D.end).phase==='complete');
      assert.ok(c.wait>=0);
    }
    for(const field of ['total','onTime','unmet']){
      for(const rows of [r.byDay,r.byRegion])assert.equal(rows.reduce((v,b)=>v+b[field],0),r[field]);
    }
    near(r.byRegion.reduce((v,b)=>v+b.activity,0),r.spent);
    near(r.spent+r.standby+r.blocked+r.down+r.support,r.paid);
  }
});

test('all day labels work on mapped paths, rejecting other pin data',()=>{
  const {annualFrame}=require('../dist/teaching-studies.js');
  for(const c of D.draw(1,'summer').calls){
    const r=regions[c.region];
    const frame={type:'rescue-year',label:c.id,line:r.line,vertex:1,phase:'searchWait',progress:0};
    assert.ok(annualFrame(frame));
    for(const label of ['4A','0B','1Z','1A+','',true,{},null])assert.equal(annualFrame({...frame,label}),null);
  }
});

test('annual roster transfer, local navigation and text in all three languages',()=>{
  const strings={...load('year-copy'),...load('days-copy'),...load('mission-copy')};
  for(const m of fs.readFileSync(path.join(root,'days.js'),'utf8').matchAll(/\bt\('([a-zA-Z]+)'/g)){
    assert.ok(strings[m[1]],m[1]);
  }
  for(const [k,v] of Object.entries(strings)){
    assert.equal(v.length,3,k);
    assert.ok(v.every(t=>typeof t==='string'&&(k==='dayEnd'||t.trim())),k);
  }
  for(const page of ['index','year','days']){
    const html=fs.readFileSync(path.join(root,page+'.html'),'utf8');
    for(const link of ['index','year','days'])assert.ok(html.includes('href="'+link+'.html"'));
  }
  const page=fs.readFileSync(path.join(root,'days.html'),'utf8');
  let last=-1;
  for(const name of ['regions','year-model','year-copy','days-model','days-copy','days','year']){
    const pos=page.indexOf('src="'+name+'.js?v=');
    assert.ok(pos>last,name);last=pos;
  }
});

test('early service preview matches downtime without promising flight clearance',()=>{
  const src=fs.readFileSync(path.join(root,'days.js'),'utf8');
  const copy=load('days-copy');
  for(const i of [0,1,2]){
    const t=k=>copy[k][i];
    const preview=require('node:vm').runInNewContext(src.slice(src.indexOf('function servicePreview'),src.indexOf('function units()'))+';servicePreview',{D,t,rest:u=>u.kind,min:String});
    for(const kind of Object.keys(D.downtime)){
      const unit={kind,uses:1,jobs:[],breaks:[]};
      const state={units:[unit],now:45,orders:[],early:0};
      const label=preview(unit,state.now);
      assert.equal(unit.uses,1);
      D.service(state,0);
      assert.ok(label.startsWith(t('oneJobLeft')));
      assert.ok(label.endsWith(t('serviceEnds')+' '+unit.breaks[0].end));
      assert.ok(preview(unit,D.end-D.downtime[kind]).endsWith(t('servicePastEnd')));
      assert.ok(preview(unit,D.end-1).endsWith(t('servicePastEnd')));
    }
  }
});

test('dispatch keeps active breaks visible outside the expert roster until expiry',()=>{
  const src=fs.readFileSync(path.join(root,'days.js'),'utf8');
  assert.match(src,/\$\{downtimeSummary\(s\)\}\s*<div class="units">/);
  const copy=load('days-copy');
  for(const i of [0,1,2]){
    const t=k=>copy[k][i];
    const render=require('node:vm').runInNewContext(src.slice(src.indexOf('function downtimeSummary'),src.indexOf('function operations()'))+';downtimeSummary',{D,t,rest:u=>u.kind,label:u=>u.id,min:String});
    const units=[{kind:'scout',id:'S2',breaks:[{start:45,end:53,early:true}]},{kind:'ground',id:'G1',breaks:[{start:50,end:62}]}];
    const at=now=>render({units,now});
    assert.equal(at(44),'');
    assert.ok(at(45).includes(t('timeLeft')+' 8 · '+t('serviceEnds')+' 53'));
    assert.ok(!at(45).includes('G1'));
    assert.ok(at(52).includes(t('timeLeft')+' 1 ·'));
    assert.ok(at(52).includes('G1'));
    assert.ok(!at(53).includes('S2'));
    assert.equal(at(62),'');
    units[0].breaks.push({start:D.end-8,end:D.end});
    assert.ok(at(D.end-1).includes(t('servicePastEnd')));
    assert.equal(at(D.end),'');
  }
});

test('Mission 04 retry puts keyboard focus on the other choice without dispatching it',()=>{
  const src=fs.readFileSync(path.join(root,'days.js'),'utf8');
  const helper=src.slice(src.indexOf('function focusLocalChoice'),src.indexOf('function handles('));
  const branch=src.slice(src.indexOf("case 'restartLocal':"),src.indexOf("case 'mission':"));
  for(const [reservedAt,next] of [[28,'localSend'],[undefined,'localBook'],[0,'localSend']]){
    const events=[],initial={plan:{}},prior={};
    const button={focus:o=>events.push(o.preventScroll),scrollIntoView:o=>events.push(o.block)};
    const ctx={s:{calls:[{recovery:{reservedAt}}]},mission:{call:0},regions:[],
      M:{begin:()=>initial},reset:state=>{ctx.s=state;},
      ui:{previous:()=>prior,load:(plan,prev,live)=>{assert.equal(plan,initial.plan);assert.equal(prev,prior);events.push(live);}},
      $:id=>{assert.equal(id,'year-desk');return {querySelector:q=>{events.push(q);return button;}};}};
    require('node:vm').runInNewContext(helper+";(function(){switch('restartLocal'){"+branch+"}})()",ctx);
    assert.deepEqual(events,[true,'[data-do^="'+next+'-"]',true,'center']);
  }
});

test('Mission 04 centers the outcome before retry and leaves outside focus alone',()=>{
  const src=fs.readFileSync(path.join(root,'days.js'),'utf8');
  assert.ok(src.includes('selected=mission.call;\n      showLocalResult();'));
  for(const place of ['body','year-desk','year-follow','language']){
    const events=[],attrs={};
    const panel={setAttribute:(k,v)=>attrs[k]=v,
      querySelector:q=>({innerText:q==='.between'?'1C':'45 min'}),
      focus:o=>events.push(o.preventScroll),scrollIntoView:o=>events.push(o.block)};
    const $=id=>({contains:x=>x===id,querySelector:q=>q==='.decision-stop'?panel:null});
    require('node:vm').runInNewContext(src.slice(src.indexOf('function showLocalResult'),src.indexOf('function watchTick'))+';showLocalResult()',
      {$,document:{activeElement:place,body:'body'},render:top=>events.push(top)});
    assert.equal(attrs['aria-label'],'1C 45 min');
    assert.equal(attrs.tabindex,'-1');
    assert.deepEqual(events,place==='language'?[false]:[false,true,'center']);
  }
});
