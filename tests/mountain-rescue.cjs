const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../dist/simulations/mountain-rescue/service.js');
const {ground, mixed, backup} = L.presets;

for (const [name, plan, sky, elapsed, onTime, wait] of [
  ['ground', ground, 'clear', [40,30], 1, 0],
  ['ground', ground, 'closed', [40,30], 1, 0],
  ['air', mixed, 'clear', [20,30], 2, 0],
  ['air', mixed, 'closed', [40,45], 0, 15],
  ['backup', backup, 'clear', [20,30], 2, 0],
  ['backup', backup, 'closed', [40,30], 1, 0]
]) {
  test(name + ' / ' + sky + ' uses elapsed minutes from the individual call', () => {
    const r = L.simulate(plan, L.cost(plan), L.draw('pair', sky));
    assert.deepEqual(r.calls.map(c => c.elapsed), elapsed);
    assert.deepEqual(r.calls.map(c => c.locate), [10,10]);
    assert.deepEqual(r.calls.map(c => c.at), [0,15]);
    assert.equal(r.longest, wait);
    assert.equal(r.onTime, onTime);
    assert.equal(r.awaiting, 0);
    assert.equal(r.paid, plan === backup ? 14 : 10);
    assert.ok(Math.abs(r.paid - r.busyCost - r.standbyCost - r.blockedCost) < 1e-9);
    for (const u of r.units) {
      assert.equal(u.busy + u.idle + u.blocked, 60);
      assert.equal(u.utilisation, u.busy/60);
      assert.ok(u.jobs.every((j,i) => !i || j.start >= u.jobs[i-1].end));
    }
    assert.equal(r.units.find(u => u.kind === 'scout').busy, 20);
    assert.equal(r.blockedCost, sky === 'closed' && plan.air ? 4 : 0);
  });
}
test('50/50 weather gives equal means but different floors, backup gains half a completion', () => {
  assert.deepEqual(L.comparison().map(row => [row.paid, row.mean, row.floor]), [[10,1,1],[10,1,0],[14,1.5,1]]);
});
test('the clock stops for decisions and does not reveal a future incident', () => {
  const s = L.create(mixed,10,L.draw('pair','clear'));
  assert.equal(s.calls.length, 1);
  assert.equal(L.advance(s).now,10);
  assert.equal(L.step(s),false);
  assert.deepEqual(L.choices(s,L.pending(s)),['air','ground']);
  L.dispatch(s,'ground');
  assert.equal(L.advance(s,true).now,15);
  assert.equal(L.advance(s,true).now,25);
  assert.equal(L.metrics(s).queue,1);
  assert.equal(L.advance(s).now,40);
  assert.deepEqual(L.choices(s,L.pending(s)), ['ground']);
  assert.throws(() => L.dispatch(s,'air'));
  L.dispatch(s,'ground');
  assert.equal(L.report(L.advance(s)).onTime, 0);
});
test('a weather change can justify holding A for air while freeing the only team for B', () => {
  const scenario = L.draw('pair','lifting');
  const s = L.advance(L.create(mixed,10,scenario));
  assert.equal(L.nextOpening(s),20);
  assert.throws(() => L.dispatch(s,'air'));
  L.dispatch(s,'hold');
  assert.equal(L.advance(s).now,20);
  assert.equal(s.open,true);
  L.dispatch(s,'air');
  L.advance(s);
  L.dispatch(s,'ground');
  const r = L.report(L.advance(s));
  assert.deepEqual(r.calls.map(c => [c.wait,c.elapsed]), [[10,30],[0,30]]);
  assert.equal(r.onTime,2);
  assert.equal(L.simulate(mixed,10,scenario).onTime,0);
});
test('the replay keeps the hidden draw and changes only the roster or dispatch', () => {
  const rolls=[.8,.7];
  const scenario=L.draw('blind','chance',()=>rolls.shift());
  const first=L.simulate(mixed,10,scenario);
  assert.deepEqual(L.simulate(mixed,10,scenario),first);
  const second=L.simulate(backup,14,scenario);
  assert.equal(first.scenario,second.scenario);
  assert.equal(second.onTime-first.onTime,1);
  assert.equal(L.simulate(mixed,10,L.draw('blind','chance',()=>.1)).calls.length,1);
});
test('a missing resource leaves people awaiting help at 60, with fully paid standby', () => {
  const r=L.simulate({ground:0,scout:1,air:2},10,L.draw('pair','closed'));
  assert.deepEqual(r.calls.map(c=>c.elapsed),[null,null]);
  assert.equal(r.longest,50);
  assert.equal(r.awaiting,2);
  assert.equal(r.blockedCost,8);
  assert.equal(r.queue,2);
});
test('one call tutorial, partial budget, hard limits and invalid exercises', () => {
  assert.equal(L.simulate(mixed,10,L.draw('guided','clear')).calls[0].elapsed,20);
  assert.ok(L.valid({...mixed,air:0},10));
  for (const plan of [backup, {...ground, ground:-1}, {...mixed,scout:0}, {...mixed,air:.5}]) {
    assert.throws(() => L.create(plan,10,L.draw('pair','clear')));
  }
  assert.throws(() => L.draw('other','clear'));
  assert.throws(() => L.draw('guided','gust'));
  assert.throws(() => L.report(L.create(mixed,10,L.draw('guided','clear'))));
});

