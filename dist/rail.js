/* Positions in chart metres. Railway operation runs on the shared scenery clock. */
const HarbourRail=(()=>{
  'use strict';
  const data=typeof module==='undefined'?HarbourTrackData:require('./rail-paths.js');
  const pace=3, carPitch=23, halfBody=10.8;
  const lines={
    east:{name:'East Rail',cars:9,stripe:'#328bbe',destinations:['Sheung Shui','Admiralty']},
    tuen:{name:'Tuen Ma',cars:8,stripe:'#ab5a48',destinations:['Wu Kai Sha','Tuen Mun']}
  };
  function makeTrack(raw){
    const points=raw.p, distance=[0], open=[];
    for(let i=1;i<points.length;i++){
      const [a,b]=points.slice(i-1,i+1);
      distance.push(distance[i-1]+Math.hypot(b[0]-a[0],b[1]-a[1]));
      if(a[2]!==2){
        const last=open[open.length-1];
        if(last&&last[1]===distance[i-1])last[1]=distance[i];
        else open.push([distance[i-1],distance[i]]);
      }
    }
    // Ease bridge approaches between the ground and the elevated deck.
    const lifts=points.map((p,i)=>(p[2]===1||points[i-1]?.[2]===1)?8:0);
    for(let i=1;i<lifts.length;i++)lifts[i]=Math.max(lifts[i],lifts[i-1]-(distance[i]-distance[i-1])*.07);
    for(let i=lifts.length-2;i>=0;i--)lifts[i]=Math.max(lifts[i],lifts[i+1]-(distance[i+1]-distance[i])*.07);
    return {points,distance,open,lifts,length:distance.at(-1),stops:raw.stops};
  }
  const tracks=Object.fromEntries(Object.entries(data).map(([k,v])=>[k,makeTrack(v)]));
  function point(track,d){
    let lo=0,hi=track.points.length-1;
    while(hi-lo>1){
      const mid=(lo+hi)>>1;
      if(track.distance[mid]<=d)lo=mid;else hi=mid;
    }
    const a=track.points[lo],b=track.points[hi],s=track.distance[hi]-track.distance[lo];
    const u=Math.max(0,Math.min(1,(d-track.distance[lo])/s));
    return {x:a[0]+u*(b[0]-a[0]),z:a[1]+u*(b[1]-a[1]),
      angle:Math.atan2(b[1]-a[1],b[0]-a[0]),lift:track.lifts[lo]+u*(track.lifts[hi]-track.lifts[lo]),kind:a[2]};
  }
  // Build the timetable once. Each leg accelerates, cruises, then brakes.
  function timetable(key,directions){
    const phases=[];let clock=0;
    for(const direction of directions){
      const track=tracks[key+direction], terminal=key==='tuen'?'Wu Kai Sha':null;
      const reversed=terminal&&direction===1;
      let start=reversed?track.stops[terminal]:0;
      const stops=Object.entries(track.stops)
        .filter(([s])=>!(reversed&&s===terminal)).sort((a,b)=>a[1]-b[1]);
      if(!terminal||reversed)stops.push([null,track.length]);
      for(const [station,end] of stops){
        const length=end-start, acceleration=.95, speed=Math.min(19,Math.sqrt(acceleration*length));
        const ramp=speed/acceleration, duration=length/speed+ramp;
        phases.push({track,direction,start,end,station,at:clock,until:clock+duration,speed,ramp,acceleration});
        clock+=duration;
        if(station){
          const dwell=station===terminal?36:21;
          phases.push({track,direction,start:end,end,station,at:clock,until:clock+dwell,dwell:true});
          clock+=dwell;
        }
        start=end;
      }
    }
    return {key,phases,period:clock};
  }
  const plans=[timetable('east',[0]),timetable('east',[1]),timetable('tuen',[0,1])];
  const trains=[];
  plans.forEach((plan,i)=>{
    const firstStop=['University','Tai Po Market','Heng On'][i];
    const anchor=plan.phases.find(p=>p.station===firstStop&&p.dwell).at-[18,31,12][i];
    const n=Math.max(2,Math.round(plan.period/185));
    for(let j=0;j<n;j++)trains.push({plan,offset:anchor+j*plan.period/n});
  });
  function state(train,seconds){
    const {plan}=train,t=(seconds*pace+train.offset)%plan.period;
    const phase=plan.phases.find(p=>t<p.until)||plan.phases[0];
    const u=t-phase.at,remain=phase.until-t;
    let d=phase.end;
    if(!phase.dwell){
      if(u<phase.ramp)d=phase.start+.5*phase.acceleration*u*u;
      else if(remain<phase.ramp)d=phase.end-.5*phase.acceleration*remain*remain;
      else d=phase.start+phase.speed*(u-phase.ramp*.5);
    }
    return {phase,d,remain,t};
  }
  function car(train,run,index){
    const track=run.phase.track,n=lines[train.plan.key].cars;
    const d=run.d+((n-1)/2-index)*carPitch;
    const span=track.open.find(([a,b])=>d+halfBody>a&&d-halfBody<b);
    if(!span)return null;
    const a=Math.max(span[0],d-halfBody),b=Math.min(span[1],d+halfBody);
    const p=point(track,(a+b)/2);
    return {...p,length:b-a};
  }
  function nextAt(station,seconds){
    let best=null;
    for(const train of trains){
      const {phase,remain,t}=state(train,seconds),plan=train.plan;
      if(phase.dwell&&phase.station===station)return {at:true,seconds:Math.ceil(remain/pace),direction:phase.direction,line:plan.key};
      for(const p of plan.phases){
        if(!p.dwell||p.station!==station)continue;
        const wait=(p.at-t+plan.period)%plan.period/pace;
        if(!best||wait<best.seconds)best={at:false,seconds:wait,direction:p.direction,line:plan.key};
      }
    }
    if(best)best.seconds=Math.ceil(best.seconds);
    return best;
  }
  function place(key,name,detail){
    const track=tracks[key+'0'],p=point(track,track.stops[name]);
    return {x:50+p.x/87,y:50+p.z/58,name:name+' station',station:name,detail};
  }
  return {lines,tracks,trains,point,state,car,nextAt,place};
})();
if(typeof module!=='undefined')module.exports=HarbourRail;
