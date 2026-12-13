/* Fictional public-service goals. Every attempt uses the same three-day dispatch engine. */
const RescueMissions=((D,Y)=>{
  'use strict';
  const list=[
    {id:'handover',season:'spring',number:1,start:45,limit:100,goals:{unmet:0,longest:10}},
    {id:'reserve',season:'autumn',number:18,start:19,limit:100,goals:{unmet:0,coverage:5,onTime:7}},
    {id:'budget',season:'summer',number:1,start:0,limit:90,goals:{unmet:0,coverage:5,onTime:7}},
    {id:'local',season:'autumn',number:20,start:28,limit:100,roster:'network',call:2,goals:{unmet:0,onTime:6,longest:3}}
  ];
  function preset(name){
    const plan=Y.preset(name);
    switch(name){
      case 'rotor':plan.scout.pop();break;
      case 'network':plan.ground.pop();plan.command=1;break;
      case 'electric':plan.command=0;break;
      case 'reserve':plan.evtol=0;plan.scout.push(7,3);break;
    }
    return plan;
  }
  function begin(m,regions,plan){
    const contract=m.start?Y.preset(m.roster||'rotor'):plan||preset('network');
    const s=D.create(contract,regions,D.draw(m.number,m.season),m.limit);
    D.advance(s,m.start,true);
    return s;
  }
  function score(s){
    const arrived=s.calls.filter(c=>c.at<=s.now);
    const done=arrived.filter(c=>c.recovery?.end<=s.now);
    const timely=done.filter(c=>c.recovery.end-c.at<=Y.target);
    return {unmet:arrived.length-done.length,onTime:timely.length,coverage:new Set(timely.map(c=>c.region)).size,
      longest:Math.max(0,...arrived.map(c=>D.queue(c,s.now)))};
  }
  const pass=(key,value,target)=>['unmet','longest'].includes(key)?value<=target:value>=target;
  function cleared(m,r){
    return r.sampled===D.end && r.paid<=m.limit && r.scenario.season===m.season&&r.scenario.number===m.number&&
      Object.entries(m.goals).every(([k,v])=>pass(k,r[k],v));
  }
  // A marker points to the first order to discard. Ordering matters at simultaneous assignments.
  function markers(r,start=0){
    const points=[];
    function before(time,kind,call){
      const i=r.orders.findIndex(o=>o.time>=time);
      points.push({time,kind,call,count:i<0?r.orders.length:i});
    }
    before(start,'start',null);
    for(let t=D.shift;t<D.end;t+=D.shift)if(t>start)before(t,'handover',null);
    r.calls.forEach((c,i)=>{
      if(c.at>start&&(!c.search||c.search.start>c.at))before(c.at,'arrival',i);
      if(c.search?.end>start&&c.search.end<D.end&&(!c.recovery||c.recovery.start>c.search.end))before(c.search.end,'located',i);
    });
    r.orders.forEach(({time,unit,call,type},count)=>{
      if(time<start)return;
      const kind=type||(call===null?'break':r.units[unit].kind==='scout'?'search':'recover');
      points.push({time,count,unit,call,kind});
    });
    return points.sort((a,b)=>a.time-b.time||a.count-b.count);
  }
  function rewind(r,regions,point){
    const s=D.create(r.plan,regions,r.scenario);
    for(const o of r.orders.slice(0,point.count)){
      D.advance(s,o.time);
      if(o.type==='reserve')D.reserve(s,o.call,o.unit);
      else if(o.type==='cancel')D.cancel(s,o.call);
      else if(o.call===null)D.service(s,o.unit);
      else D.assign(s,o.call,o.unit,o.auto);
    }
    D.advance(s,point.time);
    return s;
  }
  // At review only, isolate one dispatch choice. All later assignments use the same policy.
  function alternatives(r,regions,p){
    if(p.call==null||p.kind==='cancel')return [];
    const state=rewind(r,regions,p),i=p.call;
    const choices=[...D.choices(state,i),...D.upcoming(state,i)];
    if(choices.length<2)return [];
    return choices.map(o=>{
      const s=rewind(r,regions,p);
      if(o.ready!=null)D.reserve(s,i,o.unit);else D.assign(s,i,o.unit);
      D.advance(s,D.end,true);
      const a=D.report(s);
      return {unit:o.unit,start:o.ready??p.time,elapsed:a.calls[i].elapsed,onTime:a.onTime,
        unmet:a.unmet,longest:a.longest,coverage:a.coverage};
    });
  }
  // Time spent on each phase, clipped at the observation horizon. Gaps include unanswered calls.
  function timeline(c){
    const at=t=>Math.min(D.end,t??D.end);
    const a=at(c.search?.start),b=at(c.search?.end),d=at(c.recovery?.start),e=at(c.recovery?.end);
    return [a-c.at,b-a,d-b,e-d];
  }
  function differences(base,r){
    return r.calls.map((c,i)=>{
      const a=base.calls[i];
      const rank=v=>v.elapsed==null?0:v.onTime?2:1;
      return {i,change:rank(c)-rank(a),a,c};
    }).filter(({a,c})=>a.elapsed!==c.elapsed||a.locate!==c.locate||a.wait!==c.wait||
      timeline(a).some((v,i)=>v!==timeline(c)[i]))
      .sort((x,y)=>Math.abs(y.change)-Math.abs(x.change)||x.i-y.i);
  }
  return {list,preset,begin,score,pass,cleared,markers,rewind,alternatives,timeline,differences};
})(typeof module==='undefined'?RescueDays:require('./days-model.js'),typeof module==='undefined'?RescueYear:require('./year-model.js'));
if(typeof module!=='undefined')module.exports=RescueMissions;
