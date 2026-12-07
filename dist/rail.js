/* Directed passenger services on mapped tracks. Distances are metres, time is scenery seconds. */
const HarbourRail=(()=>{
  'use strict';
  const data=typeof module==='undefined'?HarbourTrackData:require('./rail-paths.js');
  const lines={
    east:{name:'East Rail Line',cars:9,pitch:23,body:21.6,stripe:'#328bbe',speed:22,dwell:23},
    tuen:{name:'Tuen Ma Line',cars:8,pitch:23,body:21.6,stripe:'#ab5a48',speed:22,dwell:23},
    light:{name:'Light Rail',cars:1,pitch:20,body:19.2,stripe:'#b95332',speed:13,dwell:17},
    // Sample service intervals on the scenery clock. The two CAF fleets each have eight cars.
    // https://estore.mtr.com.hk/en/products/hkpost-stamp-ael-2024
    // https://www.mtr.com.hk/en/customer/services/system_map.html
    tung:{name:'Tung Chung Line',cars:8,pitch:22.5,body:22.1,stripe:'#ee961d',speed:34,dwell:25,stock:'tung'},
    express:{name:'Airport Express',cars:8,pitch:22.5,body:22.1,stripe:'#168c8c',speed:26,dwell:30,stock:'express'},
    tram:{name:'Hong Kong Tramways',cars:1,pitch:9,body:8.8,stripe:'#267858',speed:7,dwell:14}
  };
  const tracks={},plans=[],trains=[],stops=data.stops;
  const heavy=s=>s.mode==='east'||s.mode==='tuen'||!!lines[s.mode].stock;
  const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  function serviceKey(s){
    if(s.mode==='light')return s.ref;
    if(s.mode==='tram')return [s.origin,s.dest].sort().join(' ↔ ');
    if(s.mode==='tung')return 'Hong Kong ↔ Tung Chung';
    if(s.mode==='express')return 'Hong Kong ↔ AsiaWorld-Expo';
    if(s.mode==='tuen')return 'Tuen Mun ↔ Wu Kai Sha';
    return s.race?'Race-day branch':[s.origin,s.dest].includes('Lok Ma Chau')?'Lok Ma Chau':'Lo Wu';
  }
  function exposed(ranges,cuts){
    if(!cuts.length)return ranges;
    const result=[];
    cuts.sort((a,b)=>a[0]-b[0]);
    for(const [start,end] of ranges){
      let a=start;
      for(const [left,right] of cuts){
        if(right<=a+.02)continue;
        if(left>=end-.02)break;
        if(left>a+.02)result.push([a,left]);
        a=Math.max(a,right);
      }
      if(a<end-.02)result.push([a,end]);
    }
    return result;
  }
  function makeTrack(service){
    const points=[],distance=[],open=[],covers=[],stationDistances={};
    let length=0;
    for(const ref of service.ways){
      const [kind,way]=data.ways[Math.abs(ref)-1],offset=length;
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
      for(const [a,b] of data.covered?.[Math.abs(ref)]||[]){
        covers.push(ref>0?[offset+a,offset+b]:[length-b,length-a]);
      }
    }
    const lifts=points.map((p,i)=>p[2]===1||points[i-1]?.[2]===1?8:0);
    for(let i=1;i<lifts.length;i++)lifts[i]=Math.max(lifts[i],lifts[i-1]-(distance[i]-distance[i-1])*.07);
    for(let i=lifts.length-2;i>=0;i--)lifts[i]=Math.max(lifts[i],lifts[i+1]-(distance[i+1]-distance[i])*.07);
    for(const [id,d] of service.stops)stationDistances[stops[id][0]]=d;
    return {points,distance,open:exposed(open,covers),lifts,length,stops:stationDistances};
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
  // Keep the full track in the route guide. Clip the exterior rail and vehicle
  // models under station roofs, enclosed sections and the double-deck bridges.
  const surfacePaths=paths.flatMap((path,i)=>{
    const cuts=data.covered?.[i+1];
    if(!cuts)return [path];
    const points=path.points,distance=[0];
    for(let j=1;j<points.length;j++)
      distance.push(distance[j-1]+Math.hypot(points[j][0]-points[j-1][0],points[j][1]-points[j-1][1]));
    const length=distance.at(-1);
    function at(d){
      const j=locate(distance,d),a=points[j],b=points[j+1],u=(d-distance[j])/(distance[j+1]-distance[j]||1);
      return a.map((v,k)=>v+(b[k]-v)*u);
    }
    return exposed([[0,length]],cuts).map(([a,b])=>({...path,points:[at(a),
      ...points.filter((_,j)=>distance[j]>a+.02&&distance[j]<b-.02),at(b)]}));
  });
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
  for(const s of services)if(s!==primaryEast&&s.mode!=='tuen'&&!lines[s.mode].stock)plans.push(timetable([s]));
  plans.push(timetable([byRel(5317706),byRel(5317704)]),timetable([byRel(5317239),byRel(5317238)]));
  plans.forEach((plan,i)=>{
    const s=plan.legs[0],key=plan.key;
    const interval=key==='east'?(s.race?1200:550):key==='tuen'?270:key==='tram'?830:key==='tung'?360:key==='express'?540:430;
    const count=Math.max(1,Math.round(plan.period/interval));
    const anchor=i===0?plan.arrivals.get('UNI')[0].at-18:i===1?plan.arrivals.get('HEO')[0].at-12:
      ((i*.61803398875)%1)*plan.period;
    for(let j=0;j<count;j++){
      // Stagger the illustrative express headways so both directions do not
      // repeatedly enter covered stretches together. The airport trip is ~24 min.
      const spacing=j*plan.period/count+(key==='express'?(j%3)*20:0);
      trains.push({plan,offset:anchor+spacing,index:trains.length});
    }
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
    const {track,turnFrom}=run.phase,line=lines[train.plan.key];
    const cab=index===0?1:index===line.cars-1?-1:0;
    // CAF cabs have a 24.6 m pitch. The six intermediate cars have a 22.5 m pitch.
    const extra=line.stock&&cab?2.1:0,half=(line.body+extra)/2;
    const d=run.d+((line.cars-1)/2-index)*line.pitch+cab*extra/2;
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
    const baggage=line.stock==='express'&&cab===(run.phase.service.dest==='Hong Kong'?1:-1);
    return {...p,length:b-a,cab,baggage};
  }
  // Prefer a train with a long open run on the Lantau corridor. Keep the selected
  // consist until it reaches a portal, then pick another surfaced train.
  function watchTrain(mode,seconds,previous){
    let best=null,score=-Infinity;
    for(const train of trains){
      if(train.plan.key!==mode)continue;
      const run=state(train,seconds),track=run.phase.track;
      const span=track.open.find(([a,b])=>run.d-a>92.1&&b-run.d>92.1);
      if(!span)continue;
      const p=point(track,run.d),candidate={train,...p};
      if(train===previous)return candidate;
      const rank=Math.min(2600,span[1]-run.d)-Math.hypot(p.x+21000,p.z-13000)*.35-(run.phase.dwell?3000:0);
      if(rank>score){best=candidate;score=rank}
    }
    return best;
  }
  // Local coordinates are longitudinal, up, lateral. The renderer scales one unit
  // to the coach length, 3.7 m high and 3.1 m wide. Door spacing and livery
  // panels approximate the Adtranz–CAF trains shown in MTR's fleet reference.
  function cafCoach(stock,cab,baggage,put){
    const blue=stock==='express',body=blue?'#247ebb':'#aebbc0',band=blue?'#43b6b3':'#b73345';
    const p=(x,h,z)=>[x*(cab||1),h,z];
    function skin(x1,h1,w1,x2,h2,w2,colour){
      put([p(x1,h1,-w1),p(x1,h1,w1),p(x2,h2,w2),p(x2,h2,-w2)],colour);
    }
    const end=cab?.382:.499;
    for(const side of [-1,1]){
      const sidePanel=(x1,x2,h1,h2,ink,width=.5)=>{
        put([p(x1,h1,side*width),p(x2,h1,side*width),p(x2,h2,side*width),p(x1,h2,side*width)],ink);
      };
      sidePanel(-.499,end,.09,.18,'#505960');
      sidePanel(-.499,end,.18,.38,'#d7d8d1');
      sidePanel(-.499,end,.38,.415,band);
      sidePanel(-.499,end,.415,.91,body);
      const left=-.485,right=end-.012,doors=baggage||!blue?5:2;
      const slot=(right-left)/doors,doorWidth=baggage?.097:.057;
      for(let i=0;i<doors;i++){
        const mid=left+slot*(i+.5),a=mid-doorWidth/2,b=mid+doorWidth/2;
        sidePanel(a,b,baggage?.21:.22,.866,baggage?'#2976aa':'#82949e',.502);
        if(baggage){
          for(const h of [.34,.47,.60,.73])sidePanel(a,b,h,h+.012,'#4188b4',.504);
        }else{
          sidePanel(a+.004,b-.004,.57,.82,'#487185',.504);
          sidePanel(mid-.002,mid+.002,.24,.86,'#526370',.506);
          for(const [u,v] of [[left+i*slot+.005,a-.009],[b+.009,left+(i+1)*slot-.005]])
            sidePanel(u,v,.55,.82,'#385f70',.502);
        }
      }
      put([p(-.499,.91,side*.5),p(end,.91,side*.5),p(end,.98,side*.41),p(-.499,.98,side*.41)],'#8b99a0');
      if(cab){
        put([p(end,.18,side*.5),p(.498,.18,side*.35),p(.491,.41,side*.36),p(end,.41,side*.5)],body);
        put([p(end,.41,side*.5),p(.491,.41,side*.36),p(.44,.91,side*.34),p(end,.91,side*.5)],'#294655');
        put([p(end,.91,side*.5),p(.44,.91,side*.34),p(.435,.98,side*.30),p(end,.98,side*.41)],'#7c888e');
      }
    }
    skin(-.499,.98,.41,end,.98,.41,'#b6c1c3');
    skin(-.27,.982,.28,.11,.982,.28,'#89979b');
    skin(-.499,.17,.49,-.499,.91,.49,'#424e56');
    if(cab){
      skin(end,.98,.41,.435,.98,.30,'#a0a9ab');
      skin(.435,.98,.30,.44,.91,.34,'#424d54');
      skin(.44,.91,.34,.491,.41,.36,'#1c3745');
      skin(.491,.41,.36,.495,.32,.36,'#993744');
      skin(.495,.32,.36,.498,.18,.35,body);
      for(const side of [-1,1])
        put([p(.495,.35,side*.20),p(.495,.35,side*.30),p(.494,.39,side*.30),p(.494,.39,side*.20)],cab>0?'#fff0b4':'#e56458');
    }else skin(end,.17,.49,end,.91,.49,'#424e56');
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
  return {lines,tracks,services,stops,trains,point,state,car,nextAt,place,select,operating,slug,paths,surfacePaths,watchTrain,cafCoach};
})();
if(typeof module!=='undefined')module.exports=HarbourRail;