test('the illustration follows the two existing Lion Rock sections and returns along each path', () => {
  const {rescuePoint} = require('../dist/teaching-studies.js');
  const {trails} = require('../dist/study-data.js');
  for (const [index,t] of trails.entries()) {
    for (const [phase, profile, air] of [['searching',t.ray,false],['recovering',t.path,false],['recovering',t.ray,true]]) {
      for (const [x,y,d] of profile.rows) {
        const progress = phase==='recovering' ? 1-d/profile.length : d/profile.length;
        const [east,south] = rescuePoint(index,phase,progress,air);
        assert.ok(Math.hypot(east-x,south-y)<1e-6);
      }
    }
    assert.deepEqual(rescuePoint(index,'queued',1,false),t.line.at(-1));
    assert.deepEqual(rescuePoint(index,'complete',1,false),t.line[0]);
  }
});
test('chart and terrain use the same progress, only from the parent page on web or file', () => {
  const fs = require('node:fs'), vm = require('node:vm');
  const source = require.resolve('../dist/teaching-studies.js');
  const node = () => ({
    children:[], dataset:{}, attrs:{}, classList:{add(){},toggle(){}},
    appendChild(n){this.children.push(n)}, setAttribute(k,v){this.attrs[k]=v}, removeAttribute(k){delete this.attrs[k]}
  });
  for (const url of ['https://example.org/dist/', 'file:///lesson/Lion-Rock-Map.html']) {
    const location = new URL(url);
    const parent = {postMessage(m,origin){
      assert.equal(origin,location.protocol==='file:'?'*':location.origin);
      assert.equal(m.type,'lion-map-ready');
    }};
    let receive;
    const ctx = {location, window:{parent,addEventListener(k,fn){receive=fn}},
      document:{documentElement:node(),createElementNS:node},module:{},require:require('node:module').createRequire(source)};
    vm.runInNewContext(fs.readFileSync(source,'utf8'),ctx);
    const host=node(), renderer=ctx.module.exports.createRescueMap(host,()=>{});
    renderer.connect();
    const data={type:'lion-progress',phase:'searching',progress:.4,air:false,study:false,trail:0};
    const packet={source:parent,origin:location.origin,data};
    const layer=host.children[0];
    receive({...packet,source:{}});
    receive({...packet,origin:'https://other.test'});
    receive({...packet,data:null});
    receive({...packet,data:{}});
    for (const bad of [{progress:1.5},{progress:NaN},{trail:2},{phase:'unknown'},{air:'true'}]) {
      receive({...packet,data:{...data,...bad}});
    }
    assert.equal(layer.dataset.phase,undefined);
    receive(packet);
    renderer.chart({project:(x,y)=>[x,y]});
    const point=layer.children[0].attrs.transform;
    assert.equal(layer.dataset.view,'2d');
    renderer.terrain((x,y,lift)=>{assert.equal(lift,2);return [x,y]});
    assert.equal(layer.children[0].attrs.transform,point);
    assert.equal(layer.dataset.view,'3d');
    receive({...packet,data:{...data,progress:.6}});
    renderer.chart({project:(x,y)=>[x,y]});
    assert.notEqual(layer.children[0].attrs.transform,point);
    if(location.protocol==='file:') {
      receive({...packet,origin:'file://',data:{...data,phase:'queued',progress:1}});
      assert.equal(layer.dataset.phase,'queued');
    }
  }
});
test('each classroom message has both Chinese scripts and English', () => {
  const copy = require('../dist/simulations/mountain-rescue/copy.js');
  for (const [k,labels] of Object.entries(copy)) {
    assert.equal(labels.length,3,k);
    assert.ok(labels.every(label => typeof label==='string' && label.trim().length),k);
    assert.ok(labels.slice(1).every(label=>/\p{Script=Han}/u.test(label)),k);
  }
});
test('the lesson page points at the versioned classroom assets and the same map study', () => {
  const fs=require('node:fs'), path=require('node:path'), {createHash}=require('node:crypto');
  const folder=path.join(__dirname,'../dist/simulations/mountain-rescue');
  const html=fs.readFileSync(path.join(folder,'index.html'),'utf8');
  assert.ok(html.includes('place=study-trail-0&amp;rescue=1#scene'));
  for(const [,file,digest] of html.matchAll(/(?:href|src)="([^"]+)\?v=([a-f0-9]{12})"/g)) {
    const contents=fs.readFileSync(path.join(folder,file),'utf8').replaceAll('\r\n','\n');
    assert.equal(createHash('sha256').update(contents).digest('hex').slice(0,12),digest,file);
  }
});

