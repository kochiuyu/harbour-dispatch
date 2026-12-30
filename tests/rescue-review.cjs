'use strict';
// End-to-end state transitions in the real lesson scripts, with no network or browser dependency.
const {test}=require('node:test'),assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const home=path.join(__dirname,'../dist/simulations/mountain-rescue');
const read=name=>fs.readFileSync(path.join(home,name),'utf8');
const model=name=>require(path.join(home,name+'.js'));
const C=model('class-model'),Y=model('year-model'),L=model('service');
const languages=['en','zh-HK','zh-CN'];
const clone=x=>JSON.parse(JSON.stringify(x));

function lion(lang='en',saved=null){
  let timer=null,dialog,bar,verified,slot=saved?JSON.stringify(saved):null;
  const nodes=new Map(),listeners=new Map(),noop=()=>{};
  const location=new URL('file:///Classroom/simulations/mountain-rescue/index.html?lang='+lang);
  const document={documentElement:{lang},activeElement:null};
  function node(id){
    if(nodes.has(id))return nodes.get(id);
    const n={id,dataset:{},innerHTML:'',textContent:'',open:false,loading:'lazy',
      href:new URL('../../Mountain-Rescue-Map.html',location).href,
      contentWindow:{postMessage:noop},setAttribute:noop,insertAdjacentHTML:noop,scrollIntoView:noop,
      getBoundingClientRect:()=>({top:16,bottom:505}),querySelector:query,querySelectorAll:()=>[],
      before(v){bar=v},append(v){dialog=v},showModal(){this.open=true},
      close(){this.open=false;emit(id,'close')},
      focus(){if(!dialog?.open||id.startsWith('class-'))document.activeElement=this},
      contains(x){return id==='desk'&&x?.inside===true},
      addEventListener(e,fn){const k=id+':'+e;listeners.set(k,[...listeners.get(k)||[],fn])}};
    nodes.set(id,n);
    return n;
  }
  function act(action){const n=node('action:'+action);n.id='';n.dataset.act=action;n.inside=true;return n}
  function query(q){
    if(q.includes('data-act='))return act(q.match(/data-act="([^"]+)/)[1]);
    if(q.includes('try-shift')&&!html().includes('try-shift'))return q.includes(',')?node('h2'):null;
    return q==='.class-bar'?bar:node(q);
  }
  function emit(id,e,data={}){for(const f of listeners.get(id+':'+e)||[])f(data)}
  const html=()=>node('desk').innerHTML;
  const active=()=>document.activeElement?.dataset.act||document.activeElement?.id;
  const buttons=()=>Array.from(html().matchAll(/data-act="([^"]+)"/g),m=>m[1]);
  Object.assign(document,{body:node('body'),getElementById:node,createElement:node,querySelector:query,
    querySelectorAll:()=>buttons().map(act),addEventListener:node('document').addEventListener});
  const window=Object.assign(node('window'),{innerHeight:844,scrollTo:noop,matchMedia:()=>({matches:true})});
  const ctx=vm.createContext({URL,document,window,location,LionService:L,LionCopy:model('copy'),
    RescueYearCopy:model('year-copy'),RescueDaysCopy:model('days-copy'),RescueYear:Y,
    RescueClassModel:{...C,verify(o){verified=C.verify(o);return verified}},
    localStorage:{getItem:()=>slot,setItem:(k,v)=>{slot=v}},
    setInterval(fn){assert.equal(timer,null);timer=fn;return 1},clearInterval(){timer=null}});
  for(const file of ['mission-copy.js','class-copy.js','classroom.js','exercise.js'])
    vm.runInContext(read(file),ctx,{filename:file});
  function click(key){
    assert.ok(buttons().includes(key),'No '+key+' action in '+buttons().join(', '));
    const target=act(key);target.focus();target.closest=()=>target;
    emit('rescue','click',{target});
    assert.doesNotMatch(html(),/NaN|undefined|Infinity/);
  }
  function school(key){
    const el=dialog.open?dialog:bar;
    assert.ok(el.innerHTML.includes('data-class="'+key+'"'),'Missing classroom action '+key);
    emit(el.id,'click',{target:{closest:()=>({dataset:{class:key}})}});
  }
  function choose(id,value,checked=false){const target=node(id);Object.assign(target,{value,checked});emit('rescue','change',{target})}
  function input(id,value){emit(dialog.id,'input',{target:{id,value}})}
  function begin(forecast='clear',mode='pair'){choose('exercise',mode);choose('outlook',forecast);click('start')}
  function finish(first='ground'){
    for(let i=0;i<20;i++){
      const opts=buttons();
      if(opts.includes('report')){click('report');return}
      if(opts.includes('send-'+first))click('send-'+first);
      else if(opts.includes('send-ground'))click('send-ground');
      else if(opts.includes('send-air'))click('send-air');
      else click('next');
    }
    assert.fail('Did not reach the debrief');
  }
  function save(){
    school('save');school('slot');
    if(dialog.innerHTML.includes('data-class="replace"'))school('replace');
    school('close');return JSON.parse(slot);
  }
  return {html,active,click,school,choose,input,begin,finish,save,node,buttons,bar,dialog,
    outside:()=>node('language').focus(),tick(n){while(n--){assert.ok(timer);timer()}},
    resume(){school('save');school('resume');return !dialog.open},
    report:()=>verified?.report,
    assess(mark=true){
      school('assess');
      [2,0,1].forEach((v,i)=>input('answer-'+i,String(v)));
      input('class-note','B waited for the ground team.');input('class-code','A1');
      if(mark)school('mark');
      school('close');
    }};
}

