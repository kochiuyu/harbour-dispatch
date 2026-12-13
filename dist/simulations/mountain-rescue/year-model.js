/* Fictional service contracts, operating times and demand. Geography only sets a distance band. */
const RescueYear = (() => {
  'use strict';
  const budget = 100, horizon = 75, target = 45;
  const prices = {ground:20, scout:10, heli:40, evtol:30, command:10};
  const types = ['ground','scout','heli','evtol'];
  const codes = ['winter','spring','summer','autumn'];
  const order = ['lion-rock','tai-mo-shan','sai-kung','lantau-peak','sunset-peak','victoria-peak','dragons-back','pat-sin-leng'];
  function geography(extra, study) {
    const line = study.trails[0].line;
    const lion = {id:'lion-rock', names:{en:'Lion Rock','zh-HK':'獅子山','zh-CN':'狮子山'},
      source:'Harbour Dispatch · Lion Rock A · OpenStreetMap', point:line[Math.floor(line.length/2)], line};
    const regions = [lion,...extra].sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id));
    if (regions.length !== order.length || regions.some((r,i)=>r.id!==order[i])) throw Error('Incomplete regional study');
    return regions;
  }
  const count = (plan,key) => Array.isArray(plan[key]) ? plan[key].length : plan[key];
  const cost = plan => Object.keys(prices).reduce((sum,key)=>sum+prices[key]*count(plan,key),0);
  function valid(plan,regions,limit=budget) {
    return ['ground','scout'].every(k=>Array.isArray(plan[k]) && plan[k].length &&
      Array.from(plan[k]).every(i=>Number.isInteger(i) && i>=0 && i<regions.length)) &&
      ['heli','evtol','command'].every(k=>Number.isInteger(plan[k]) && plan[k]>=0) &&
      plan.command<=1 && cost(plan)<=limit;
  }
  function preset(key) {
    const base = {ground:[0,3],scout:[0,3],heli:0,evtol:0,command:0};
    switch(key) {
      case 'network': return {...base,ground:[0,3,2,7]};
      case 'rotor': return {...base,heli:1};
      case 'electric': return {...base,evtol:1,command:1};
      case 'reserve': return {...base,ground:[0,3,2],scout:[0],evtol:1};
      default: throw Error('Unknown service plan');
    }
  }
  // A year is fixed before staffing. Eight places appear once each, plus clustered calls.
  // Each scenario number recreates the whole draw, including eligibility and opening times.
  function draw(number=1) {
    if (!Number.isInteger(number)||number<1||number>9999) throw Error('Invalid year number');
    let state = number;
    function roll(n) {
      state = (Math.imul(1664525,state) + 1013904223) >>> 0;
      return Math.floor(state / 4294967296 * n);
    }
    function shuffled(list) {
      for (let i=list.length-1;i>0;i--) {
        const j=roll(i+1);
        [list[i],list[j]]=[list[j],list[i]];
      }
      return list;
    }
    const sites = shuffled(order.map((_,i)=>i));
    const counts = shuffled([3,4,4,5]);
    // Dispatch windows: 2 either aircraft, 1 helicopter only, 0 no new air jobs.
    const forecasts = [[2,1,2],[1,0,2],[0,0,1],[2,2,1]];
    const shifts = codes.map((season,i)=>{
      const focus=sites[2*i], other=sites[2*i+1];
      const windows=forecasts[i].map((level,j)=>Object.freeze({level,at:j===0?0:j===1?15+roll(8):36+roll(9)}));
      const calls=Array.from({length:counts[i]},(_,j)=>Object.freeze({
        id:'ABCDE'[j],at:j===0?0:[0,3,11,18,26][j]+roll(4),
        region:j===0||j===2?focus:j===1?other:roll(order.length),
        air:j===0||j>1&&roll(3)!==0
      }));
      return Object.freeze({season,focus,windows:Object.freeze(windows),calls:Object.freeze(calls)});
    });
    return Object.freeze({number,shifts:Object.freeze(shifts)});
  }
  function travel(regions,home,dest) {
    if(home===dest) return 0;
    const [x,y]=regions[home].point,[u,v]=regions[dest].point;
    return Math.hypot(x-u,y-v)<=12000?1:2;
  }
  function minutes(kind,band,support) {
    if(kind==='heli') return 14;
    if(kind==='evtol') return 11;
    const scout=kind==='scout';
    const base=scout?[8,13,19]:[23,33,45];
    return base[band]-(support&&band>0?(scout?4:8):0);
  }
  const levelAt=(shift,t)=>shift.windows.findLast(w=>w.at<=t).level;
  const ready=(kind,level)=>kind==='heli'?level>=1:kind==='evtol'?level===2:true;
  const active=(job,t)=>job.start<=t && job.end>t;
  function roster(plan) {
    return types.flatMap(kind=>Array.from({length:count(plan,kind)},(_,i)=>({
      kind, home:plan[kind][i]??null, number:i+1, jobs:[], busy:0, blocked:0
    })));
  }
  function shiftRun(plan,regions,shift) {
    const units=roster(plan), calls=shift.calls.map(c=>({...c})), changes=new Set([0,horizon]);
    function assign(c,t,search,level) {
      let best=null;
      for(const unit of units) {
        if ((unit.kind==='scout')!==search || unit.jobs.at(-1)?.end>t) continue;
        if (unit.home==null && (!c.air||!ready(unit.kind,level))) continue;
        const band=unit.home==null ? null : travel(regions,unit.home,c.region);
        const length=minutes(unit.kind,band,plan.command);
        if (!best || length<best.length) best={unit,length};
      }
      if (!best) return;
      const {unit,length}=best;
      const job={id:c.id,region:c.region,kind:unit.kind,number:unit.number,home:unit.home,start:t,end:t+length};
      unit.jobs.push(job);
      if(search) c.search=job;
      else c.recovery=job;
      changes.add(t);
      if(job.end<=horizon) changes.add(job.end);
    }
    for(let t=0;t<horizon;t++) {
      const level=levelAt(shift,t);
      // Oldest eligible call first. Units return to their contracted region in the quoted service time.
      for(const c of calls) {
        if(c.at>t) continue;
        if(!c.search) assign(c,t,true,level);
        if(c.search?.end<=t && !c.recovery) assign(c,t,false,level);
      }
      for(const u of units) {
        if(u.jobs.at(-1)?.end>t) u.busy++;
        else if(!ready(u.kind,level)) u.blocked++;
      }
    }
    for(const u of units) u.idle=horizon-u.busy-u.blocked;
    for(const c of calls) {
      changes.add(c.at);
      const found=c.search?.end<=horizon?c.search.end:null;
      const done=c.recovery?.end<=horizon?c.recovery.end:null;
      c.locate=found==null?null:found-c.at;
      c.elapsed=done==null?null:done-c.at;
      c.wait=(c.search?.start??horizon)-c.at+(found==null?0:(c.recovery?.start??horizon)-found);
      c.onTime=c.elapsed!=null && c.elapsed<=target;
    }
    for(const w of shift.windows) changes.add(w.at);
    return {...shift,units,calls,events:[...changes].sort((a,b)=>a-b),...stats(calls)};
  }
  function status(c,t) {
    if(c.at>t) return null;
    if(!c.search||t<c.search.start) return {phase:'searchWait',progress:0,wait:t-c.at};
    if(active(c.search,t)) return {phase:'searching',job:c.search,progress:(t-c.search.start)/(c.search.end-c.search.start)};
    if(!c.recovery||t<c.recovery.start) return {phase:'queued',progress:1,wait:t-c.search.end};
    if(active(c.recovery,t)) return {phase:'recovering',job:c.recovery,progress:(t-c.recovery.start)/(c.recovery.end-c.recovery.start)};
    return {phase:'complete',progress:1};
  }
  function stats(calls) {
    const mean=key=>{
      const sample=calls.filter(c=>c[key]!=null);
      return sample.length?sample.reduce((sum,c)=>sum+c[key],0)/sample.length:null;
    };
    return {total:calls.length, onTime:calls.filter(c=>c.onTime).length,
      unmet:calls.filter(c=>c.elapsed==null).length, locate:mean('locate'), elapsed:mean('elapsed'),
      longest:Math.max(0,...calls.map(c=>c.wait)), waited:calls.filter(c=>c.wait>0).length};
  }
  function run(plan,regions,year,limit=budget) {
    if(!valid(plan,regions,limit)) throw Error('Invalid annual contract');
    const shifts=year.shifts.map(shift=>shiftRun(plan,regions,shift));
    const calls=shifts.flatMap(s=>s.calls);
    const sampled=horizon*shifts.length;
    const units=roster(plan);
    // Contract charged once. Time shares across the sample partition the same cost.
    const activity=regions.map(()=>0);
    for(const [i,u] of units.entries()) {
      for(const shift of shifts) {
        const row=shift.units[i];
        u.busy+=row.busy;
        u.blocked+=row.blocked;
        for(const job of row.jobs) activity[job.region]+=prices[u.kind]*(Math.min(job.end,horizon)-job.start)/sampled;
      }
      u.idle=sampled-u.busy-u.blocked;
    }
    const share=field=>units.reduce((v,u)=>v+prices[u.kind]*u[field]/sampled,0);
    const byRegion=regions.map((r,i)=>({id:r.id,activity:activity[i],...stats(calls.filter(c=>c.region===i))}));
    return {year,shifts,units,sampled,byRegion,plan:{...plan,ground:[...plan.ground],scout:[...plan.scout]},
      paid:cost(plan),spent:share('busy'),standby:share('idle'),blocked:share('blocked'),
      support:prices.command*plan.command,...stats(calls)};
  }
  function backup(result,regions,region) {
    const plan={...result.plan,ground:[...result.plan.ground,region]};
    return run(plan,regions,result.year,budget+prices.ground);
  }
  return {budget,horizon,target,prices,types,order,geography,cost,count,valid,preset,draw,travel,minutes,levelAt,ready,
    active,shiftRun,status,run,backup,roster,stats};
})();
if(typeof module!=='undefined') module.exports=RescueYear;
