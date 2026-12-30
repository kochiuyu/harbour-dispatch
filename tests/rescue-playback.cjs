'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test'),vm=require('node:vm'),fs=require('node:fs');
const dir=__dirname+'/../dist/simulations/mountain-rescue/';
const source=f=>fs.readFileSync(dir+f+'.js','utf8');
const data=require('../dist/study-data.js');
function desk(mode,params='',lang='en',web=true,hot=true){
 const lion=mode==='lion',route=lion?'index':mode;
 const location=new URL((web?'http://127.0.0.1:8888/':'file:///desk/')+dir+route+'.html?'+params);
 const events={},nodes={},posts=[];
 let ticker=null,now=0;
 const noop=()=>{};
 function node(id){
  const x={id,dataset:{},contentWindow:{postMessage(m,origin){
    assert.equal(origin,web?location.origin:'*');
    assert.equal(m.type,lion?'lion-progress':'rescue-year');
    assert.ok(typeof m.playing==='boolean');
    assert.equal(m.playing,!!ticker);
    if(ticker)assert.equal(m.stepMs,ticker.ms);
    assert.ok(['ground','scout','helicopter','evtol',null].includes(m.kind));
    assert.ok(Number.isFinite(m.stepProgress)&&m.stepProgress>=0&&m.stepProgress<=1-m.progress+1e-10);
    if(!m.playing||!m.kind)assert.equal(m.stepProgress,0);
    if(m.phase==='searching')assert.equal(m.kind,'scout');
    if(m.phase==='recovering')assert.ok(m.kind&&m.kind!=='scout');
    if(!['searching','recovering'].includes(m.phase))assert.equal(m.kind,null);
    if(lion)assert.ok(typeof m.study==='boolean'&&typeof m.air==='boolean'&&[0,1].includes(m.trail));
    else assert.ok(m.line[m.vertex]&&m.label);
    posts.push(m);
  }},href:new URL('../../index.html',location).href,childNodes:[],innerHTML:'',textContent:'',
  addEventListener:(e,fn)=>{(events[id+':'+e]??=[]).push(fn)},scrollIntoView:noop,
  focus(){if(this.owner)doc.activeElement=this},insertAdjacentHTML:noop,
  setAttribute:noop,contains:el=>!!el&&el.owner===id&&el.markup===x.innerHTML,
  querySelector(q){
    if(q==='.clock > .actions + small')return $('watch-prompt');
    const name=q.match(/^\[data-do="([^"]+)"\]$/)?.[1];
    const el=node('element');
    if(name&&x.innerHTML.includes('data-do="'+name+'"'))Object.assign(el,{owner:id,markup:x.innerHTML,dataset:{do:name}});
    return el;
  },querySelectorAll:()=>[],replaceChildren:noop,
  getBoundingClientRect:()=>({top:0}),valueAsNumber:1,checkValidity:()=>true,value:({team:'A',season:'winter'})[id]};
  x.content=x;return x;
 }
 const $=id=>nodes[id]??=node(id),doc=$('document'),win=$('window');
 doc.documentElement={lang};doc.body=node('body');doc.getElementById=$;doc.createElement=node;win.scrollTo=noop;
 const ctx=vm.createContext({URL,document:doc,window:win,location,innerHeight:720,HarbourStudyData:data,
  performance:{now:()=>now},setInterval(fn,ms){assert.equal(ticker,null);ticker={fn,ms};return 1},clearInterval(){ticker=null}});
 const scripts=lion?['service','copy','exercise']:['regions','year-model','year-copy',...(mode==='days'?['days-model','days-copy','missions','mission-copy','mission-view','days']:[]),'year'];
 for(const f of scripts)vm.runInContext(source(f),ctx,{filename:f+'.js'});
 const emit=(e,values)=>events[e].forEach(fn=>fn(values));
 const ready=()=>emit('window:message',{source:$('lesson-map').contentWindow,origin:location.origin,data:{type:lion?'lion-map-ready':'rescue-year-ready'}});
 if(hot)ready();
 const root=lion?'rescue':'year';
 const last=()=>posts.at(-1);
 return {prompt:()=>$('watch-prompt'),posts,ready,last,playing:()=>!!ticker,html:()=>$(lion?'desk':'year-desk').innerHTML,
  focus:()=>doc.activeElement?.dataset.do,map:()=>$('year-follow').innerHTML,outside(){doc.activeElement=$('language')},
  click(key){emit(root+':click',{target:{closest:()=>({dataset:{[lion?'act':'do']:key}})}});return last()},
  change(id,value,checked){emit(root+':change',{target:{id,value,checked}})},
  tick(n=1){for(let i=0;i<n;i++){assert.ok(ticker);now+=ticker.ms;ticker.fn()}return last()},
  finish(){let n=0;while(ticker&&n++<290)this.tick();assert.equal(ticker,null);return last()},
  hide(){doc.hidden=true;emit('document:visibilitychange')},seek(){emit('year:pointerdown',{target:{id:'minute'}})}};
}
for(const lang of ['en','zh-HK','zh-CN']){
 test('Region maps return keyboard focus to the chosen station in '+lang,()=>{
  const d=desk('year','year=1',lang,false,false);
  d.click('area-2');assert.equal(d.focus(),'close');
  assert.match(d.map(),/id="mapped-region"/);
  assert.match(d.map(),/aria-describedby="mapped-region"/);
  d.ready();assert.equal(d.focus(),'close');
  d.click('close');assert.equal(d.focus(),'area-2');
  d.click('area-7');assert.equal(d.focus(),'close');
  d.outside();d.ready();assert.equal(d.focus(),undefined);
  d.click('close');assert.equal(d.focus(),'area-7');
 });
 test('Mission 2 keeps the helicopter on 1A to completion, then finishes automatically '+lang,()=>{
  const d=desk('days','mission=reserve',lang);
  assert.equal(d.last().kind,null);const start=d.click('respond-4');
  assert.equal(start.kind,'helicopter');assert.equal(start.stepMs,320);assert.equal(start.stepProgress,1/14);
  for(let i=1;i<14;i++){const m=d.tick();assert.equal(m.label,'1A');assert.equal(m.progress,i/14)}
  assert.equal(d.tick().phase,'complete');d.finish();assert.match(d.html(),/class="annual-results days-results"/);assert.equal(d.last().playing,false);
 });
 test('Mission 4 reserve, pause on map, resume, reach 45 min, replay to 64 min '+lang,()=>{
  const d=desk('days','mission=local',lang,false);
  assert.equal(d.click('localBook-0').kind,null);assert.equal(d.tick(2).kind,null);
  const m=d.tick();assert.equal(m.kind,'ground');assert.equal(m.progress,0);assert.equal(m.stepProgress,1/23);
  assert.equal(d.tick(2).progress,2/23);assert.equal(d.click('mapplay').playing,false);
  assert.equal(d.click('mapplay').stepProgress,1/23);d.finish();
  assert.ok(d.posts.every(p=>p.label==='1C'));assert.equal(d.last().phase,'complete');
  assert.match(d.html(),/decision-stop[\s\S]*?<p id="local-timing">[^<]*<b>45/);
  d.click('restartLocal');assert.equal(d.click('localSend-2').stepProgress,1/45);
  d.finish();assert.match(d.html(),/decision-stop[\s\S]*?<p id="local-timing">[^<]*<b>64/);
  d.click('watchRun');d.finish();assert.match(d.html(),/class="annual-results days-results"/);
 });
}
test('Deferred map handshake does not consume the opening shot. No map never blocks play.',()=>{
 const d=desk('days','mission=reserve','en',true,false);
 d.click('respond-4');d.tick(160);d.ready();assert.equal(d.last().progress,0);assert.equal(d.tick().progress,1/14);
 const x=desk('days','mission=reserve','en',true,false);
 x.click('respond-4');x.tick(190);x.ready();assert.ok(x.last().progress>0);
 const y=desk('days','mission=reserve','en',true,false);
 y.click('respond-4');y.tick(4);y.click('skipLoading');y.tick(1);y.ready();assert.equal(y.last().progress,1/14);
});
test('Manual takeover, play until next decision and auto watch keep correct clock rates',()=>{
 const d=desk('days');d.click('commit');d.click('fill');d.click('play');assert.equal(d.last().stepMs,310);
 const a=d.last();assert.ok(a.playing&&a.kind);assert.equal(d.tick().progress,a.stepProgress);
 d.hide();assert.equal(d.last().playing,false);const m=d.click('watchRun');assert.equal(m.stepMs,320);
 assert.ok(Math.abs(d.tick().progress-m.progress-m.stepProgress)<1e-10);d.click('manual');assert.equal(d.last().playing,false);
 d.click('watchRun');d.finish();assert.match(d.html(),/class="annual-results days-results"/);
});
test('Annual eVTOL, automatic call continuity, pause on seek and replay',()=>{
 const d=desk('year');d.click('area-0');assert.equal(d.last().phase,'planning');d.click('close');d.click('preset-electric');d.click('commit');
 assert.equal(d.last().kind,'scout');d.click('play');assert.equal(d.last().stepMs,500);
 for(let i=0;i<22&&d.last().kind!=='evtol';i++)assert.equal(d.tick().label,'A');
 assert.equal(d.last().kind,'evtol');assert.equal(d.last().stepProgress,1/11);
 d.seek();assert.equal(d.last().playing,false);d.change('minute',0);assert.equal(d.last().progress,0);
 d.click('play');d.tick(2);d.click('report');assert.equal(d.last().playing,false);d.click('replay');d.click('commit');assert.equal(d.last().progress,0);
});
test('Lion Rock manual decision, helicopter and same-scenario replay',()=>{
 const d=desk('lion','','zh-HK',false);d.click('study');assert.equal(d.last().kind,null);d.click('start');assert.equal(d.last().kind,'scout');
 const a=d.click('play');assert.equal(a.stepMs,650);assert.equal(a.stepProgress,.1);
 d.tick(10);assert.equal(d.last().playing,false);assert.equal(d.last().kind,null);
 d.click('send-air');assert.equal(d.last().kind,'helicopter');assert.equal(d.last().air,true);
 d.click('play');d.tick(10);assert.equal(d.last().phase,'complete');d.click('restart');assert.equal(d.last().kind,'scout');
});
test('Lion Rock overlap, automatic dispatch, explicit follow and completion',()=>{
 const d=desk('lion');d.change('exercise','pair');d.change('outlook','clear');d.click('plan-ground');d.click('start');d.change('auto','',true);
 d.click('play');d.tick(15);assert.equal(d.last().trail,0);assert.equal(d.last().stepProgress,1/30);
 d.click('follow-1');assert.equal(d.tick().trail,1);d.tick(10);assert.equal(d.last().stepProgress,1/20);
 d.finish();assert.equal(d.last().kind,null);assert.equal(d.last().playing,false);
});

