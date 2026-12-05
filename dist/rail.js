/* Directed passenger services on mapped tracks. Distances are metres, time is scenery seconds. */
const HarbourRail=(()=>{
  'use strict';
  const data=typeof module==='undefined'?HarbourTrackData:require('./rail-paths.js');
  const lines={
    east:{name:'East Rail Line',cars:9,pitch:23,body:21.6,stripe:'#328bbe',speed:22,dwell:23},
    tuen:{name:'Tuen Ma Line',cars:8,pitch:23,body:21.6,stripe:'#ab5a48',speed:22,dwell:23},
    light:{name:'Light Rail',cars:1,pitch:20,body:19.2,stripe:'#b95332',speed:13,dwell:17},
    tram:{name:'Hong Kong Tramways',cars:1,pitch:9,body:8.8,stripe:'#267858',speed:7,dwell:14}
  };
  const tracks={},plans=[],trains=[],stops=data.stops;
  const heavy=s=>s.mode==='east'||s.mode==='tuen';
  const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  function serviceKey(s){
    if(s.mode==='light')return s.ref;
    if(s.mode==='tram')return [s.origin,s.dest].sort().join(' ↔ ');
    if(s.mode==='tuen')return 'Tuen Mun ↔ Wu Kai Sha';
    return s.race?'Race-day branch':[s.origin,s.dest].includes('Lok Ma Chau')?'Lok Ma Chau':'Lo Wu';
  }
  function makeTrack(service){
    const points=[],distance=[],open=[],stationDistances={};
    let length=0;
    for(const ref of service.ways){
      const [kind,way]=data.ways[Math.abs(ref)-1];
      for(let i=0;i<way.length;i++){
        const [x,z]=way[ref>0?i:way.length-1-i],last=points.at(-1);
        if(last&&last[0]===x&&last[1]===z){last[2]=kind;continue}
        const start=length;
        if(last)length+=Math.hypot(x-last[0],z-last[1]);
        if(last&&last[2]!==2){
          const span=open.at(-1);
          if(span&&span[1]===start)span[1]=length;else open.push([start,length]);
        }
        points.push([x,z,kind]);distance.push(length);
      }
    }
    const lifts=points.map((p,i)=>p[2]===1||points[i-1]?.[2]===1?8:0);
    for(let i=1;i<lifts.length;i++)lifts[i]=Math.max(lifts[i],lifts[i-1]-(distance[i]-distance[i-1])*.07);
    for(let i=lifts.length-2;i>=0;i--)lifts[i]=Math.max(lifts[i],lifts[i+1]-(distance[i+1]-distance[i])*.07);
    for(const [id,d] of service.stops)stationDistances[stops[id][0]]=d;
    return {points,distance,open,lifts,length,stops:stationDistances};
  }
  function locate(values,d){
    let lo=0,hi=values.length-1;
    while(hi-lo>1){const mid=(lo+hi)>>1;if(values[mid]<=d)lo=mid;else hi=mid}
    return lo;
  }
  function point(track,d){
    const i=locate(track.distance,d),a=track.points[i],b=track.points[i+1];
    const u=(d-track.distance[i])/(track.distance[i+1]-track.distance[i]);
    return {x:a[0]+u*(b[0]-a[0]),z:a[1]+u*(b[1]-a[1]),angle:Math.atan2(b[1]-a[1],b[0]-a[0]),
      lift:track.lifts[i]+Math.min(1,Math.max(0,u))*(track.lifts[i+1]-track.lifts[i]),kind:a[2]};
  }
  const services=data.services.map(s=>({...s,key:serviceKey(s),track:makeTrack(s)}));
  const heights=new Map(),wayModes=new Map();
  for(const s of services){
    for(const ref of s.ways)wayModes.set(Math.abs(ref),s.mode);
    s.track.points.forEach(([x,z],i)=>{
      const key=x+','+z;heights.set(key,Math.max(heights.get(key)||0,s.track.lifts[i]));
    });
  }
  const paths=data.ways.map(([kind,way],i)=>({kind,mode:wayModes.get(i+1),
    points:way.map(([x,z])=>[x,z,heights.get(x+','+z)||0])}));
  function timetable(legs){
    const key=legs[0].mode,line=lines[key],phases=[],arrivals=new Map();
    let clock=0;
    for(const [leg,s] of legs.entries()){
      const direction=key==='east'?Number(s.dest==='Admiralty'):key==='tuen'?Number(s.dest==='Tuen Mun'):leg;
      const base={track:s.track,direction,service:s,dest:s.dest};
      const prev=legs[(leg+legs.length-1)%legs.length];
      if(legs.length>1)base.turnFrom={track:prev.track,end:prev.stops.at(-1)[1],start:s.stops[0][1]};
      for(const [i,[id,end]] of s.stops.entries()){
        const station=stops[id][0];
        if(i){
          const start=s.stops[i-1][1],length=end-start;
          if(length<=.1)continue;
          const acceleration=heavy(s)?.95:.8,speed=Math.min(line.speed,Math.sqrt(acceleration*length));
          const ramp=speed/acceleration,duration=length/speed+ramp;
          phases.push({...base,start,end,station,id,at:clock,until:clock+duration,speed,ramp,acceleration});
          clock+=duration;
        }
        if(!i&&legs.length>1)continue;
        const terminal=i===0||i===s.stops.length-1,dwell=terminal?38:line.dwell;
        const phase={...base,start:end,end,station,id,at:clock,until:clock+dwell,dwell:true,terminal};
        phases.push(phase);
        if(!arrivals.has(id))arrivals.set(id,[]);arrivals.get(id).push(phase);
        clock+=dwell;
      }
    }
    return {key,legs,phases,times:phases.map(p=>p.at).concat(clock),arrivals,period:clock};
  }
  const byRel=id=>services.find(s=>s.rel===id);
  const primaryEast=byRel(4248592),primaryTuen=byRel(6102298);
  tracks.east0=primaryEast.track;tracks.east1=byRel(4248590).track;
  tracks.tuen0=primaryTuen.track;tracks.tuen1=byRel(6102299).track;
  plans.push(timetable([primaryEast]),timetable([primaryTuen,byRel(6102299)]));
  for(const s of services)if(s!==primaryEast&&s.mode!=='tuen')plans.push(timetable([s]));
  plans.forEach((plan,i)=>{
    const s=plan.legs[0],key=plan.key;
    const interval=key==='east'?(s.race?1200:550):key==='tuen'?270:key==='tram'?830:430;
    const count=Math.max(1,Math.round(plan.period/interval));
    const anchor=i===0?plan.arrivals.get('UNI')[0].at-18:i===1?plan.arrivals.get('HEO')[0].at-12:
      ((i*.61803398875)%1)*plan.period;
    for(let j=0;j<count;j++)trains.push({plan,offset:anchor+j*plan.period/count,index:trains.length});
  });
  function state(train,seconds){
    const {plan}=train,t=((seconds*3+train.offset)%plan.period+plan.period)%plan.period;
    const phase=plan.phases[locate(plan.times,t)],u=t-phase.at,remain=phase.until-t;
    let d=phase.end;
    if(!phase.dwell){
      if(u<phase.ramp)d=phase.start+.5*phase.acceleration*u*u;
      else if(remain<phase.ramp)d=phase.end-.5*phase.acceleration*remain*remain;
      else d=phase.start+phase.speed*(u-phase.ramp*.5);
    }
    return {phase,d,remain,t};
  }
  function car(train,run,index){
    const {track,turnFrom}=run.phase,line=lines[train.plan.key],half=line.body/2;
    const d=run.d+((line.cars-1)/2-index)*line.pitch;
    let span=track.open.find(([a,b])=>d+half>(a===0?-Infinity:a)&&d-half<(b===track.length?Infinity:b));
    if(!span)return null;
    const a=span[0]===0?d-half:Math.max(span[0],d-half),b=span[1]===track.length?d+half:Math.min(span[1],d+half);
    const centre=(a+b)/2,p=point(track,centre);
    // Depart on the arrival platform, then ease onto the outbound alignment beyond the consist.
    if(turnFrom&&centre-turnFrom.start<280){
      const dist=centre-turnFrom.start,back=point(turnFrom.track,turnFrom.end-dist);
      const blend=Math.min(1,Math.max(0,(dist-100)/180));
      p.x=back.x+(p.x-back.x)*blend;p.z=back.z+(p.z-back.z)*blend;
      const angle=back.angle+Math.PI,delta=Math.atan2(Math.sin(p.angle-angle),Math.cos(p.angle-angle));
      p.angle=angle+delta*blend;p.lift=back.lift+(p.lift-back.lift)*blend;
    }
    return {...p,length:b-a};
  }
  let race=false,peak=false;
  function select(place){
    race=place?.railStop==='RAC'||place?.serviceKey==='Race-day branch'||place?.transitStop==='RAC';
    peak=place?.serviceKey==='751P';
  }
  const operating=t=>(!t.plan.legs[0].race||race)&&(t.plan.legs[0].ref!=='751P'||peak);
  const heavyIds=new Map(Object.entries(stops).filter(([id])=>!id.includes('-')).map(([id,s])=>[s[0],id]));
  function nextAt(name,seconds,mode,serviceKey){
    const id=stops[name]?name:heavyIds.get(name);let best=null;
    for(const train of trains){
      if(!operating(train)||mode&&train.plan.key!==mode||serviceKey&&train.plan.legs[0].key!==serviceKey)continue;
      const {plan}=train,events=plan.arrivals.get(id);if(!events)continue;
      const {phase,remain,t}=state(train,seconds);
      const result=(p,at,wait)=>{
        const last=p.terminal&&p.id===p.service.stops.at(-1)[0];
        const circular=last&&p.id===p.service.stops[0][0];
        const reverse=last&&plan.legs.length===2?plan.legs.find(s=>s!==p.service):null;
        return {at,seconds:Math.ceil(wait/3),direction:p.direction,line:plan.key,dest:reverse?reverse.dest:p.dest,
          terminal:p.terminal,circular,terminates:!!(last&&!reverse&&!circular)};
      };
      if(phase.dwell&&phase.id===id)return result(phase,true,remain);
      for(const p of events){
        const wait=(p.at-t+plan.period)%plan.period;
        if(!best||wait<best.wait)best={wait,result:result(p,false,wait)};
      }
    }
    return best?.result||null;
  }
  function place(key,name,detail){
    const track=tracks[key+'0'],p=point(track,track.stops[name]);
    return {x:50+p.x/87,y:50+p.z/58,name:name+' station',station:name,detail};
  }
  return {lines,tracks,services,stops,trains,point,state,car,nextAt,place,select,operating,slug,paths};
})();
if(typeof module!=='undefined')module.exports=HarbourRail;
