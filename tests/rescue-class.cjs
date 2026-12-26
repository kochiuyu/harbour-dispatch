'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs');
const dir=__dirname+'/../dist/simulations/mountain-rescue/';
const [C,L,Y,D,M]=['class-model','service','year-model','days-model','missions'].map(n=>require(dir+n+'.js'));
const round=x=>JSON.parse(JSON.stringify(x));
function submit(log,team='A'){
  const a=C.analyse(log);
  return round({type:'report',format:C.format,team,log,outcome:a.m,answers:a.answer,mark:3,note:'Test report'});
}
function lion(plan,sky='closed',mode='pair',forecast=sky){
  const s=L.create(plan,L.cost(plan),L.draw(mode,forecast,()=>sky==='clear'?0:1),false);
  L.advance(s);return C.lionLog(s);
}
test('guided mission contrasts identical conditions, showing unmet calls and waiting separately',()=>{
  const log=lion(L.presets.mixed),a=C.analyse(log);
  assert.deepEqual([a.a.onTime,a.b.onTime,a.a.longest,a.b.longest,a.m.unmet],[0,1,15,0,0]);
  assert.deepEqual(a.answer,[2,2,1]);
  assert.deepEqual(C.analyse(lion(L.presets.mixed,'clear')).answer,[0,0,1]);
  assert.deepEqual(C.analyse(lion(L.presets.backup)).answer,[1,1,1]);
  const unserved=C.analyse(lion({ground:0,scout:1,air:2}));
  assert.deepEqual([unserved.m.unmet,unserved.answer[0]],[2,2]);
});
test('manual, held and automatic orders round-trip at every minute including a pending decision',()=>{
  const s=L.create(L.presets.mixed,10,L.draw('pair','lifting'));
  while(!L.ended(s)){
    const saved=round(C.lionLog(s));
    assert.deepEqual(round(C.replay(saved).s),round(s));
    if(L.pending(s))L.dispatch(s,s.now===10?'hold':s.now===20?'air':'ground');
    else L.step(s);
  }
  assert.deepEqual(C.verify(submit(C.lionLog(s))).data.m,C.metrics(L.report(s)));
});
test('restore incomplete rosters without accepting them for play',()=>{
  const log=C.annualLog({...Y.preset('rotor'),ground:[]},1);
  assert.equal(C.replay(log,true).plan.ground.length,0);
  assert.throws(()=>C.replay(log));
  assert.throws(()=>C.replay({...log,number:0},true));
});
test('regional reports distinguish years and compute the controlled comparison',()=>{
  for(const n of [1,42,9999]){
    const log=C.annualLog(Y.preset('rotor'),n);
    const row=C.verify(submit(log)),original=Y.run(log.plan,C.regions,Y.draw(n));
    assert.deepEqual(row.data.m,C.metrics(original));
    assert.deepEqual(row.data.a,row.data.m);
    assert.equal(row.data.b.onTime,Y.run(Y.preset('network'),C.regions,Y.draw(n)).onTime);
    assert.equal(row.data.m.total,original.total);
  }
});
for(const mission of M.list)test('resume '+mission.id+' with identical readiness, queues, appointments and final assessment',()=>{
  let s=M.begin(mission,C.regions);
  if(mission.id==='local')D.reserve(s,mission.call,0);
  if(mission.id==='handover')D.service(s,3);
  if(mission.id==='reserve')D.assign(s,0,0);
  const original=round(s.orders);
  const checkpoint=C.replay(round(C.daysLog(s,mission))).s;
  assert.deepEqual(checkpoint,s);
  D.advance(s,D.end,true);
  const uninterrupted=s;
  for(const until of [60,127,239,D.end]){
    D.advance(checkpoint,until,true);
    const restored=C.replay(round(C.daysLog(checkpoint,mission)));
    assert.deepEqual(restored.s,checkpoint);
    if(until===D.end)assert.deepEqual(restored.r,D.report(uninterrupted));
  }
  const input=submit(C.daysLog(uninterrupted,mission));
  const row=C.verify(input);
  assert.equal(row.mark,3);
  if(mission.id==='local')assert.equal(row.data.calls[2].elapsed,45);
  if(mission.start){
    const edit=round(input);edit.log.orders.shift();assert.throws(()=>C.verify(edit));
    assert.ok(original.length>0);
  }
});
test('cohorts separate cost ceiling, actual weather and initial forecast, with shared ranks and no combined score',()=>{
  const rows=[['D','mixed'],['B','ground'],['C','ground'],['E','backup']].map(([team,k])=>C.verify(submit(lion(L.presets[k]),team)));
  rows.push(C.verify(submit(lion(L.presets.mixed,'clear'),'A')));
  rows.push(C.verify(submit(lion(L.presets.mixed,'closed','pair','chance'),'F')));
  const ranked=C.ranking(rows,rows[0].key);
  assert.deepEqual(ranked.map(r=>[r.team,r.rank]),[['B',1],['C',1],['D',3]]);
  assert.deepEqual(C.ranking(rows,rows[0].key,'longest').map(r=>r.rank),[1,1,3]);
  assert.deepEqual(C.ranking(rows,rows[0].key,'paid').map(r=>r.rank),[1,1,1]);
});
test('reject tampered reports, invalid answers and impossible decisions',()=>{
  const source=submit(lion(L.presets.mixed));
  for(const change of [r=>r.outcome.onTime++,r=>r.mark=2,r=>r.answers[0]=-1,r=>r.team='<img>',
    r=>r.note='',r=>r.format='other',r=>r.log.orders[0][1]='air',r=>r.log.plan.ground=-1,
    r=>r.log.now=61,r=>r.log.scenario.sky='clear',r=>r.log.scenario.mode=['pair']]){
    const v=round(source);change(v);assert.throws(()=>C.verify(v));
  }
  const low={...source,answers:[0,0,0],mark:0};
  assert.equal(C.verify(low).mark,0);
  assert.equal(C.verify({...source,note:'<p>untrusted</p>'}).report.note,'<p>untrusted</p>');
});
test('every classroom tool is translated and present on all three lessons',()=>{
  const words=vm.runInNewContext(fs.readFileSync(dir+'class-copy.js','utf8')+'\nRescueClassCopy;');
  for(const [k,v] of Object.entries(words)){
    assert.equal(v.length,3);assert.ok(v.every(Boolean),k);
    assert.ok(v.slice(1).every(label=>/\p{Script=Han}/u.test(label)),k);
  }
  for(const page of ['index','year','days']){
    const html=fs.readFileSync(dir+page+'.html','utf8');
    for(const file of ['classroom.js','class-model.js','class-copy.js','class.css']){
      assert.equal(html.split(file+'?v=').length,2);
    }
  }
});
test('Lion Rock replay separates waiting from completion and marks unfinished calls',()=>{
  const src=fs.readFileSync(dir+'exercise.js','utf8');
  const previous=C.replay(lion(L.presets.mixed)).r,result=C.replay(lion(L.presets.backup)).r;
  const render=vm.runInNewContext('('+src.slice(src.indexOf('function lastRun()'),src.indexOf('function debrief()'))+')',
    {previous,result,text:k=>k,minutes:n=>n+' min',planName:()=>''});
  assert.match(render(),/B · late · 45 min · wait 15 min/);
  assert.match(render(),/B · onTime · 30 min · wait 0 min/);
  result.calls[1].elapsed=null;
  assert.match(render(),/B · help · wait/);
  assert.doesNotMatch(render(),/null min/);
});
test('teacher review lists only teams needing each question and escapes their labels',()=>{
  const src=fs.readFileSync(dir+'classroom.js','utf8');
  const review=vm.runInNewContext(src.slice(src.indexOf('const esc='),src.indexOf('const btn='))+
    src.slice(src.indexOf('function questionReview'),src.indexOf('function feedback'))+';questionReview',{t:k=>k});
  const group=[{team:'<A>',correct:[false,true]},{team:'Bravo',correct:[true,true]}];
  assert.match(review(group,0),/&#60;A&#62;.*why1/);
  assert.doesNotMatch(review(group,0),/Bravo|<A>/);
  assert.doesNotMatch(review(group,1),/details/);
});
test('mobile classroom controls reserve touch space and keyboard focus clearance',()=>{
  const css=fs.readFileSync(dir+'class.css','utf8').split('@media(max-width:680px)')[1];
  assert.match(css,/summary,.import\).*min-height:44px/);
  assert.match(css,/focus-visible.*scroll-margin-block/);
});
test('feedback separates completed late rescues from calls still awaiting help',()=>{
  const src=fs.readFileSync(dir+'classroom.js','utf8');
  const feedback=vm.runInNewContext(src.slice(src.indexOf('function choices'),src.indexOf('function readable'))+';feedback',{C,t:k=>k});
  for(const [plan,late,unmet] of [[L.presets.mixed,2,0],[{ground:0,scout:1,air:2},0,2]]){
    const data=C.analyse(lion(plan));
    assert.ok(feedback(data,data.answer).includes('late '+late+' + unmet '+unmet));
  }
});