test('Mission 2 ground choice stays on its longer recovery without dispatching a second time',()=>{
 const d=desk('days','mission=reserve');d.click('respond-0');
 assert.equal(d.last().stepProgress,1/45);
 for(let i=1;i<=45;i++){const m=d.tick();assert.equal(m.label,'1A');assert.equal(m.progress,i/45)}
 assert.equal(d.last().phase,'complete');d.click('manual');assert.equal(d.last().playing,false);
});

test('Auto-watch offers map bypass at the clock and restores guidance when playback starts',()=>{
 for(const lang of ['en','zh-HK','zh-CN']){
  for(const path of ['ready','skip','timeout']){
   const d=desk('days','mission=local',lang,false,false);
   const prompt=d.prompt();
   prompt.textContent='Original guidance';
   d.click('localBook-0');
   assert.match(prompt.innerHTML,/role="status".*data-do="skipLoading"/);
   assert.ok(prompt.innerHTML.includes(require(dir+'year-copy.js').skipLoading[['en','zh-HK','zh-CN'].indexOf(lang)]));
   if(path==='ready')d.ready();
   if(path==='skip')d.click('skipLoading');
   if(path==='timeout')d.tick(188);
   assert.equal(prompt.dataset.waiting,undefined);
   assert.equal(prompt.textContent,'Original guidance');
   assert.ok(d.playing());
  }
 }
 const hot=desk('days','mission=local');
 hot.click('localBook-0');
 assert.equal(hot.prompt().innerHTML,'');
});
