const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'../dist/simulations/mountain-rescue');
const load=name=>require(path.join(root,name));
const M=load('missions'),Y=load('year-model'),D=load('days-model');
const regions=Y.geography(load('regions'),require('../dist/study-data'));
const [handover,reserve,budget]=M.list;
const finish=s=>{D.advance(s,D.end,true);return D.report(s);};
const metrics=r=>[r.onTime,r.unmet,r.longest,r.coverage,r.paid];
test('missions begin at real decision points without resetting the first orders',()=>{
  const first=M.begin(handover,regions),second=M.begin(reserve,regions);
  assert.equal(first.now,45);
  assert.equal(first.units[3].kind,'scout');
  assert.equal(first.units[3].number,2);
  assert.ok(D.canService(first,3));
  assert.equal(D.level(first),0);
  assert.deepEqual(M.score(first),{unmet:1,onTime:1,longest:0,coverage:1});
  assert.equal(second.now,19);
  assert.equal(second.calls[0].region,6);
  assert.equal(second.calls[1].air,false);
  assert.equal(second.calls[2].surge,true);
  assert.equal(second.calls[0].search.end,19);
  assert.deepEqual(D.choices(second,0).map(o=>o.unit),[4,0,1]);
  assert.deepEqual(M.score(second),{unmet:3,onTime:0,longest:14,coverage:0});
  assert.equal(M.cleared(reserve,second),false);
});
test('recharge clears the queue mission while reducing timely rescues',()=>{
  const s=M.begin(handover,regions),keep=finish(s);
  const resume=M.rewind(keep,regions,M.markers(keep,handover.start)[0]);
  D.service(resume,3);
  const charge=finish(resume);
  assert.equal(M.cleared(handover,keep),false);
  assert.equal(M.cleared(handover,charge),true);
  assert.deepEqual(metrics(keep),[6,1,21,4,100]);
  assert.deepEqual(metrics(charge),[5,0,9,4,100]);
  assert.deepEqual(M.differences(keep,charge).map(x=>[x.c.id,x.change]),[['2C',-1],['3C',1],['2B',0]]);
  assert.deepEqual(M.timeline(keep.calls[9]),[0,13,21,32]);
  assert.deepEqual(M.timeline(charge.calls[9]),[0,13,9,33]);
  assert.equal(keep.early,0);
  assert.equal(keep.scenario,charge.scenario);
  assert.equal(charge.early,1);
});
test('leaving a helicopter free can help later calls in another region',()=>{
  const a=M.begin(reserve,regions),b=M.begin(reserve,regions);
  D.assign(a,0,4);D.assign(b,0,0);
  const x=finish(a),y=finish(b);
  assert.deepEqual(metrics(x),[6,0,14,4,100]);
  assert.deepEqual(metrics(y),[7,0,14,5,100]);
  assert.deepEqual([0,3,4].map(i=>[x.calls[i].elapsed,y.calls[i].elapsed]),[[33,64],[64,40],[53,31]]);
  assert.equal(M.cleared(reserve,x),false);
  assert.equal(M.cleared(reserve,y),true);
  assert.equal(M.cleared(budget,y),false);
});
test('a 90-credit cap is enforced, with multiple feasible plans and a stationing solution',()=>{
  for(const k of ['network','rotor','electric','reserve']){
    const plan=M.preset(k);
    assert.equal(Y.cost(plan),90);
    assert.ok(Y.valid(plan,regions,90));
    assert.throws(()=>M.begin(budget,regions,Y.preset(k)));
  }
  const r=finish(M.begin(budget,regions));
  const p={...r.plan,ground:[0,2,5],scout:[3,7]};
  const b=finish(M.begin(budget,regions,p));
  assert.deepEqual(metrics(r),[7,1,11,5,90]);
  assert.deepEqual(metrics(b),[7,0,17,5,90]);
  assert.equal(M.cleared(budget,r),false);
  assert.equal(M.cleared(budget,b),true);
  assert.equal(M.cleared(budget,{...b,paid:100}),false);
  assert.equal(Y.budget,100);
});
test('all markers preserve exactly the earlier orders including same-minute assignments and maintenance',()=>{
  for(const m of M.list){
    const state=M.begin(m,regions);
    if(m===handover)D.service(state,3);
    if(m===reserve)D.assign(state,0,0);
    const r=finish(state);
    const snapshot=JSON.stringify(r);
    const points=M.markers(r,m.start);
    assert.ok(points.length>20);
    assert.equal(points[0].time,m.start);
    if(m===reserve)assert.deepEqual(points.slice(1,3).map(p=>[p.time,p.count]),[[19,2],[19,3]]);
    for(const p of points){
      const s=M.rewind(r,regions,p);
      assert.equal(s.now,p.time);
      assert.deepEqual(s.orders,r.orders.slice(0,p.count));
      assert.equal(s.scenario,r.scenario);
      for(const o of r.orders.slice(p.count)){
        D.advance(s,o.time);
        if(o.call===null)D.service(s,o.unit);else D.assign(s,o.call,o.unit,o.auto);
      }
      D.advance(s,D.end);
      assert.deepEqual(D.report(s),r);
    }
    assert.equal(JSON.stringify(r),snapshot);
  }
});
test('waiting without dispatch still creates retry points and accurately clipped timelines',()=>{
  const s=M.begin(budget,regions);
  D.advance(s,260);
  D.assign(s,0,3);
  D.advance(s,270);
  const r=D.report(s),points=M.markers(r);
  assert.ok(points.some(p=>p.kind==='arrival'&&p.call===1));
  assert.equal(points.filter(p=>p.kind==='handover').length,5);
  assert.deepEqual(M.timeline(r.calls[1]),[270-r.calls[1].at,0,0,0]);
  assert.equal(M.timeline(r.calls[0]).reduce((a,b)=>a+b),270);
  assert.equal(M.score(s).unmet,r.total);
  assert.equal(M.score(s).longest,r.longest);
  assert.deepEqual(M.differences(r,r),[]);
});
test('animated fast-forward matches automatic completion and all timelines balance',()=>{
  for(const m of M.list)for(const action of [false,true]){
    const s=M.begin(m,regions),start=s.now;
    if(action&&m===handover)D.service(s,3);
    if(action&&m===reserve)D.assign(s,0,0);
    const s2=M.begin(m,regions);
    if(action&&m===handover)D.service(s2,3);
    if(action&&m===reserve)D.assign(s2,0,0);
    const r=finish(s2);
    D.fill(s);
    while(s.now<D.end){
      D.advance(s,Math.min(D.end,s.now+4),true);
      if(s.now<D.end)D.fill(s);
      assert.ok(s.now>start);
      const score=M.score(s);
      assert.ok(score.onTime<=r.onTime&&score.longest<=r.longest&&score.coverage<=r.coverage);
    }
    assert.deepEqual(D.report(s),r);
    for(const [key,n] of Object.entries(M.score(s)))assert.equal(n,r[key]);
    for(const c of r.calls){
      const phases=M.timeline(c);
      assert.ok(phases.every(n=>n>=0));
      assert.equal(phases[0]+phases[2],c.wait);
      assert.equal(phases.reduce((a,b)=>a+b),c.elapsed??D.end-c.at);
    }
  }
});
test('three localised mission briefs, objectives and comparisons load before the dispatch desk',()=>{
  const base={...load('year-copy'),...load('days-copy')},copy=load('mission-copy');
  for(const [k,lines] of Object.entries(copy)){
    assert.ok(!(k in base),k);
    assert.equal(lines.length,3,k);
    assert.ok(lines.every(t=>t.trim()),k);
  }
  const text={...base,...copy};
  for(const m of M.list)for(const suffix of ['Title','Intro','Task','Reflect'])assert.ok(text[m.id+suffix]);
  for(const file of ['mission-view.js','days.js']){
    for(const match of fs.readFileSync(path.join(root,file),'utf8').matchAll(/\bt\('([a-zA-Z]+)'/g))assert.ok(text[match[1]],match[1]);
  }
  const html=fs.readFileSync(path.join(root,'days.html'),'utf8');
  let last=-1;
  for(const n of ['days-model','missions','mission-copy','mission-view','days','year']){
    const pos=html.indexOf('src="'+n+'.js?v=');
    assert.ok(pos>last,n);last=pos;
  }
});

test('Mission 04 shows the same deadline margin on dispatch cards and at the stop',()=>{
  const src=fs.readFileSync(path.join(root,'mission-view.js'),'utf8');
  const copy=load('mission-copy'),m=M.list.find(x=>x.id==='local'),s=M.begin(m,regions);
  const c=s.calls[m.call],before=JSON.stringify(s);
  for(const i of [0,1,2]){
    const t=k=>copy[k]?.[i]??k;
    const {localChoice,pausePanel,deadlineLabel}=require('node:vm').runInNewContext(
      src.slice(src.indexOf('function deadlineLabel'),src.indexOf('function dilemma('))+';({localChoice,pausePanel,deadlineLabel})',
      {D,Y,t,btn:(key,html)=>html,label:()=>'',short:String,money:String,min:String});
    const cards=localChoice(m,s);
    assert.ok(cards.includes(t('overBy')+' · 19'));
    assert.ok(cards.includes(t('rightOnTime')));
    assert.ok(cards.indexOf(t('overBy'))<cards.indexOf(t('rightOnTime')));
    assert.equal(deadlineLabel(Y.target-1),t('beforeDue')+' · 1');
    for(const o of [D.choices(s,m.call)[0],D.upcoming(s,m.call)[0]]){
      const result=pausePanel({...c,recovery:{start:o.ready??s.now,end:o.finish}});
      const margin=deadlineLabel(o.finish-c.at);
      assert.ok(cards.includes(margin)&&result.includes(margin));
    }
  }
  assert.equal(JSON.stringify(s),before);
});

test('mobile mission controls reserve touch space and visible keyboard focus',()=>{
  const css=fs.readFileSync(path.join(root,'days.css'),'utf8').split('@media screen and (max-width:820px)').at(-1);
  assert.match(css,/main button\[data-do\].*main #checkpoint \{\s*min-height:44px; min-width:44px; max-width:100%/);
  assert.ok(css.includes('main .forks button[data-do] { min-height:48px'));
  assert.ok(css.includes('.alternative,.retry-box>* { min-width:0; overflow-wrap:anywhere'));
  assert.match(css,/#checkpoint\):focus-visible \{\s*outline:3px solid/);
});

test('Mission 04 retry describes the current translated outcome and timing on each render',()=>{
  const src=fs.readFileSync(path.join(root,'mission-view.js'),'utf8');
  const copy=load('mission-copy'),m=M.list.find(x=>x.id==='local'),s=M.begin(m,regions);
  const c=s.calls[m.call];
  for(const i of [0,1,2]){
    const t=k=>copy[k]?.[i]??k;
    const panel=require('node:vm').runInNewContext(
      src.slice(src.indexOf('function deadlineLabel'),src.indexOf('function dilemma('))+';pausePanel',
      {D,Y,t,label:()=>'',short:String,min:String,btn:(key,words,style,attrs)=>key==='restartLocal'?attrs:''});
    for(const o of [D.choices(s,m.call)[0],D.upcoming(s,m.call)[0]]){
      const html=panel({...c,recovery:{start:o.ready??s.now,end:o.finish}});
      assert.ok(html.includes('aria-describedby="local-outcome local-timing"'));
      assert.ok(html.split('id="local-outcome"')[1].split('</div>')[0].includes(t(o.finish-c.at>Y.target?'overBy':'rightOnTime')));
      assert.ok(html.includes('id="local-timing">'+t('totalTime')+' <b>'+(o.finish-c.at)+'</b>'));
    }
  }
});