test('practice previews recovery, total and margin without dispatching in each language',()=>{
  const src=fs.readFileSync(dir+'exercise.js','utf8');
  const words=vm.runInNewContext(fs.readFileSync(dir+'copy.js','utf8')+'\nLionCopy;');
  for(const lang of [0,1,2]){
    const text=k=>words[k][lang], minutes=n=>n+' '+text('min');
    const run=L.create(L.presets.mixed,10,L.draw('guided','clear'));
    L.advance(run);
    const before=JSON.stringify(run);
    const render=vm.runInNewContext('('+src.slice(src.indexOf('function firstShift()'),src.indexOf('function practiceAction'))+')',
      {L,practice:{run},text,minutes,time:String,icon:String,button:String,planName:String});
    const html=render();
    assert.ok(html.includes(text('elapsed')+' · '+minutes(40)+'<br>'+minutes(5)+' '+text('over')));
    assert.ok(html.includes(text('elapsed')+' · '+minutes(20)+'<br>'+minutes(15)+' '+text('early')));
    assert.equal(JSON.stringify(run),before);
    run.calls[0].ground=25;
    assert.ok(render().includes(minutes(35)+'<br>'+text('onTime')));
  }
});

test('practice handoff previews overlapping calls and forecast with a roster-specific question',()=>{
  const src=fs.readFileSync(dir+'exercise.js','utf8');
  const words=vm.runInNewContext(fs.readFileSync(dir+'copy.js','utf8')+'\nLionCopy;');
  for(const lang of [0,1,2]) for(const preset of ['mixed','ground']){
    const run=L.create(L.presets[preset],10,L.draw('guided','clear'));
    L.advance(run);
    L.dispatch(run,'ground');
    L.advance(run);
    const text=k=>words[k][lang], before=JSON.stringify(run);
    const render=vm.runInNewContext('('+src.slice(src.indexOf('function firstShift()'),src.indexOf('function practiceAction'))+')',
      {L,practice:{run},text,minutes:String,time:String,icon:String,button:String,planName:String});
    const html=render();
    for(const key of ['nextShift','pair','chance',preset==='mixed'?'practiceAir':'practiceGround']){
      assert.ok(text(key) && html.includes(text(key)) && html.indexOf(text(key))<html.indexOf('carry'));
    }
    assert.ok(!html.includes(text(preset==='mixed'?'practiceGround':'practiceAir')));
    assert.equal(JSON.stringify(run),before);
  }
});

test('retry dispatch from practice keeps the mixed roster and returns to the located hiker',()=>{
  const src=fs.readFileSync(dir+'exercise.js','utf8');
  const ctx={L,practice:{},text:String,minutes:String,time:String,icon:String,planName:String,
    button:k=>'['+k+']',render(){},desk:{querySelector:()=>({focus(){}}),scrollIntoView(){}}};
  vm.runInNewContext(src.slice(src.indexOf('function firstShift()'),src.indexOf('function rosterHint')),ctx);
  for(const kind of ['ground','mixed']){
    ctx.practiceAction('pick',kind);
    const before=JSON.stringify(ctx.practice.run);
    ctx.practiceAction('recover','ground');
    const html=ctx.firstShift();
    assert.equal(html.includes('[pick-mixed]'),kind==='mixed');
    assert.ok(html.includes('[practice]'));
    if(kind==='mixed'){
      ctx.practiceAction('pick','mixed');
      assert.equal(JSON.stringify(ctx.practice.run),before);
      assert.ok(ctx.firstShift().includes('recover-air'));
      ctx.practiceAction('recover','air');
      assert.ok(L.report(ctx.practice.run).calls[0].onTime);
    }
  }
});
