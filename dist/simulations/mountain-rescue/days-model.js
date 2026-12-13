/* Three compressed classroom days. All durations and resource rules are fictional. */
const RescueDays = (Y => {
  'use strict';
  const shift=45, day=2*shift, end=3*day;
  const seasons=['winter','spring','summer','autumn'];
  const downtime={ground:12,scout:8,heli:16,evtol:16};
  const clonePlan=p=>({...p,ground:[...p.ground],scout:[...p.scout]});
  function draw(number,season) {
    const index=seasons.indexOf(season);
    if(index<0)throw Error('Unknown season');
    const year=Y.draw(number);
    let seed=number*91+index*311;
    function roll(n){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return Math.floor(seed*n/4294967296);
    }
    // Two distinct places per original shift, rotated for a new seasonal hotspot.
    const sites=Array.from({length:4},(_,i)=>year.shifts[(i+index)%4]).flatMap(s=>s.calls.slice(0,2).map(c=>c.region));
    const windows=[],calls=[],forecast=[];
    const surgeDay=roll(3);
    const weather=[
      [[2,1,2],[2,2,1],[1,0,2]],
      [[1,0,2],[2,1,2],[0,1,2]],
      [[0,1,0],[1,0,2],[0,0,1]],
      [[2,2,1],[1,2,2],[2,1,2]]
    ];
    for(let d=0;d<3;d++){
      const at=d*day, focus=sites[d*3];
      const levels=weather[index][d];
      levels.forEach((level,i)=>windows.push(Object.freeze({level,at:at+[0,21+roll(12),51+roll(12)][i]})));
      const peak=(d+number)%3<[0,1,3,2][index];
      forecast.push(Object.freeze({focus,base:peak?4:3,levels:Object.freeze(levels)}));
      const arrivals=[
        {t:0,region:focus,air:true},
        {t:4+roll(5),region:sites[d*3+1],air:false},
        {t:d===2?46+roll(5):67+roll(9),region:sites[(d*3+2)%8],air:roll(2)===1}
      ];
      if(peak)arrivals.push({t:24+roll(9),region:focus,air:roll(3)!==0});
      if(d===surgeDay)arrivals.push({t:arrivals[1].t+1,region:focus,air:true,surge:true});
      arrivals.sort((a,b)=>a.t-b.t).forEach((a,i)=>calls.push(Object.freeze({
        id:String(d+1)+'ABCDE'[i],at:at+a.t,region:a.region,air:a.air,surge:!!a.surge
      })));
    }
    return Object.freeze({number,season,forecast:Object.freeze(forecast),calls:Object.freeze(calls),windows:Object.freeze(windows)});
  }
  function create(plan,regions,scenario,limit=Y.budget) {
    if(!Y.valid(plan,regions,limit))throw Error('Invalid annual contract');
    return {plan:clonePlan(plan),regions,scenario,now:0,calls:scenario.calls.map(c=>({...c})),
      orders:[],units:Y.roster(plan).map(u=>({...u,breaks:[],uses:0})),manual:0,automatic:0,early:0};
  }
  const level=s=>Y.levelAt(s.scenario,s.now);
  const current=(u,t)=>u.jobs.find(job=>Y.active(job,t));
  const resting=(u,t)=>u.breaks.find(job=>Y.active(job,t));
  const open=(s,c)=>c.at<=s.now && Y.status(c,s.now).phase!=='complete';
  function canService(s,i) {
    const u=s.units[i];
    return !!u && s.now<end && u.uses===1 && !current(u,s.now) && !resting(u,s.now);
  }
  function schedule(u,start,early){
    u.breaks.push({start,end:start+downtime[u.kind],early});
    u.uses=0;
  }
  function service(s,i) {
    if(!canService(s,i))throw Error('Unavailable');
    schedule(s.units[i],s.now,true);
    s.orders.push({time:s.now,unit:i,call:null});
    s.early++;
  }
  // Only a committed job or a scheduled break can delay a reservation.
  // Air availability is unknown in advance, so flights cannot be booked.
  const reserved=(s,k)=>s.calls.find(c=>c.reservation?.unit===k);
  function dispatchOptions(s,i,later) {
    const c=s.calls[i];
    if(!c||c.at>s.now||s.now>=end||c.reservation||c.recovery||c.search?.end>s.now)return [];
    const options=[];
    for(const [k,u] of s.units.entries()){
      if((u.kind==='scout')!==!c.search||reserved(s,k))continue;
      if(u.home==null&&(later||!c.air||!Y.ready(u.kind,level(s))))continue;
      const ready=Math.max(s.now,u.jobs.at(-1)?.end??0,u.breaks.at(-1)?.end??0);
      if((ready>s.now)!==later||ready>=end)continue;
      const band=u.home==null?null:Y.travel(s.regions,u.home,c.region);
      const length=Y.minutes(u.kind,band,s.plan.command);
      const option={unit:k,length,finish:ready+length,breakAfter:u.uses===1};
      if(later)option.ready=ready;
      options.push(option);
    }
    return options.sort((a,b)=>a.finish-b.finish||a.unit-b.unit);
  }
  const choices=(s,i)=>dispatchOptions(s,i,false);
  const upcoming=(s,i)=>dispatchOptions(s,i,true);
  function reserve(s,i,k){
    const option=upcoming(s,i).find(o=>o.unit===k);
    if(!option)throw Error('Cannot reserve unit');
    s.calls[i].reservation={...option,placed:s.now};
    s.orders.push({type:'reserve',time:s.now,unit:k,call:i});
  }
  function cancel(s,i){
    const c=s.calls[i];
    if(!c?.reservation)throw Error('No pending reservation');
    s.orders.push({type:'cancel',time:s.now,unit:c.reservation.unit,call:i});
    delete c.reservation;
  }
  function assign(s,i,k,auto=false){
    startJob(s,i,k,auto,null);
  }
  function startJob(s,i,k,auto,reservation){
    const option=choices(s,i).find(x=>x.unit===k);
    if(!option)throw Error('Invalid dispatch');
    const c=s.calls[i],u=s.units[k];
    const job={id:c.id,region:c.region,kind:u.kind,number:u.number,home:u.home,start:s.now,end:option.finish,auto};
    u.jobs.push(job);
    c[c.search?'recovery':'search']=job;
    if(++u.uses===2)schedule(u,option.finish,false);
    // The reservation itself is the order. Advancing through its start must not log a second order.
    if(reservation)job.reservedAt=reservation.placed;
    else s.orders.push({time:s.now,unit:k,call:i,auto});
    if(auto)s.automatic++;else s.manual++;
  }
  function fill(s){
    for(const [i] of s.calls.entries()){
      const best=choices(s,i)[0];
      if(best)assign(s,i,best.unit,true);
    }
  }
  function decision(s){
    return s.calls.findIndex((_,i)=>choices(s,i).length);
  }
  function next(s) {
    const events=[end,(Math.floor(s.now/shift)+1)*shift,
      ...s.scenario.windows.filter((w,i,all)=>!i||w.level!==all[i-1].level).map(w=>w.at),...s.calls.map(c=>c.at),
      ...s.units.flatMap(u=>[...u.jobs,...u.breaks].map(j=>j.end))];
    return Math.min(...events.filter(t=>t>s.now),end);
  }
  function advance(s,until,auto=false){
    if(!Number.isInteger(until)||until<s.now||until>end)throw Error('Invalid time');
    while(s.now<until){
      if(auto)fill(s);
      s.now=Math.min(next(s),until);
      for(const [i,c] of s.calls.entries()){
        const q=c.reservation;
        if(q?.ready!==s.now)continue;
        delete c.reservation;
        startJob(s,i,q.unit,false,q);
      }
    }
  }
  function queue(c,time){
    const search=(c.search?.start??time)-c.at;
    return search+(c.search?.end<=time?(c.recovery?.start??time)-c.search.end:0);
  }
  function handover(s,t){
    const received=s.calls.filter(c=>c.at<t);
    return {t,carried:received.filter(c=>c.recovery==null||c.recovery.end>t).length,
      working:s.units.filter(u=>u.jobs.some(j=>j.start<t&&j.end>t)).length,
      down:s.units.filter(u=>u.breaks.some(j=>(j.early?j.start<t:j.start<=t)&&j.end>t)).length};
  }
  function report(s){
    if(s.now!==end)throw Error('Run unfinished');
    const calls=s.calls.map(c=>{
      const locate=c.search?.end<=end?c.search.end-c.at:null;
      const elapsed=c.recovery?.end<=end?c.recovery.end-c.at:null;
      return {...c,locate,elapsed,wait:queue(c,end),onTime:elapsed!=null&&elapsed<=Y.target};
    });
    const activity=s.regions.map(()=>0);
    const units=s.units.map(u=>{
      let busy=0,blocked=0,down=0;
      for(let t=0;t<end;t++){
        const job=current(u,t);
        if(job){
          busy++;
          activity[job.region]+=Y.prices[u.kind]/end;
        }else if(resting(u,t))down++;
        else if(!Y.ready(u.kind,Y.levelAt(s.scenario,t)))blocked++;
      }
      return {...u,busy,blocked,down,idle:end-busy-blocked-down};
    });
    const share=field=>units.reduce((a,u)=>a+Y.prices[u.kind]*u[field]/end,0);
    const byRegion=s.regions.map((r,i)=>({id:r.id,activity:activity[i],...Y.stats(calls.filter(c=>c.region===i))}));
    const byDay=[0,1,2].map(d=>Y.stats(calls.filter(c=>Math.floor(c.at/day)===d)));
    const handovers=Array.from({length:5},(_,i)=>handover(s,(i+1)*shift));
    const totals=Y.stats(calls),paid=Y.cost(s.plan),completed=totals.total-totals.unmet;
    return {scenario:s.scenario,plan:clonePlan(s.plan),orders:s.orders.map(o=>({...o})),units,calls,byRegion,byDay,handovers,...totals,paid,
      manual:s.manual,automatic:s.automatic,early:s.early,perCase:completed?paid/completed:null,
      coverage:byRegion.filter(r=>r.onTime>0).length,
      spent:share('busy'),standby:share('idle'),blocked:share('blocked'),down:share('down'),
      support:Y.prices.command*s.plan.command,sampled:end};
  }
  function automatic(plan,regions,scenario,limit){
    const s=create(plan,regions,scenario,limit);
    advance(s,end,true);
    return report(s);
  }
  // Keep the dispatch policy identical on both sides of the investment comparison.
  function compare(result,regions,kind,home){
    if(!Y.types.includes(kind))throw Error('Invalid comparison');
    const plan=clonePlan(result.plan);
    if(Array.isArray(plan[kind]))plan[kind].push(home);
    else plan[kind]++;
    return seasons.map(season=>{
      const scenario=season===result.scenario.season?result.scenario:draw(result.scenario.number,season);
      return {season,base:automatic(result.plan,regions,scenario),extra:automatic(plan,regions,scenario,Y.budget+Y.prices[kind])};
    });
  }
  return {seasons,shift,day,end,downtime,draw,create,level,current,resting,open,canService,service,
    choices,upcoming,reserve,cancel,reserved,assign,fill,decision,next,advance,queue,handover,report,automatic,compare};
})(typeof module==='undefined'?RescueYear:require('./year-model.js'));
if(typeof module!=='undefined')module.exports=RescueDays;
