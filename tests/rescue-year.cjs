const {test}=require('node:test');
const assert=require('node:assert/strict');
const Y=require('../dist/simulations/mountain-rescue/year-model.js');
const regions=Y.geography(require('../dist/simulations/mountain-rescue/regions.js'),require('../dist/study-data.js'));
const year=Y.draw(1);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);

test('eight mapped regions and a repeatable four-shift draw independent of plan',()=>{
  assert.equal(regions.length,8);
  for(const r of regions) assert.ok(r.line.some(([x,y])=>r.point[0]===x&&r.point[1]===y));
  assert.deepEqual(Y.draw(1),year);
  assert.notDeepEqual(Y.draw(2),year);
  assert.equal(year.shifts.length,4);
  for(const shift of year.shifts) {
    assert.ok(shift.calls[1].at<8);
    assert.ok(new Set(shift.windows.map(w=>w.level)).size>=2);
    assert.ok(shift.calls.filter(c=>c.region===shift.focus).length>=2);
  }
  assert.equal(new Set(year.shifts.flatMap(s=>s.calls.map(c=>c.region))).size,8);
  assert.throws(()=>Y.draw(-1));
  assert.throws(()=>Y.draw(1.2));
});
for(const [key,onTime,unmet,longest] of [['network',6,5,8],['rotor',5,5,36],['electric',8,3,24],['reserve',1,7,47]]) {
  test('year 1 contract, sample outcomes and cost reconciliation for '+key,()=>{
    const r=Y.run(Y.preset(key),regions,year);
    assert.deepEqual([r.paid,r.total,r.onTime,r.unmet,r.longest],[100,16,onTime,unmet,longest]);
    for(const field of ['onTime','unmet','total']) assert.equal(r.byRegion.reduce((n,b)=>n+b[field],0),r[field]);
    assert.equal(r.sampled,300);
    near(r.byRegion.reduce((v,b)=>v+b.activity,0),r.spent);
    near(r.spent+r.standby+r.blocked+r.support,r.paid);
    assert.deepEqual(Y.run(r.plan,regions,r.year),r);
    for(const u of r.units) assert.equal(u.busy+u.blocked+u.idle,300);
  });
}
test('reject overspending, impossible staffing and invalid coverage. No extra charge per shift or job',()=>{
  const base=Y.preset('rotor');
  for (const plan of [{...base,ground:[]},{...base,scout:[]},{...base,scout:[8]},{...base,scout:[1.7]},
      {...base,command:1},{...base,heli:-1},{...base,heli:0,command:2}]) assert.throws(()=>Y.run(plan,regions,year));
  assert.equal(Y.run({...base,heli:0},regions,year).paid,60);
});
test('re-stationing and buying one more team have distinct effects with frozen incidents and weather',()=>{
  const base=Y.preset('rotor');
  const original=Y.run(base,regions,year);
  base.ground[1]=7;
  const moved=Y.run(base,regions,year);
  assert.deepEqual(original.plan.ground,[0,3]);
  assert.deepEqual([moved.paid,moved.onTime,moved.unmet,moved.longest],[100,7,3,31]);
  const extra=Y.backup(original,regions,7);
  assert.equal(extra.year,original.year);
  assert.deepEqual([extra.paid,extra.onTime,extra.unmet],[120,9,3]);
  assert.equal(original.paid,100);
  assert.throws(()=>Y.run(extra.plan,regions,year));
});
test('annual coverage uses same-region, short and long bands and mobile coordination',()=>{
  assert.deepEqual([0,1,2].map(i=>Y.travel(regions,0,i)),[0,1,2]);
  assert.deepEqual([0,1,2].map(i=>Y.minutes('ground',i,true)),[23,25,37]);
  assert.deepEqual([0,1,2].map(i=>Y.minutes('scout',i,true)),[8,9,15]);
  const plan=Y.preset('electric');
  assert.ok(Y.run(plan,regions,year).locate<Y.run({...plan,command:0},regions,year).locate);
});
test('weather restricts new launches while a flight already assigned can finish. Ground-only stays ground-only',()=>{
  const plan=Y.preset('electric');
  const shift={windows:[{at:0,level:2},{at:10,level:0},{at:25,level:1}],calls:[
    {id:'A',at:0,region:0,air:true},{id:'B',at:5,region:3,air:true},{id:'C',at:25,region:0,air:false}]};
  const s=Y.shiftRun(plan,regions,shift);
  assert.deepEqual(s.calls.map(c=>c.recovery.kind),['evtol','ground','ground']);
  assert.equal(s.calls[0].elapsed,19);
  assert.equal(Y.status(s.calls[0],11).phase,'recovering');
  assert.equal(Y.status(s.calls[0],19).phase,'complete');
  assert.equal(Y.ready('heli',1),true);
  assert.equal(Y.ready('evtol',1),false);
  assert.equal(Y.ready('heli',0),false);
});
test('no double booking over 200 contracts, including closures, end-of-shift truncation and queues',()=>{
  for(let i=1;i<=50;i++) for(const key of ['network','rotor','electric','reserve']){
    const r=Y.run(Y.preset(key),regions,Y.draw(i));
    for(const s of r.shifts){
      for(const u of s.units) for(const [j,job] of u.jobs.entries()) {
        assert.ok(!j || job.start>=u.jobs[j-1].end);
        assert.ok(Y.ready(u.kind,Y.levelAt(s,job.start)));
        assert.ok(job.start<75);
      }
      for(const c of s.calls){
        assert.equal(Y.status(c,c.at-1),null);
        if(c.recovery) assert.ok(c.recovery.start>=c.search.end);
        assert.equal(Y.status(c,75).phase==='complete',c.elapsed!=null);
        assert.equal(c.onTime,c.elapsed!=null&&c.elapsed<=45);
        assert.ok(c.wait>=0);
      }
    }
  }
});
test('on-time includes exactly 45 minutes. Open cases do not become zero-minute completions',()=>{
  const r=Y.run(Y.preset('network'),regions,year);
  const c=r.shifts.flatMap(s=>s.calls).find(c=>c.elapsed===45);
  assert.ok(c.onTime);
  const b=r.byRegion.find(b=>b.id==='dragons-back');
  assert.deepEqual([b.total,b.unmet,b.elapsed],[2,1,64]);
  const lonely=Y.run({ground:[0],scout:[0],heli:0,evtol:0,command:0},regions,year);
  assert.ok(lonely.byRegion.some(b=>b.unmet===b.total&&b.elapsed===null));
});

