/* Short, portable decision logs. Never trust saved HTML or totals. Replay against classroom rules. */
const RescueClassModel=((L,Y,D,M,regions)=>{
  'use strict';
  const format='harbour-rescue/1';
  const check=x=>{if(!x)throw Error('Invalid classroom record')};
  const whole=(x,lo,hi)=>Number.isInteger(x)&&x>=lo&&x<=hi;
  const alias=x=>typeof x==='string'&&/^[A-Z0-9][A-Z0-9_-]{0,11}$/.test(x);
  const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const kinds=['lion','annual','days'];
  function roster(kind,p,cap,planning=false){
    const lion=kind==='lion',model=lion?L:Y;
    const plan={};
    for(const k of Object.keys(model.prices)){
      const v=p[k];
      if(!lion&&['scout','ground'].includes(k)){
        check(Array.isArray(v)&&v.length<=10&&v.every(i=>whole(i,0,7)));
        plan[k]=v.slice();
      }else{
        check(whole(v,0,k==='command'?1:10));
        plan[k]=v;
      }
    }
    check(model.cost(plan)<=cap&&(planning||(lion?L.valid(plan,cap):Y.valid(plan,regions,cap))));
    return plan;
  }
  function lionScenario(v){
    const {mode,forecast,sky,calls}=v;
    check(['clear','closed','lifting','chance'].includes(forecast));
    const draw=L.draw(mode,forecast,()=>0);
    check(calls===draw.calls||mode==='blind'&&calls===2);
    check(forecast==='chance'?['clear','closed'].includes(sky):sky===forecast);
    return {mode,forecast,sky,calls};
  }
  function lionLog(state){
    return {kind:'lion',plan:state.plan,cap:state.cap,scenario:state.scenario,now:state.now,manual:state.manual,
      orders:state.events.filter(e=>['hold','recovering'].includes(e.action)).map(e=>[e.at,e.kind||'hold'])};
  }
  function daysLog(state,mission){
    return {kind:'days',plan:state.plan,number:state.scenario.number,season:state.scenario.season,
      mission:mission?.id??null,now:state.now??D.end,orders:state.orders};
  }
  const annualLog=(p,n)=>({kind:'annual',plan:p,number:n});
  function replay(input,planning=false){
    const {kind,now,orders}=input;
    check(kinds.includes(kind));
    if(kind==='lion'){
      const cap=input.cap;
      check(cap===10||cap===14);
      const plan=roster(kind,input.plan,cap,planning);
      const scenario=lionScenario(input.scenario);
      if(planning)return {plan,cap,scenario};
      check(whole(now,0,L.duration)&&typeof input.manual==='boolean'&&Array.isArray(orders)&&orders.length<=4);
      const s=L.create(plan,cap,scenario);
      for(const [at,via] of orders){
        check(whole(at,s.now,now)&&['hold','ground','air'].includes(via));
        while(s.now<at)check(L.step(s));
        L.dispatch(s,via);
      }
      while(s.now<now)check(L.step(s));
      check(input.manual||!L.pending(s));
      s.manual=input.manual;
      return {s,plan,scenario,cap,r:L.ended(s)?L.report(s):null,log:lionLog(s)};
    }
    const year=Y.draw(input.number);
    if(kind==='annual'){
      const plan=roster(kind,input.plan,Y.budget,planning);
      return {year,plan,cap:Y.budget,r:planning?null:Y.run(plan,regions,year),log:annualLog(plan,input.number)};
    }
    const mission=M.list.find(m=>m.id===input.mission);
    check(input.mission===null||mission&&mission.season===input.season&&mission.number===input.number);
    const scenario=D.draw(input.number,input.season);
    const cap=mission?.limit??Y.budget;
    const plan=roster(kind,input.plan,cap,planning);
    if(planning){
      check(!mission?.start);
      return {mission,plan,scenario,cap};
    }
    check(whole(now,mission?.start||0,D.end)&&Array.isArray(orders)&&orders.length<=512);
    for(const o of orders){
      check(whole(o.time,0,now)&&whole(o.unit,0,11)&&(o.call===null||whole(o.call,0,scenario.calls.length-1)));
    }
    if(mission?.start){
      const start=M.begin(mission,regions);
      check(equal(start.plan,plan)&&equal(start.orders,orders.filter(o=>o.time<mission.start)));
    }
    const s=M.rewind({plan,scenario,orders},regions,{count:orders.length,time:now});
    check(equal(s.orders,orders)&&s.orders.every(o=>o.auto===undefined||typeof o.auto==='boolean'));
    return {mission,s,plan,scenario,cap,r:now===D.end?D.report(s):null,log:daysLog(s,mission)};
  }
  function metrics(r){
    const calls=r.calls||r.shifts.flatMap(s=>s.calls);
    return {onTime:r.onTime,total:calls.length,unmet:r.awaiting??r.unmet,longest:r.longest,paid:r.paid,
      coverage:r.byRegion?r.byRegion.filter(b=>b.onTime>0).length:null};
  }
  function key(log){
    const v=log.scenario;
    if(log.kind==='lion')return ['lion',v.mode,v.forecast,v.sky,v.calls,log.cap].join('/');
    return [log.kind,log.number,log.season||'',log.mission||''].join('/');
  }
  // A different roster with the same realised demand and availability. Both use automatic dispatch.
  function analyse(log){
    const {r,plan,cap,mission,scenario,year}=replay(log);
    check(r);
    const lion=log.kind==='lion',annual=log.kind==='annual';
    const alt=lion?L.presets[plan.air?'ground':'mixed']:
      mission?.id==='budget'?M.preset(plan.heli?'network':'rotor'):Y.preset(plan.heli?'network':'rotor');
    const auto=p=>lion?L.simulate(p,cap,scenario):annual?Y.run(p,regions,year):D.automatic(p,regions,scenario,cap);
    const baseline=auto(plan),other=auto(alt);
    const m=metrics(r),a=metrics(baseline),b=metrics(other);
    const target=lion?L.target:Y.target;
    const calls=r.calls||r.shifts.flatMap(s=>s.calls);
    const c=calls.find(v=>v.wait===m.longest);
    const answer=[m.total-m.onTime,Math.sign(b.onTime-a.onTime)+1,1];
    return {m,a,b,plan,alt,cap,target,mission,log,calls,c,answer,passed:mission?M.cleared(mission,r):null};
  }
  function score(data,answers){
    check(Array.isArray(answers)&&answers.length===3);
    const correct=answers.map((v,i)=>{
      check(whole(v,0,i===0?data.m.total:2));
      return v===data.answer[i];
    });
    return {correct,mark:correct.filter(Boolean).length};
  }
  function verify(raw){
    check(raw.format===format&&raw.type==='report'&&alias(raw.team));
    check(typeof raw.note==='string'&&raw.note.trim().length>0&&raw.note.length<=800);
    const log=replay(raw.log).log;
    const data=analyse(log);
    const {correct,mark}=score(data,raw.answers);
    check(equal(data.m,raw.outcome)&&raw.mark===mark);
    const report={format,type:'report',team:raw.team,log,outcome:data.m,answers:raw.answers,mark,note:raw.note};
    return {team:raw.team,data,report,correct,mark,key:key(log)};
  }
  const criteria={
    onTime:(x,y)=>y.onTime-x.onTime,
    unmet:(x,y)=>x.unmet-y.unmet,
    longest:(x,y)=>x.longest-y.longest,
    paid:(x,y)=>x.paid-y.paid
  };
  function ranking(rows,k,metric='onTime'){
    check(Object.hasOwn(criteria,metric));
    const cmp=criteria[metric];
    const group=rows.filter(r=>r.key===k).sort((x,y)=>cmp(x.data.m,y.data.m)||x.team.localeCompare(y.team));
    let rank=1;
    return group.map((row,i)=>{
      if(i&&cmp(group[i-1].data.m,row.data.m)!==0)rank=i+1;
      return {...row,rank};
    });
  }
  return {format,kinds,check,whole,alias,roster,lionLog,annualLog,daysLog,replay,metrics,analyse,score,verify,key,ranking,regions,equal};
})(...(typeof module==='undefined'?[LionService,RescueYear,RescueDays,RescueMissions,
  RescueYear.geography(globalThis.RescueRegions,HarbourStudyData)]:[
  require('./service.js'),require('./year-model.js'),require('./days-model.js'),require('./missions.js'),
  require('./year-model.js').geography(require('./regions.js'),require('../../study-data.js'))]));
if(typeof module!=='undefined')module.exports=RescueClassModel;