for(const [i,lang] of languages.entries()){
  const t=k=>model('copy')[k][i];
  test('First shift separates one-call practice and coached pair in '+lang,()=>{
    const d=lion(lang);
    assert.ok(d.html().includes(t('demand1'))&&!d.html().includes(t('demand2')));
    assert.ok(d.html().indexOf('data-act="practice"')<d.html().indexOf('data-act="challenge"'));
    assert.doesNotMatch(d.bar.innerHTML,/data-class="guide"/);
    d.click('practice');d.click('leave');
    assert.equal(d.active(),'practice');
    d.click('challenge');
    assert.match(d.html(),/value="pair" selected/);
    assert.match(d.html(),/value="closed" selected/);
    assert.ok(d.html().includes(t('demand2'))&&!d.html().includes(t('demand1')));
    d.click('single');
    assert.equal(d.active(),'practice');
    assert.match(d.html(),/value="guided" selected/);
    assert.match(d.html(),/value="clear" selected/);
  });
  test('A decision owns focus until a deliberate dispatch in '+lang,()=>{
    const d=lion(lang);
    d.begin();d.click('next');
    assert.equal(d.active(),'decision-heading');
    assert.deepEqual(d.buttons().filter(b=>b.startsWith('send-')),['send-air','send-ground']);
    assert.ok(d.html().indexOf('decision-heading')<d.html().indexOf('data-act="send-air"'));
    assert.ok(d.html().indexOf('data-act="send-ground"')<d.html().indexOf('class="decision-tools"'));
    assert.match(d.html(),/aria-describedby="decision-call decision-clock decision-left"/);
    assert.ok(d.html().includes(t('bringBack'))&&d.html().includes(t('leftNow').replace('{n}','25')));
    for(const time of [20,40])assert.ok(d.html().includes(t('finishAt'))&&d.html().includes(String(time)));
    assert.equal(d.node('terrain').hidden,true);
    assert.equal(d.node('lesson-map').loading,'lazy');
    const pending=d.save().state.log;
    assert.deepEqual(pending.orders,[]);assert.equal(pending.now,10);
    d.click('map');assert.equal(d.node('terrain').hidden,false);
    assert.equal(d.node('lesson-map').loading,'eager');
    d.click('send-ground');assert.equal(d.active(),'next');
    d.click('next');d.click('next');d.click('next');
    assert.equal(d.active(),'decision-heading');
    assert.deepEqual(d.buttons().filter(b=>b.startsWith('send-')),['send-ground']);
    d.click('send-ground');d.click('next');assert.equal(d.active(),'report');
  });
  test('The decision explains grounded and unstaffed aircraft in '+lang,()=>{
    for(const [sky,hint] of [['clear','canFly'],['closed','cannotFly'],['none','noAircraft']]){
      const d=lion(lang);
      if(sky==='none')d.click('plan-ground');
      d.begin(sky==='none'?'clear':sky);d.click('next');
      const question=d.html().split('id="decision-left"')[1].split('</div>')[0];
      assert.ok(question.includes(t(hint)),question);
      assert.equal(d.buttons().includes('send-air'),sky==='clear');
      assert.equal(d.active(),'decision-heading');
      if(lang==='en')assert.ok(d.html().includes('Finish at minute 40'));
    }
  });
  test('Replay preserves the assessed dispatch through a mid-call save in '+lang,()=>{
    const d=lion(lang);d.begin();d.finish();d.assess();
    d.click('retry');
    assert.equal(d.active(),'decision-heading');
    const save=d.save();
    assert.equal(save.draft,null);assert.ok(save.firstDraft.marked);
    assert.deepEqual(save.state.log.orders,[]);
    assert.deepEqual(save.state.prior.orders,[[10,'ground'],[40,'ground']]);
    for(const key of ['cap','scenario','plan'])assert.deepEqual(save.state.log[key],save.state.prior[key]);
    const r=lion(lang,save);
    assert.ok(r.resume());assert.equal(r.active(),'decision-heading');
    r.finish('air');
    assert.match(r.html(),/timely-diff[^]*?0 \/ 2[^]*?2 \/ 2/);
    assert.ok(r.html().includes('B · '+t('wait'))&&r.html().includes(t('compareQuestion')));
    const end=r.save(),m=C.analyse(end.state.log).m;
    assert.deepEqual([m.onTime,m.longest],[2,0]);
    assert.deepEqual(end.firstDraft,save.firstDraft);
    const a=lion(lang,end);assert.ok(a.resume());a.school('assess');
    assert.ok(a.dialog.innerHTML.includes(end.firstDraft.note));
    assert.doesNotMatch(a.dialog.innerHTML,/id="answer-0"/);
    a.school('add');const report=a.report();
    assert.deepEqual([report.mark,report.outcome.onTime,report.outcome.longest],[3,0,15]);
    assert.deepEqual(clone(report.log),save.state.prior);
    assert.doesNotThrow(()=>C.verify(report));
  });
  test('All four annual plans forecast the same totals as their stations in '+lang,()=>{
    const source=read('year.js'),words=model('year-copy'),tr=k=>words[k][i],plan=Y.preset('rotor');
    const params={Y,plan,regions:C.regions,days:null,year:Y.draw(1),t:tr,min:n=>n+' '+tr('min'),short:String,
      names:['network','rotor','electric','reserve'],preset:k=>Y.preset(k),pressed:String,btn:(k,x)=>k+x};
    vm.runInNewContext(source.slice(source.indexOf('function prediction('),source.indexOf('function budgetFeedback(')),params);
    const cards=params.rosterChoices();
    assert.equal((cards.match(/coverage-figure/g)||[]).length,10);
    for(const [k,regions,hot] of [['rotor',2,0],['network',4,2],['electric',5,2],['reserve',3,1]]){
      const roster=Y.preset(k);
      assert.ok(cards.includes(params.groundFigures(roster)));
      const totals=params.groundCounts(params.stationTotals(roster));
      assert.deepEqual([totals.coveredRegions,totals.coveredHotspots],[regions+' / 8',hot+' / 4']);
    }
    const before=params.stationTotals();plan.ground[0]=2;
    const moved=params.stationChange(before);
    assert.ok(moved.includes('2 / 8')&&moved.includes('0 / 4 → 1 / 4'));
    assert.ok(moved.includes('31 → 53')&&moved.includes('64 → 42'));
    plan.scout=[];
    assert.ok(params.groundFigures(plan).includes(tr('required')));
    assert.doesNotMatch(params.groundFigures(plan),/NaN|Infinity|0 \/ 8/);
    params.days={};params.presetKey=k=>k;
    assert.doesNotMatch(params.rosterChoices(),/coverage-figure|ground-totals/);
  });
}