test('regional map accepts the eight sampled vertices and rejects malformed overlays',()=>{
  const {annualFrame}=require('../dist/teaching-studies.js');
  for (const {line,point} of regions) {
    const vertex=line.findIndex(([x,y])=>x===point[0]&&y===point[1]);
    const data={type:'rescue-year',line,vertex,label:'+',phase:'planning',progress:0};
    const view=annualFrame(data);
    near(view.x,50+point[0]/87);
    near(view.y,50+point[1]/58);
    assert.ok(view.detailZoom>0&&view.detailZoom<=6&&view.zoom<=8);
    for(const bad of [{type:'lion-progress'},{vertex:-1},{vertex:line.length},{phase:'unknown'},
      {label:'X'},{progress:Infinity},{progress:-1},{line:[point,point],vertex:0},
      {line:[point,[NaN,0]],vertex:0},{line:[point,[32123,-30000]],vertex:0}]){
      assert.equal(annualFrame({...data,...bad}),null);
    }
  }
});

test('annual overlays use the trusted parent on web and local files, retaining the camera during progress',()=>{
  const fs=require('node:fs'),vm=require('node:vm');
  const source=require.resolve('../dist/teaching-studies.js');
  const node=()=>({
    children:[],dataset:{},attrs:{},classList:{add(){},toggle(){}},
    appendChild(n){this.children.push(n)},setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]}
  });
  for(const url of ['https://example.org/dist/', 'file:///class/Mountain-Rescue-Map.html']){
    const location=new URL(url);
    let receive,ready=false,focus=0;
    const parent={postMessage(m,origin){
      assert.equal(origin,location.protocol==='file:'?'*':location.origin);
      assert.equal(m.type,'rescue-year-ready');
      ready=true;
    }};
    const ctx={location,window:{parent,addEventListener(k,fn){receive=fn}},
      document:{documentElement:node(),createElementNS:node},module:{},require:require('node:module').createRequire(source)};
    vm.runInNewContext(fs.readFileSync(source,'utf8'),ctx);
    const host=node(),map=ctx.module.exports.createRescueMap(host,()=>{},()=>focus++);
    map.connect();
    assert.ok(ready);
    const overlay=host.children[0], [outline,line,marker]=overlay.children;
    const packet={source:parent,origin:location.origin,data:{type:'rescue-year',phase:'searching',
      progress:0.3,label:'B',line:regions[2].line,vertex:3}};
    receive({...packet,origin:'https://bad.example'});
    receive({...packet,source:{}});
    receive({...packet,data:{...packet.data,vertex:-3}});
    assert.equal(focus,0);
    receive(packet);
    const project=(x,y)=>[x,y];
    map.chart({project});
    assert.equal(overlay.dataset.view,'2d');
    assert.equal(line.attrs.points,outline.attrs.points);
    assert.equal(line.attrs.points,packet.data.line.map(p=>p.join(',')).join(' '));
    const position=marker.attrs.transform;
    assert.equal(position,'translate('+packet.data.line[3].join(' ')+')');
    receive({...packet,data:{...packet.data,phase:'recovering',progress:.5}});
    map.terrain(project);
    assert.equal(overlay.dataset.view,'3d');
    assert.equal(marker.attrs.transform,position);
    assert.equal(marker.children[2].attrs['stroke-dasharray'],'50 100');
    assert.equal(focus,1);
    receive({...packet,origin:location.protocol==='file:'?'file://':location.origin,data:{...packet.data,line:regions[7].line}});
    assert.equal(focus,2);
  }
});