// The release runner tests the built dist tree without the source overrides.
const rescueRoots=['dist'];
if(require('node:fs').existsSync(__dirname+'/../tools/sync/assets/simulations/mountain-rescue'))
  rescueRoots.push('tools/sync/assets');

for(const [i,lang] of ['en','zh-HK','zh-CN'].entries())test('Roster costs and shortfalls in '+lang,()=>{
  const copy=require('../dist/simulations/mountain-rescue/copy.js');
  const text=k=>copy[k][i];
  for(const base of rescueRoots){
    const src=require('node:fs').readFileSync(__dirname+'/../'+base+'/simulations/mountain-rescue/exercise.js','utf8');
    const hint=require('node:vm').runInNewContext('('+src.slice(src.indexOf('function rosterHint'),src.indexOf('function planning()'))+')',{L,text});
    assert.equal(hint({scout:5,air:0,ground:0},0,'clear'),text('freeBudget').replace('{n}',4)+' '+text('needRecovery'));
    assert.equal(hint({scout:0,air:1,ground:1},2,'clear'),text('needScout'));
    assert.equal(hint({scout:0,air:0,ground:0},10,'clear'),text('needScout')+' '+text('needRecovery'));
    assert.equal(hint({scout:1,air:2,ground:0},0,'closed'),text('swapGroundNow')+' '+text('groundedSpend').replace('{n}',8));
    const airOnly={scout:1,air:1,ground:0};
    assert.equal(hint(airOnly,4,'closed'),text('addGroundNow')+' '+text('groundedSpend').replace('{n}',4));
    assert.equal(hint(airOnly,4,'chance'),text('warning'));
    assert.ok(src.includes('rosterHint(plan,left,locked?.sky ?? forecast)'));
    for(const sky of ['chance','lifting','clear'])assert.equal(hint(mixed,0,sky),text('terms'));
    assert.equal(hint(ground,0,'closed'),text('terms'));
  }
});

for(const [i,lang] of ['en','zh-HK','zh-CN'].entries())test('Lion Rock queue availability in '+lang,()=>{
  const copy=require('../dist/simulations/mountain-rescue/copy.js');
  const text=k=>copy[k][i],time=n=>'T'+n,minutes=n=>n+' '+text('min');
  for(const base of rescueRoots){
    const src=require('node:fs').readFileSync(__dirname+'/../'+base+'/simulations/mountain-rescue/exercise.js','utf8');
    const hint=require('node:vm').runInNewContext(src.slice(src.indexOf('function finishHint'),src.indexOf('function callCard'))+';queueHint',{L,text,time,minutes});
    const run=(plan,sky)=>L.create(plan,10,L.draw('pair',sky));
    const s=run(mixed,'closed');
    L.advance(s);L.dispatch(s,'ground');
    while(s.now<25)assert.ok(L.step(s));
    const before=JSON.stringify(s);
    assert.equal(hint(s,s.calls[1]),text('nextUnit')+' · '+text('ground')+' · T40 (+'+minutes(15)+') · '+text('queueFinish')+' T60 · '+minutes(10)+' '+text('over'));
    assert.ok(hint(s,{...s.calls[1],ground:10}).endsWith(' T50 · '+text('onTime')));
    assert.ok(hint(s,{...s.calls[1],ground:21}).endsWith(text('beyondShift')));
    assert.equal(JSON.stringify(s),before);
    const airOnly={ground:0,scout:1,air:1};
    const blocked=run(airOnly,'closed');
    for(let n=0;n<25;n++)L.step(blocked);
    assert.equal(hint(blocked,blocked.calls[0]),text('noFlight'));
    assert.equal(hint(blocked,blocked.calls[1]),text('noGround'));
    L.advance(blocked);
    assert.equal(hint(blocked,blocked.calls[1]),text('shiftClosed'));
    const held=run(mixed,'lifting');
    L.advance(held);L.dispatch(held,'hold');
    assert.equal(hint(held,held.calls[0]),text('hold')+' · T20 (+'+minutes(10)+') · '+text('queueFinish')+' T30 · '+minutes(5)+' '+text('early'));
    const lifting=run(airOnly,'lifting');
    for(let n=0;n<10;n++)L.step(lifting);
    assert.equal(hint(lifting,lifting.calls[0]),text('nextUnit')+' · '+text('air')+' · T20 (+'+minutes(10)+') · '+text('queueFinish')+' T30 · '+minutes(5)+' '+text('early'));
  }
});