test('Playback returns to the question but respects focus outside the desk',()=>{
  const d=lion();d.begin();d.click('play');d.tick(10);
  assert.equal(d.active(),'decision-heading');
  const other=lion();other.begin();other.click('play');other.tick(4);other.outside();other.tick(6);
  assert.equal(other.active(),'language');
  assert.ok(other.buttons().includes('send-air'));
  assert.deepEqual(other.save().state.log.orders,[]);
});
test('A weather hold can be replaced, a fully grounded roster offers no impossible retry',()=>{
  const d=lion();d.begin('lifting');d.click('next');
  assert.deepEqual(d.buttons().filter(b=>b.startsWith('send-')),['send-ground','send-hold']);
  d.click('send-hold');d.finish('air');d.click('retry');
  const rerun=d.save().state;
  assert.equal(rerun.log.now,10);assert.equal(rerun.log.scenario.sky,'lifting');
  assert.equal(rerun.log.orders.length,0);
  assert.deepEqual(rerun.prior.orders[0],[10,'hold']);
  const fail=lion();fail.choose('outlook','closed');fail.click('minus-ground');fail.click('start');fail.finish();
  assert.equal(fail.buttons().includes('retry'),false);
  assert.equal(fail.buttons().includes('replay'),true);
});
test('A fresh assessment uses the replay if no answer was started on the first run',()=>{
  const d=lion();d.begin();d.finish();d.click('retry');d.finish('air');d.assess();
  const record=d.save();
  assert.equal(record.firstDraft,undefined);assert.equal(record.draft.marked,true);
  assert.equal(C.analyse(record.state.log).m.onTime,2);
  d.click('retry');d.finish('ground');d.click('retry');
  const again=d.save();
  assert.equal(C.analyse(again.state.prior).m.onTime,2);
  assert.ok(again.firstDraft.marked);
  d.click('replan');const replan=d.save();
  assert.equal(replan.firstDraft,undefined);
  assert.equal(replan.state.scene,'management');
});
test('Draft answers stay editable, new conditions reject a mismatched assessment',()=>{
  const d=lion();d.begin();d.finish();d.assess(false);d.click('retry');
  const saved=d.save(),r=lion('en',saved);
  assert.ok(r.resume());r.finish('air');r.school('assess');
  assert.match(r.dialog.innerHTML,/id="answer-0"/);
  assert.ok(r.dialog.innerHTML.includes(saved.firstDraft.note));
  for(const change of [
    v=>v.state.log.cap=14,v=>v.state.locked=false,v=>v.state.log.plan={...L.presets.ground},
    v=>v.state.prior.orders[0][0]=2,v=>v.state.prior=null,v=>v.state.prior.scenario.sky='closed',
    v=>v.firstDraft.answers=[1,3,0],v=>v.firstDraft.note='x'.repeat(801),v=>v.draft=v.firstDraft
  ]){
    const v=clone(saved);change(v);
    const bad=lion('en',v);assert.equal(bad.resume(),false);
    assert.ok(bad.buttons().includes('practice'));
  }
});
test('A replay keeps a 14-credit contract and a randomly drawn scenario',()=>{
  const d=lion();d.begin('chance','blind');d.finish();d.click('extra');d.click('start');d.finish();
  d.click('retry');
  const {log,prior}=d.save().state;
  assert.equal(log.cap,14);assert.deepEqual(log.plan,prior.plan);
  assert.deepEqual(log.scenario,prior.scenario);assert.equal(log.scenario.mode,'blind');
  assert.deepEqual(log.orders,[]);
});