test('both exercises are linked and the annual scripts load in order with three sets of copy',()=>{
  const fs=require('node:fs'),path=require('node:path');
  const root=path.dirname(require.resolve('../dist/simulations/mountain-rescue/year.js'));
  const read=name=>fs.readFileSync(path.join(root,name),'utf8');
  for(const file of ['index.html','year.html']){
    const html=read(file);
    assert.match(html,/class="rescue-nav"/);
    assert.match(html,/href="year.html"/);
    assert.match(html,/href="index.html"/);
  }
  const page=read('year.html');
  let last=-1;
  for(const name of ['../../study-data.js','regions.js','year-model.js','year-copy.js','year.js']){
    const index=page.indexOf('src="'+name+'?v=');
    assert.ok(index>last,name);
    last=index;
  }
  const strings=require('../dist/simulations/mountain-rescue/year-copy.js');
  const keys=[...read('year.js').matchAll(/\bt\('([a-zA-Z]+)'\)/g)].map(m=>m[1]);
  for(const key of [...keys,...Object.keys(Y.prices),...year.shifts.map(s=>s.season)]) assert.ok(strings[key],key);
  for(const [key,values] of Object.entries(strings)){
    assert.equal(values.length,3);
    assert.ok(values.every(v=>typeof v==='string'&&v.trim()),key);
  }
});

// The release runner tests the built dist tree without the source overrides.
const rescueRoots=['dist'];
if(require('node:fs').existsSync(__dirname+'/../tools/sync/assets/simulations/mountain-rescue'))
  rescueRoots.push('tools/sync/assets');