test('Dispatch buttons compare sending now with waiting for cloud to lift and refresh at opening',()=>{
  const copy=require('../dist/simulations/mountain-rescue/copy.js');
  for(const base of rescueRoots)for(const i of [0,1,2]){
    const src=require('node:fs').readFileSync(__dirname+'/../'+base+'/simulations/mountain-rescue/exercise.js','utf8');
    const run=L.create(mixed,10,L.draw('guided','lifting'));
    const text=k=>copy[k][i],minutes=n=>n+' '+text('min');
    const card=require('node:vm').runInNewContext(src.slice(src.indexOf('function finishHint'),src.indexOf('function log()'))+';callCard',
      {run,L,text,time:n=>'T'+n,minutes,button:(key,label)=>key+' '+label});
    L.advance(run);
    const c=run.calls[0],before=JSON.stringify(run),html=card(c,c);
    assert.ok(html.includes('T40 · '+minutes(5)+' '+text('over')));
    assert.ok(html.includes('send-hold '+text('hold')+' · T20<br>'+text('queueFinish')+' T30 · '+minutes(5)+' '+text('early')));
    assert.equal(JSON.stringify(run),before);
    L.dispatch(run,'hold');L.advance(run);
    const next=card(c,c);
    assert.ok(!next.includes('send-hold') && next.includes('send-air'));
    assert.ok(next.includes('T50 · '+minutes(15)+' '+text('over')));
    assert.ok(next.includes('T30 · '+minutes(5)+' '+text('early')));
  }
});

test('Recovery availability outside Expert tracks standby, release countdown and grounding',()=>{
  const copy=require('../dist/simulations/mountain-rescue/copy.js');
  for(const base of rescueRoots)for(const i of [0,1,2]){
    const src=require('node:fs').readFileSync(__dirname+'/../'+base+'/simulations/mountain-rescue/exercise.js','utf8');
    const text=k=>copy[k][i],minutes=n=>n+' '+text('min');
    const status=require('node:vm').runInNewContext(src.slice(src.indexOf('function recoveryStatus'),src.indexOf('function operations()'))+';recoveryStatus',{L,text,minutes});
    const s=L.create(ground,10,L.draw('pair','closed'));
    L.advance(s); L.dispatch(s,'ground'); L.advance(s,true);
    assert.equal(s.now,15);
    const before=JSON.stringify(s);
    assert.equal(status(s),text('ground')+' · '+text('standby')+' 1/2 · '+text('until')+' 40 (+'+minutes(25)+')');
    assert.equal(JSON.stringify(s),before);
    L.advance(s);
    assert.ok(status(s).endsWith('(+'+minutes(15)+')'));
    L.dispatch(s,'ground');
    assert.ok(status(s).includes('0/2'));
    while(s.now<40)assert.ok(L.step(s));
    assert.ok(status(s).includes('1/2'));
    const m=L.create(mixed,10,L.draw('guided','lifting'));
    assert.ok(status(m).endsWith(text('air')+' · '+text('unavailable')));
    L.advance(m); L.dispatch(m,'hold'); L.advance(m);
    assert.ok(status(m).endsWith(text('air')+' · '+text('standby')+' 1/1'));
    L.dispatch(m,'air'); L.advance(m);
    assert.equal(status(m),'');
  }
});

test('Preview auto-dispatch before enabling it, matching actual assignment and timing',()=>{
  const copy=require('../dist/simulations/mountain-rescue/copy.js');
  for(const base of rescueRoots)for(const i of [0,1,2]){
    const src=require('node:fs').readFileSync(__dirname+'/../'+base+'/simulations/mountain-rescue/exercise.js','utf8');
    const text=k=>copy[k][i],minutes=n=>n+' '+text('min');
    for(const sky of ['lifting','clear','closed']){
      const run=L.create(mixed,10,L.draw('guided',sky));
      const render=require('node:vm').runInNewContext(src.slice(src.indexOf('function controls()'),src.indexOf('function queueHint'))+';controls',
        {L,run,text,minutes,time:n=>'T'+n,timer:null,mode:'guided',button:String});
      assert.ok(!render().includes('auto-preview'));
      L.advance(run);
      const before=JSON.stringify(run),html=render();
      assert.equal(JSON.stringify(run),before);
      assert.ok(html.includes('aria-describedby="auto-preview"'));
      run.manual=false;
      L.dispatchReady(run);
      const c=run.calls[0];
      assert.ok(html.includes(text('autoNow')+' · '+text('call')+' A · '+text(c.via)+' · '+text('queueFinish')+' T'+(c.start+c[c.via])));
      assert.ok(!render().includes('auto-preview'));
    }
  }
});