function boot(page,lang,failure){
  const source=read(page+'.html').match(/<script>([\s\S]*?)<\/script>/)[1];
  const events={},url='file:///class/simulations/mountain-rescue/'+page+'.html?lang='+lang+'&roster=63-03-1-0-0&year=17&season=spring&mission=local';
  const window={addEventListener(k,fn){events[k]=fn},removeEventListener(k){delete events[k]}};
  const anchor={href:'',addEventListener(k,fn){this[k]=fn}},panel={hidden:true};
  const pick={value:'en',setAttribute(k,v){this[k]=v},addEventListener(k,fn){this[k]=fn}};
  const root={setAttribute(k,v){this[k]=v},removeAttribute(k){delete this[k]}};
  const document={addEventListener:window.addEventListener,documentElement:root,
    querySelector:q=>({textContent:'language-'+root.lang}),
    getElementById:k=>({'lesson-status':panel,language:pick,'lesson-retry':anchor})[k]};
  let late,reloads=0;
  vm.runInNewContext(source,{window,document,URL,location:{href:url,reload(){reloads++}},
    setTimeout(fn){late=fn},clearTimeout(){}});
  if(failure==='slow')late();
  if(failure==='exception')events.error({target:window,filename:'lesson.js'});
  else if(failure)events.error({target:{matches:q=>q.includes(failure)}});
  window.RescueBoot.ready=failure!=='missing-init';
  events.DOMContentLoaded();
  return {state:window.RescueBoot,url,root,anchor,panel,pick,reloads:()=>reloads};
}
for(const page of ['index','year','days'])test('Independent load recovery for '+page+' preserves the entire local request',()=>{
  for(const lang of languages){
    for(const failure of ['script','link','exception','missing-init']){
      const b=boot(page,lang,failure);
      assert.equal(b.panel.hidden,false);assert.equal(b.root.lang,lang);
      assert.equal(b.pick['aria-label'],'language-'+lang);
      assert.equal(b.anchor.href,b.url);
      let prevented=false;b.anchor.click({preventDefault(){prevented=true}});
      assert.equal(b.reloads(),1);assert.ok(prevented);
      b.pick.value='zh-CN';b.pick.change();
      assert.equal(b.anchor.href,b.url.replace('lang='+lang,'lang=zh-CN'));
    }
    for(const optional of [null,'iframe','img','slow']){
      const b=boot(page,lang,optional);
      assert.equal(b.state.failed,false);assert.equal(b.panel.hidden,true);
      assert.ok(!('data-rescue-error' in b.root));
    }
  }
});
test('All entry pages use the same early recovery guard and localized text',()=>{
  const entries=['index','days','year'].map(p=>read(p+'.html'));
  assert.equal(new Set(entries.map(html=>html.match(/<script>([\s\S]*?)<\/script>/)[1])).size,1);
  for(const html of entries){
    assert.ok(html.indexOf('window.RescueBoot')<html.indexOf('<link rel="stylesheet"'));
    const region=html.match(/<section hidden id="lesson-status"[\s\S]*?<\/section>/)[0];
    for(const lang of languages)assert.equal(region.split('data-copy="'+lang+'"').length,3);
  }
});