for(const [i,lang] of ['en','zh-HK','zh-CN'].entries())test('Annual and mission budget guidance in '+lang,()=>{
  const copy=require('../dist/simulations/mountain-rescue/year-copy.js');
  const t=k=>copy[k][i],money=n=>n+' '+t('credits');
  for(const base of rescueRoots){
    const src=require('node:fs').readFileSync(__dirname+'/../'+base+'/simulations/mountain-rescue/year.js','utf8');
    const hint=require('node:vm').runInNewContext('('+src.slice(src.indexOf('function budgetFeedback'),src.indexOf('function planning()'))+')',{Y,t,money});
    const p=Y.preset('electric');
    assert.equal(hint(p,100).split,t('stationedCost')+' · '+money(60)+' / '+t('sharedCost')+' · '+money(40));
    assert.equal(hint(p,100).advice,'');
    const empty={...p,ground:[],scout:[]};
    assert.equal(hint(empty,60).advice,t('releaseFunds')+' · '+money(10)+' / '+t('addMinimum')+' · '+t('ground')+' × 1 + '+t('scout')+' × 1 ('+money(30)+')');
    assert.equal(hint({...p,scout:[]},90).advice,t('addMinimum')+' · '+t('scout')+' × 1 ('+money(10)+')');
    assert.equal(hint({...p,ground:[]},70).advice,t('releaseFunds')+' · '+money(10)+' / '+t('addMinimum')+' · '+t('ground')+' × 1 ('+money(20)+')');
    assert.ok(Y.valid(p,regions));
  }
});

for(const [i,lang] of ['en','zh-HK','zh-CN'].entries())test('Station coverage updates in '+lang,()=>{
  const copy=require('../dist/simulations/mountain-rescue/year-copy.js');
  const t=k=>copy[k][i],min=n=>n+' '+t('min');
  for(const base of rescueRoots){
    const src=require('node:fs').readFileSync(__dirname+'/../'+base+'/simulations/mountain-rescue/year.js','utf8');
    const plan=Y.preset('rotor');
    const context={plan,regions,Y,t,min,short:String,pressed:()=>'',mapIndex:0,days:null,year:Y.draw(1)};
    const preview=require('node:vm').runInNewContext(src.slice(src.indexOf('function prediction('),src.indexOf('const selectedPreset='))+';coveragePreview',context);
    const before=preview();
    const initial=context.stationTotals();
    assert.ok(context.stationChange(initial).includes(t('noTimeChange')));
    plan.ground[0]=2;
    const moved=context.stationChange(initial);
    assert.ok(moved.includes('0 31 → '+min(53)) && moved.includes('2 64 → '+min(42)));
    assert.ok(preview().includes('2 / 8'));
    assert.equal(initial[0],31);
    plan.ground[0]=0;
    assert.equal(context.stationChange([Infinity]),t('required'));
    assert.ok(before.includes('2 / 8')&&before.includes(min(64)));
    assert.ok(before.includes(t('hotspotCoverage')+' · 0 / 4'));
    assert.ok(before.includes(t('winter')+' +'+min(1)));
    assert.ok(before.includes(t('spring')+' +'+min(19)));
    context.plan=Y.preset('network');
    assert.ok(preview().includes(t('hotspotCoverage')+' · 2 / 4'));
    context.plan=plan;
    context.days={};
    assert.ok(!preview().includes(t('hotspotCoverage')));
    context.days=null;
    assert.equal((before.match(/data-do="area-/g)||[]).length,8);
    plan.ground[1]=0;plan.scout[1]=0;
    assert.ok(preview().includes('1 / 8'));
    plan.heli=0;plan.command=1;
    assert.ok(preview().includes(min(52)));
    context.Y={...Y,target:52};
    assert.ok(preview().includes('8 / 8'));
    assert.ok(preview().includes(t('hotspotCoverage')+' · 4 / 4'));
    plan.scout=[];
    assert.ok(preview().includes(t('required')));
    assert.doesNotMatch(preview(),/Infinity|NaN|undefined|0 \/ 8/);
    assert.ok(src.includes("$('estimates').innerHTML=coveragePreview()"));
  }
});

const copy=require('../dist/simulations/mountain-rescue/year-copy');
const rosterSource=require('node:fs').readFileSync(require.resolve('../dist/simulations/mountain-rescue/year.js'),'utf8')
  .split('  function liveRoster() {')[1].split(/\r?\n  \}/)[0]+'}';
for(const [lang,k] of [['en',0],['zh-HK',1],['zh-CN',2]])test('annual roster distinguishes countdown, weather and shift end '+lang,()=>{
  const t=id=>copy[id][k];
  const render=(clock,end)=>require('node:vm').runInNewContext('(function(){'+rosterSource+')()',{
    clock,Y,t,label:u=>u.kind,min:n=>n+' '+t('min'),
    shift:()=>({windows:[{at:0,level:0}],units:[{kind:'heli',jobs:[{id:'A',start:0,end}]}]})
  });
  assert.ok(render(17,30).includes(t('left')+' 13 '+t('min')));
  assert.ok(render(30,30).includes(t('blocked')));
  assert.ok(render(74,75).includes(t('throughShift')));
  assert.ok(render(74,79).includes('&gt;75'));
  assert.ok(render(75,75).includes(t('shiftEnded')));
  assert.ok(!render(75,75).includes(t('unmet')));
  assert.ok(render(75,79).includes(t('unmet')));
});

const changeSource=require('node:fs').readFileSync(require.resolve('../dist/simulations/mountain-rescue/year.js'),'utf8')
  .match(/function targetChanges[\s\S]*?\r?\n  \}/)[0];
for(const [lang,k] of [['en',0],['zh-HK',1],['zh-CN',2]])test('annual comparison identifies target swaps even at net zero '+lang,()=>{
  const t=id=>copy[id][k];
  const changes=require('node:vm').runInNewContext('('+changeSource+')',{t,short:String});
  const before=Y.run(Y.preset('rotor'),regions,year);
  const after=structuredClone(before);
  const [first,second]=after.shifts;
  first.calls[0].onTime=true;
  second.calls[0].onTime=false;
  before.shifts[0].calls[0].onTime=false;
  before.shifts[1].calls[0].onTime=true;
  const out=changes(before,after);
  assert.ok(out.includes(t('newlyOnTime')+' (1)</b><br>'+t(first.season)+' A · '+first.calls[0].region));
  assert.ok(out.includes(t('lostTarget')+' (1)</b><br>'+t(second.season)+' A · '+second.calls[0].region));
  assert.ok(changes(before,before).includes(t('sameTargetCalls')));
  assert.equal(changes(before,Y.run(Y.preset('rotor'),regions,Y.draw(2))),'');
  assert.equal(changes({calls:[]},{calls:[] }),'');
});

for(const [i,lang] of ['en','zh-HK','zh-CN'].entries())test('Roster purchase limits in '+lang,()=>{
  const copy=require('../dist/simulations/mountain-rescue/year-copy.js');
  const t=k=>copy[k][i],money=n=>n+' '+t('credits');
  for(const base of rescueRoots){
    const src=require('node:fs').readFileSync(__dirname+'/../'+base+'/simulations/mountain-rescue/year.js','utf8');
    const plan=Y.preset('electric');
    const view=require('node:vm').runInNewContext('('+src.slice(src.indexOf('function controls(kind)'),src.indexOf('function prediction('))+')',
      {plan,Y,t,money,limit:()=>100,btn:(key,label,style,attrs)=>key+' '+attrs,options:()=>''});
    assert.ok(view('command').includes(t('commandLimit')));
    assert.ok(!view('command').includes(t('releaseFunds')));
    plan.scout.pop();
    assert.ok(view('heli').includes(t('releaseFunds')+' · '+money(30)));
    assert.ok(view('heli').includes('aria-describedby="limit-heli" disabled'));
    assert.ok(view('ground').includes(t('releaseFunds')+' · '+money(10)));
    assert.ok(!view('scout').includes('limit-scout'));
    plan.command=0;
    assert.ok(!view('ground').includes('limit-ground'));
    assert.ok(!view('command').includes(t('commandLimit')));
  }
});
